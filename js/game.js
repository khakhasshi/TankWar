const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 游戏状态
const STATE = {
    MENU: 0,
    PLAYING: 1,
    GAMEOVER: 2
};

let currentState = STATE.MENU;
let animationId;
let score = 0;
let level = 1;
let lives = 3;
let killStreak = 0;
let isAutoMode = false;
let playerMoveTimer = 0;
let playerCurrentDir = 0;
let selectedClass = 'classic'; // 默认选择经典坦克

// 游戏对象
let player;
let enemies = [];
let bullets = [];
let blackHoles = []; // 黑洞列表
let gameMap;
let particleSystem;
let astar;
let powerUpManager; // 道具管理器
let isTimeFrozen = false; // 时间冻结状态
let timeFreezeTimer = null;

// 输入控制
const keys = {};

window.addEventListener('keydown', e => {
    keys[e.code] = true;
    // 防止方向键滚动页面
    if(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
    }
});

window.addEventListener('keyup', e => {
    keys[e.code] = false;
});

// UI 元素
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const levelEl = document.getElementById('level');
const finalScoreEl = document.getElementById('final-score');
const startBtn = document.getElementById('start-btn');
const aiStartBtn = document.getElementById('ai-start-btn');
const restartBtn = document.getElementById('restart-btn');
const killStreakCountEl = document.getElementById('kill-streak-count');
const streakMessageEl = document.getElementById('streak-message');

// startBtn.addEventListener('click', () => startGame(false)); // 移除旧的直接开始逻辑
aiStartBtn.addEventListener('click', () => startGame(true));
restartBtn.addEventListener('click', () => {
    gameOverScreen.classList.remove('active');
    startScreen.classList.add('active');
    currentState = STATE.MENU;
});

function init() {
    gameMap = new GameMap(canvas.width, canvas.height);
    particleSystem = new Utils.ParticleSystem();
    astar = new AStar(canvas.width, canvas.height, 20); // 20px 网格
    powerUpManager = new PowerUpManager(canvas.width, canvas.height); // 道具管理器
    
    // 初始化移动端控件
    if (typeof setupMobileControls === 'function') {
        setupMobileControls(keys);
    }

    // 初始化排行榜UI
    leaderboardUI = new LeaderboardUI('leaderboard-container');
    
    // 排行榜按钮事件
    const leaderboardBtn = document.getElementById('leaderboard-btn');
    if (leaderboardBtn) {
        leaderboardBtn.addEventListener('click', () => {
            leaderboardUI.show();
        });
    }
    
    // 初始渲染一次背景
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function startGame(auto = false) {
    isAutoMode = auto;
    score = 0;
    level = 1;
    lives = 3;
    killStreak = 0;
    updateUI();
    updateStreakUI();
    
    startScreen.classList.remove('active');
    gameOverScreen.classList.remove('active');
    
    // 隐藏选择界面（如果有）
    const selectionScreen = document.getElementById('class-selection-screen');
    if (selectionScreen) selectionScreen.classList.remove('active');
    
    startLevel();
    
    currentState = STATE.PLAYING;
    if (animationId) cancelAnimationFrame(animationId);
    gameLoop();
}

function startLevel() {
    player = new Tank(280, 560, 'player', selectedClass); // 玩家出生点，使用选择的类型
    player.name = 'Player';
    enemies = [];
    bullets = [];
    gameMap.generateLevel(level);
    gameMap.base.active = true;
    
    // 重置道具管理器
    powerUpManager.clear();
    
    // 生成初始敌人
    spawnEnemy(3);
}

function spawnEnemy(count) {
    for (let i = 0; i < count; i++) {
        let x = (i % 3) * 350 + 50; // 分散在顶部
        
        // 随机敌人类型
        let type = 'classic';
        const rand = Math.random();
        if (rand < 0.15) type = 'missile';
        else if (rand < 0.3) type = 'rapid';
        else if (rand < 0.45) type = 'shotgun';
        
        enemies.push(new EnemyTank(x, 20, type));
    }
}

function update() {
    if (currentState !== STATE.PLAYING) return;

    // 玩家移动
    if (player.active) {
        if (isAutoMode) {
            updatePlayerAI();
        } else {
            if (keys['ArrowUp'] || keys['KeyW']) player.move(0, gameMap.walls, enemies);
            else if (keys['ArrowRight'] || keys['KeyD']) player.move(1, gameMap.walls, enemies);
            else if (keys['ArrowDown'] || keys['KeyS']) player.move(2, gameMap.walls, enemies);
            else if (keys['ArrowLeft'] || keys['KeyA']) player.move(3, gameMap.walls, enemies);

            if (keys['Space']) {
                let newBullets = player.shoot(particleSystem);
                if (newBullets) {
                    if (Array.isArray(newBullets)) {
                        bullets.push(...newBullets);
                    } else {
                        bullets.push(newBullets);
                    }
                    
                    // 根据坦克类型播放不同音效
                    if (player.classType === 'laser') {
                        soundManager.playLaser();
                    } else if (player.classType === 'ricochet') {
                        soundManager.playRicochet();
                    } else if (player.classType === 'flame') {
                        soundManager.playFlame();
                    } else if (player.classType === 'missile') {
                        soundManager.playMissile();
                    } else if (player.classType === 'tesla') {
                        soundManager.playTesla();
                    } else if (player.classType === 'cluster') {
                        soundManager.playCluster();
                    } else if (player.classType === 'explosive') {
                        soundManager.playExplosive();
                    } else if (player.classType === 'void') {
                        soundManager.playVoid();
                    } else {
                        soundManager.playShoot();
                    }
                }
            }
        }
        player.update();
    }

    // 敌人生成与AI
    if (!isTimeFrozen) {
        // 简单的波次逻辑：如果敌人少于3个，且总数未达标（这里简化为无限波次，随等级增加难度）
        if (enemies.length < 2 + level) {
            if (Math.random() < 0.01) {
                let x = Math.random() * 700 + 50;
                
                let type = 'classic';
                const rand = Math.random();
                if (rand < 0.15) type = 'missile';
                else if (rand < 0.3) type = 'rapid';
                else if (rand < 0.45) type = 'shotgun';
                
                enemies.push(new EnemyTank(x, 20, type));
            }
        }

        for (let enemy of enemies) {
            let newBullets = enemy.updateAI(gameMap.walls, player, enemies, particleSystem);
            if (newBullets) {
                if (Array.isArray(newBullets)) {
                    bullets.push(...newBullets);
                    soundManager.playShoot(); // 播放射击音效
                } else {
                    bullets.push(newBullets);
                    soundManager.playShoot();
                }
            }
        }
    } else {
        // 冻结状态下，偶尔产生冰霜粒子
        for (let enemy of enemies) {
            if (Math.random() < 0.1) {
                particleSystem.createHitSparks(enemy.x + Math.random()*40, enemy.y + Math.random()*40, 0, 1);
            }
        }
    }

    // 道具系统更新
    powerUpManager.update(Date.now());
    
    // 检查玩家拾取道具
    if (player.active) {
        const pickedUp = powerUpManager.checkCollision(player);
        if (pickedUp) {
            soundManager.playPowerUp(pickedUp.type);
            // 显示提示信息
            showPowerUpMessage(pickedUp.config[pickedUp.type].name);
        }
    }

    // 更新黑洞
    for (let i = blackHoles.length - 1; i >= 0; i--) {
        let bh = blackHoles[i];
        bh.update(enemies);
        if (!bh.active) {
            blackHoles.splice(i, 1);
        }
    }

    // 子弹更新
    for (let i = bullets.length - 1; i >= 0; i--) {
        let b = bullets[i];
        
        // 时间冻结：敌人子弹悬停
        if (isTimeFrozen && b.owner === 'enemy') {
            continue;
        }

        b.update(enemies, player);
        
        if (!b.active) {
            bullets.splice(i, 1);
            continue;
        }

        let bRect = b.getRect();

        // 子弹击中墙壁
        for (let wIndex = gameMap.walls.length - 1; wIndex >= 0; wIndex--) {
            let wall = gameMap.walls[wIndex];
            if (Utils.rectIntersect(bRect, wall)) {
                
                // 处理反弹
                if (b.bounces > 0) {
                    b.bounces--;
                    
                    // 计算反弹方向
                    // 简单的碰撞检测：比较重叠区域
                    let overlapX = Math.min(bRect.x + bRect.width, wall.x + wall.width) - Math.max(bRect.x, wall.x);
                    let overlapY = Math.min(bRect.y + bRect.height, wall.y + wall.height) - Math.max(bRect.y, wall.y);
                    
                    if (overlapX < overlapY) {
                        b.vx = -b.vx;
                        // 修正位置防止粘连
                        if (b.x < wall.x) b.x = wall.x - b.width - 0.1;
                        else b.x = wall.x + wall.width + 0.1;
                    } else {
                        b.vy = -b.vy;
                        // 修正位置防止粘连
                        if (b.y < wall.y) b.y = wall.y - b.height - 0.1;
                        else b.y = wall.y + wall.height + 0.1;
                    }
                    
                    // 确保使用向量移动
                    b.useVector = true;
                    
                    // 反弹特效和音效
                    particleSystem.createHitSparks(b.x + b.width/2, b.y + b.height/2, b.direction, 3);
                    // 如果有playRicochet方法则播放，否则播放普通击中
                    if (soundManager.playRicochet) soundManager.playRicochet();
                    else soundManager.playHit();
                    
                } else {
                    b.active = false;
                    
                    // 分裂弹击中墙壁分裂
                    if (b.type === 'cluster' && !b.isFragment) {
                        spawnClusterFragments(b.x + b.width/2, b.y + b.height/2, b.owner);
                    }

                    // 高爆弹击中墙壁爆炸
                    if (b.type === 'explosive') {
                        particleSystem.createExplosion(b.x + b.width/2, b.y + b.height/2, '#ff8c00', 30, true);
                        soundManager.playBigExplosion();
                        
                        // 范围伤害
                        const explosionRadius = 80;
                        for (let enemy of enemies) {
                            if (enemy.active) {
                                const dist = Utils.distance(b.x, b.y, enemy.x + enemy.width/2, enemy.y + enemy.height/2);
                                if (dist < explosionRadius) {
                                    if (enemy.takeDamage(b.damage * 0.5)) {
                                        particleSystem.createExplosion(enemy.x + 20, enemy.y + 20, '#ff8c00', 15);
                                    }
                                }
                            }
                        }
                    }

                    // 虚空弹击中墙壁生成黑洞
                    if (b.type === 'void') {
                        blackHoles.push(new BlackHole(b.x + b.width/2, b.y + b.height/2, b.owner));
                        if (soundManager.playBlackHole) soundManager.playBlackHole();
                    }

                    // 增强的击中效果
                    particleSystem.createHitSparks(b.x, b.y, b.direction, 6);
                    particleSystem.createFlash(b.x, b.y, '#fff');
                    soundManager.playHit(); // 播放击中音效
                    
                    // 砖墙可破坏
                    if (wall.type === 'brick') {
                        gameMap.walls.splice(wIndex, 1);
                        particleSystem.createSmoke(wall.x + wall.width/2, wall.y + wall.height/2, 3);
                    }
                }
                break;
            }
        }
        if (!b.active) {
            bullets.splice(i, 1);
            continue;
        }

        // 子弹击中基地（只有敌人的子弹才能伤害基地）
        if (b.owner === 'enemy' && gameMap.base.active && Utils.rectIntersect(bRect, gameMap.base)) {
            gameMap.base.active = false;
            b.active = false;
            // 基地被毁 - 超强爆炸效果
            particleSystem.createExplosion(gameMap.base.x + 20, gameMap.base.y + 20, '#f0f', 60, true);
            particleSystem.createFire(gameMap.base.x + 20, gameMap.base.y + 20, 20);
            particleSystem.createSmoke(gameMap.base.x + 20, gameMap.base.y + 20, 10);
            soundManager.playBigExplosion(); // 播放大爆炸音效
            gameOver();
        }

        // 子弹击中坦克
        if (b.owner === 'player') {
            // 玩家子弹击中敌人
            for (let eIndex = enemies.length - 1; eIndex >= 0; eIndex--) {
                let enemy = enemies[eIndex];
                if (!enemy) continue; // 安全检查
                
                // 检查碰撞
                if (Utils.rectIntersect(bRect, enemy.getRect())) {
                    // 如果是激光且已经击中过该敌人，则跳过
                    if (b.type === 'laser' && b.hitTargets && b.hitTargets.has(enemy)) {
                        continue;
                    }
                    
                    // 记录击中目标
                    if (b.type === 'laser' && b.hitTargets) {
                        b.hitTargets.add(enemy);
                    }

                    const damage = b.damage || 25; // 使用子弹伤害
                    const destroyed = enemy.takeDamage(damage);
                    
                    // 激光溅射伤害
                    if (b.type === 'laser') {
                        // 创建溅射特效
                        particleSystem.createExplosion(enemy.x + 20, enemy.y + 20, '#0ff', 20);
                        
                        // 对周围敌人造成伤害
                        const splashRadius = 100;
                        for (let otherEnemy of enemies) {
                            if (otherEnemy !== enemy && otherEnemy.active) {
                                const dx = (otherEnemy.x + otherEnemy.width/2) - (enemy.x + enemy.width/2);
                                const dy = (otherEnemy.y + otherEnemy.height/2) - (enemy.y + enemy.height/2);
                                const dist = Math.sqrt(dx*dx + dy*dy);
                                if (dist < splashRadius) {
                                    // 溅射造成50%伤害
                                    if (otherEnemy.takeDamage(damage * 0.5)) {
                                        // 如果溅射致死，标记为不活跃，稍后清理
                                        particleSystem.createExplosion(otherEnemy.x + 20, otherEnemy.y + 20, '#0ff', 15);
                                    } else {
                                        particleSystem.createHitSparks(otherEnemy.x + 20, otherEnemy.y + 20, 0, 5);
                                    }
                                }
                            }
                        }
                    }

                    // 特斯拉电磁连锁伤害
                    if (b.type === 'tesla') {
                        // 视觉效果：连接子弹和击中的敌人
                        particleSystem.createLightning(b.x, b.y, enemy.x + enemy.width/2, enemy.y + enemy.height/2, '#0ff');
                        if (soundManager.playTesla) soundManager.playTesla();
                        
                        // 连锁逻辑
                        let chainCount = 0;
                        const maxChain = 3;
                        const chainRange = 150;
                        
                        // 寻找附近的敌人
                        let nearby = enemies.filter(e => e !== enemy && e.active).map(e => {
                            return {
                                enemy: e,
                                dist: Utils.distance(enemy.x + enemy.width/2, enemy.y + enemy.height/2, e.x + e.width/2, e.y + e.height/2)
                            };
                        }).filter(item => item.dist < chainRange).sort((a, b) => a.dist - b.dist);
                        
                        for (let i = 0; i < Math.min(nearby.length, maxChain); i++) {
                            let target = nearby[i].enemy;
                            // 连锁闪电特效
                            particleSystem.createLightning(enemy.x + enemy.width/2, enemy.y + enemy.height/2, 
                                                         target.x + target.width/2, target.y + target.height/2, '#0ff');
                            
                            // 连锁伤害 (60%)
                            if (target.takeDamage(damage * 0.6)) {
                                particleSystem.createExplosion(target.x + 20, target.y + 20, '#0ff', 15);
                            } else {
                                particleSystem.createHitSparks(target.x + 20, target.y + 20, 0, 5);
                            }
                        }
                    }

                    // 分裂弹击中敌人分裂
                    if (b.type === 'cluster' && !b.isFragment) {
                        spawnClusterFragments(b.x + b.width/2, b.y + b.height/2, b.owner);
                    }

                    // 高爆弹击中敌人爆炸
                    if (b.type === 'explosive') {
                        particleSystem.createExplosion(b.x + b.width/2, b.y + b.height/2, '#ff8c00', 30, true);
                        soundManager.playBigExplosion();
                        
                        // 范围伤害
                        const explosionRadius = 80;
                        for (let otherEnemy of enemies) {
                            if (otherEnemy !== enemy && otherEnemy.active) {
                                const dist = Utils.distance(b.x, b.y, otherEnemy.x + otherEnemy.width/2, otherEnemy.y + otherEnemy.height/2);
                                if (dist < explosionRadius) {
                                    if (otherEnemy.takeDamage(damage * 0.5)) {
                                        particleSystem.createExplosion(otherEnemy.x + 20, otherEnemy.y + 20, '#ff8c00', 15);
                                    }
                                }
                            }
                        }
                    }

                    // 虚空弹击中敌人生成黑洞
                    if (b.type === 'void') {
                        blackHoles.push(new BlackHole(b.x + b.width/2, b.y + b.height/2, b.owner));
                        if (soundManager.playBlackHole) soundManager.playBlackHole();
                    }

                    if (destroyed) {
                        enemies.splice(eIndex, 1);
                        
                        score += 100;
                        killStreak++;
                        checkKillStreakReward();
                        updateStreakUI();
                        
                        // 记录击杀
                        if (leaderboardUI) {
                            leaderboardUI.updateStats('kill');
                            leaderboardUI.updateStats('streak', killStreak);
                        }
                        
                        soundManager.playExplosion(); // 播放爆炸音效
                        // 敌人爆炸 - 增强效果
                        particleSystem.createExplosion(enemy.x + 18, enemy.y + 18, '#f00', 30, true);
                        particleSystem.createFire(enemy.x + 18, enemy.y + 18, 8);
                        particleSystem.createFlash(enemy.x + 18, enemy.y + 18, '#f00');
                        updateUI();
                        
                        // 升级
                        if (score > level * 1000) {
                            level++;
                            updateUI();
                            // 可以在这里添加过关效果，这里简化为直接继续
                        }
                    } else {
                        soundManager.playHit(); // 击中但未摧毁
                    }
                    
                    // 如果不是激光，子弹消失
                    if (b.type !== 'laser') {
                        b.active = false;
                        bullets.splice(i, 1);
                        break; // 子弹消失，跳出敌人循环
                    }
                    // 激光继续飞行，不break，继续检测其他敌人（虽然通常一次update只会撞到一个，但如果重叠则可能）
                }
            }
        } else {
            // 敌人子弹击中玩家
            if (player.active && Utils.rectIntersect(bRect, player.getRect())) {
                b.active = false;
                bullets.splice(i, 1);
                
                const damage = b.damage || 25;
                const destroyed = player.takeDamage(damage);
                if (destroyed) {
                    playerHit();
                } else {
                    soundManager.playHit(); // 受伤音效
                    // 玩家受伤效果
                    particleSystem.createHitSparks(player.x + 18, player.y + 18, b.direction, 10);
                    particleSystem.createFlash(player.x + 18, player.y + 18, '#0ff');
                }
            }
        }
    }

    // 清理因溅射伤害死亡的敌人
    for (let i = enemies.length - 1; i >= 0; i--) {
        if (enemies[i].hp <= 0) {
            let enemy = enemies[i];
            enemies.splice(i, 1);
            score += 50; // 溅射击杀分数
            updateUI();
            // 爆炸效果
            particleSystem.createExplosion(enemy.x + 18, enemy.y + 18, '#f00', 20);
            soundManager.playExplosion();
        }
    }

    particleSystem.update();
}

function playerHit() {
    lives--;
    killStreak = 0;
    player.weaponLevel = 0; // 重置武器
    updateUI();
    updateStreakUI();
    
    // 记录死亡
    if (leaderboardUI) {
        leaderboardUI.updateStats('death');
    }
    
    // 玩家死亡 - 强烈爆炸
    particleSystem.createExplosion(player.x + 18, player.y + 18, '#0ff', 40, true);
    particleSystem.createFire(player.x + 18, player.y + 18, 12);
    particleSystem.createSmoke(player.x + 18, player.y + 18, 8);
    
    if (lives <= 0) {
        player.active = false;
        gameOver();
    } else {
        // 重置玩家位置和状态
        player.x = 280;
        player.y = 560;
        player.direction = 0;
        player.active = true;
        player.hp = player.maxHP;
        
        // 给一点无敌时间或护盾
        player.activateShield(3000); // 3秒无敌
    }
}

function gameOver() {
    currentState = STATE.GAMEOVER;
    finalScoreEl.textContent = score;
    
    // 记录失败并更新游戏时间
    if (leaderboardUI) {
        leaderboardUI.updateStats('loss');
        leaderboardUI.getLeaderboard().updatePlaytime();
    }
    
    setTimeout(() => {
        gameOverScreen.classList.add('active');
    }, 1000);
}

function updateUI() {
    scoreEl.textContent = score;
    livesEl.textContent = lives;
    levelEl.textContent = level;
}

// 显示道具拾取消息
function showPowerUpMessage(message) {
    const messageEl = document.createElement('div');
    messageEl.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(0, 255, 255, 0.9);
        color: #000;
        padding: 20px 40px;
        border-radius: 10px;
        font-size: 24px;
        font-weight: bold;
        z-index: 1000;
        box-shadow: 0 0 20px #0ff;
        animation: fadeInOut 2s ease-in-out;
    `;
    messageEl.textContent = `获得：${message}！`;
    document.body.appendChild(messageEl);
    
    setTimeout(() => {
        messageEl.remove();
    }, 2000);
}

function draw() {
    // 清空画布
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 绘制网格背景（增加科技感）
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    for(let i=0; i<canvas.width; i+=40) {
        ctx.beginPath(); ctx.moveTo(i,0); ctx.lineTo(i,canvas.height); ctx.stroke();
    }
    for(let i=0; i<canvas.height; i+=40) {
        ctx.beginPath(); ctx.moveTo(0,i); ctx.lineTo(canvas.width,i); ctx.stroke();
    }

    // 绘制黑洞（在底层）
    blackHoles.forEach(bh => bh.draw(ctx));

    // 绘制地图
    gameMap.draw(ctx);
    
    if (player.active) player.draw(ctx);
    
    for (let enemy of enemies) {
        enemy.draw(ctx);
    }

    for (let bullet of bullets) {
        bullet.draw(ctx);
    }
    
    // 绘制道具
    powerUpManager.draw(ctx);

    particleSystem.draw(ctx);

    if (isAutoMode && currentState === STATE.PLAYING) {
        ctx.save();
        ctx.fillStyle = '#f0f';
        ctx.font = 'bold 20px "Courier New"';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = '#f0f';
        ctx.shadowBlur = 10;
        ctx.fillText('AUTO PILOT ENGAGED', 20, canvas.height - 20);
        ctx.restore();
    }
}

function gameLoop() {
    if (currentState === STATE.PLAYING) {
        update();
        draw();
        animationId = requestAnimationFrame(gameLoop);
    } else if (currentState === STATE.GAMEOVER) {
        // 游戏结束时继续绘制爆炸效果
        particleSystem.update();
        draw();
        animationId = requestAnimationFrame(gameLoop);
    }
}

function checkKillStreakReward() {
    if (killStreak === 3) {
        player.weaponLevel = 1;
        showStreakMessage("RAPID FIRE!");
    } else if (killStreak === 5) {
        player.weaponLevel = 2;
        showStreakMessage("TRIPLE SHOT!");
    } else if (killStreak === 7) {
        activateTimeFreeze();
        showStreakMessage("TIME FREEZE!");
    } else if (killStreak === 10) {
        triggerAirStrike();
        showStreakMessage("AIR STRIKE!");
    }
}

function activateTimeFreeze() {
    isTimeFrozen = true;
    
    // 视觉效果：全屏蓝色滤镜
    const overlay = document.createElement('div');
    overlay.id = 'freeze-overlay';
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 255, 255, 0.2);
        pointer-events: none;
        z-index: 900;
        transition: opacity 0.5s;
        mix-blend-mode: screen;
    `;
    document.body.appendChild(overlay);
    
    if (soundManager.playFreeze) soundManager.playFreeze();

    // 5秒后恢复
    if (timeFreezeTimer) clearTimeout(timeFreezeTimer);
    timeFreezeTimer = setTimeout(() => {
        isTimeFrozen = false;
        overlay.style.opacity = '0';
        setTimeout(() => overlay.remove(), 500);
    }, 5000);
}

function triggerAirStrike() {
    // 闪屏效果
    const flash = document.createElement('div');
    flash.style.position = 'absolute';
    flash.style.top = '0';
    flash.style.left = '0';
    flash.style.width = '100%';
    flash.style.height = '100%';
    flash.style.backgroundColor = '#fff';
    flash.style.opacity = '0.8';
    flash.style.pointerEvents = 'none';
    document.body.appendChild(flash);
    
    setTimeout(() => {
        flash.style.transition = 'opacity 0.5s';
        flash.style.opacity = '0';
        setTimeout(() => document.body.removeChild(flash), 500);
    }, 50);

    // 销毁所有敌人
    enemies.forEach(e => {
        e.active = false;
        // 空袭造成的超强爆炸效果
        particleSystem.createExplosion(e.x + e.width/2, e.y + e.height/2, '#f00', 80, true);
        particleSystem.createShockwave(e.x + e.width/2, e.y + e.height/2, '#ff0');
        particleSystem.createFire(e.x + e.width/2, e.y + e.height/2, 15);
        particleSystem.createSmoke(e.x + e.width/2, e.y + e.height/2, 12);
        score += 100;
    });
    enemies = [];
    updateUI();
}

function showStreakMessage(msg) {
    streakMessageEl.textContent = msg;
    streakMessageEl.classList.add('message-show');
    setTimeout(() => {
        streakMessageEl.classList.remove('message-show');
    }, 2000);
}

function updateStreakUI() {
    if (killStreak > 1) {
        killStreakCountEl.style.display = 'block';
        killStreakCountEl.textContent = `${killStreak} KILLS`;
    } else {
        killStreakCountEl.style.display = 'none';
    }
}

// 坦克选择逻辑
const selectionScreen = document.getElementById('class-selection-screen');
const tankCards = document.querySelectorAll('.tank-card');
const selectedInfo = document.getElementById('selected-tank-info');
const confirmClassBtn = document.getElementById('confirm-class-btn');
const backToMenuBtn = document.getElementById('back-to-menu-btn');

// 初始化选择界面
tankCards.forEach(card => {
    card.addEventListener('click', () => {
        // 移除其他选中状态
        tankCards.forEach(c => {
            const cls = c.dataset.class;
            const config = TANK_CLASSES[cls];
            c.style.borderColor = config ? config.color : '#0ff';
            c.style.boxShadow = 'none';
            c.style.transform = 'scale(1)';
        });
        
        // 设置当前选中
        selectedClass = card.dataset.class;
        const config = TANK_CLASSES[selectedClass];
        const color = config ? config.color : '#0ff';
                     
        card.style.borderColor = '#fff';
        card.style.boxShadow = `0 0 15px ${color}`;
        card.style.transform = 'scale(1.1)';
        
        // 更新描述
        selectedInfo.textContent = config.description;
        selectedInfo.style.color = color;
    });
});

// 默认选中第一个
if (tankCards.length > 0) {
    tankCards[0].click();
}

confirmClassBtn.addEventListener('click', () => {
    startGame(false);
});

backToMenuBtn.addEventListener('click', () => {
    selectionScreen.classList.remove('active');
    startScreen.classList.add('active');
});

// 修改开始按钮逻辑
document.getElementById('start-btn').onclick = () => {
    startScreen.classList.remove('active');
    selectionScreen.classList.add('active');
};

function updatePlayerAI() {
    playerMoveTimer--;
    
    let prevX = player.x;
    let prevY = player.y;
    
    // 移动逻辑
    if (playerMoveTimer <= 0) {
        playerMoveTimer = 15; // 缩短决策间隔，让反应更灵敏
        
        // 寻找最近的敌人
        let target = null;
        let minDist = Infinity;
        
        for(let e of enemies) {
            let d = Math.abs(e.x - player.x) + Math.abs(e.y - player.y);
            if (d < minDist) {
                minDist = d;
                target = e;
            }
        }
        
        let path = null;
        if (target) {
            // 尝试寻路到敌人附近
            path = astar.findPath(player.x + player.width/2, player.y + player.height/2, target.x + target.width/2, target.y + target.height/2, gameMap.walls);
        } else {
            // 没敌人时，寻路回基地
            path = astar.findPath(player.x + player.width/2, player.y + player.height/2, 380 + 20, 560 + 20, gameMap.walls);
        }

        if (path && path.length > 0) {
            // 跟随路径
            let nextNode = path[0];
            let nextWorldPos = astar.gridToWorld(nextNode.c, nextNode.r);
            
            // 简单的方向判断
            let dx = nextWorldPos.x - (player.x + player.width/2);
            let dy = nextWorldPos.y - (player.y + player.height/2);
            
            if (Math.abs(dx) > Math.abs(dy)) {
                playerCurrentDir = dx > 0 ? 1 : 3;
            } else {
                playerCurrentDir = dy > 0 ? 2 : 0;
            }
        } else {
            // 寻路失败（可能被堵死），随机移动
            if (Math.random() < 0.2) {
                playerCurrentDir = Utils.random(0, 3);
            }
        }
    }
    
    player.move(playerCurrentDir, gameMap.walls, enemies);
    
    // 如果被卡住（位置没变），立即重置计时器以换个方向
    if (Math.abs(player.x - prevX) < 0.1 && Math.abs(player.y - prevY) < 0.1) {
        playerMoveTimer = 0;
        playerCurrentDir = Utils.random(0, 3); // 强制随机转向
    }
    
    // 射击逻辑
    // 如果朝向方向有敌人，或者随机射击
    let shouldShoot = false;
    if (Math.random() < 0.05) shouldShoot = true; // 基础随机射击
    
    // 简单的射线检测
    if (!shouldShoot) {
        let cx = player.x + player.width/2;
        let cy = player.y + player.height/2;
        for(let e of enemies) {
            let ex = e.x + e.width/2;
            let ey = e.y + e.height/2;
            
            if (playerCurrentDir === 0 && Math.abs(ex - cx) < 20 && ey < cy) shouldShoot = true;
            if (playerCurrentDir === 1 && Math.abs(ey - cy) < 20 && ex > cx) shouldShoot = true;
            if (playerCurrentDir === 2 && Math.abs(ex - cx) < 20 && ey > cy) shouldShoot = true;
            if (playerCurrentDir === 3 && Math.abs(ey - cy) < 20 && ex < cx) shouldShoot = true;
        }
    }

    if (shouldShoot) {
        let newBullets = player.shoot(particleSystem);
        if (newBullets) {
            if (Array.isArray(newBullets)) {
                bullets.push(...newBullets);
            } else {
                bullets.push(newBullets);
            }
        }
    }
}

// 辅助函数：生成分裂弹碎片
function spawnClusterFragments(x, y, owner) {
    const fragmentCount = 6;
    for (let i = 0; i < fragmentCount; i++) {
        let angle = (Math.PI * 2 / fragmentCount) * i;
        // 创建碎片：使用cluster类型但标记为碎片
        // constructor(x, y, direction, owner, angle, particleSystem, damage, speed, type)
        let fragment = new Bullet(x, y, 0, owner, angle, particleSystem, 15, 6, 'cluster');
        fragment.isFragment = true; // 标记为碎片，防止无限分裂
        fragment.width = 4;
        fragment.height = 4;
        bullets.push(fragment);
    }
    if (soundManager.playCluster) {
        soundManager.playCluster();
    }
}

// 黑洞类
class BlackHole {
    constructor(x, y, owner) {
        this.x = x;
        this.y = y;
        this.owner = owner;
        this.radius = 0;
        this.maxRadius = 120;
        this.life = 180; // 3秒 (60fps)
        this.damage = 2; // 每帧伤害
        this.pullForce = 2;
        this.active = true;
    }

    update(enemies) {
        this.life--;
        if (this.life <= 0) {
            this.active = false;
            return;
        }

        // 展开动画
        if (this.radius < this.maxRadius) {
            this.radius += 5;
        }

        // 吸附敌人
        for (let enemy of enemies) {
            if (!enemy.active) continue;
            
            const dist = Utils.distance(this.x, this.y, enemy.x + enemy.width/2, enemy.y + enemy.height/2);
            
            if (dist < this.radius) {
                // 计算吸力方向
                const dx = this.x - (enemy.x + enemy.width/2);
                const dy = this.y - (enemy.y + enemy.height/2);
                const angle = Math.atan2(dy, dx);
                
                // 施加吸力 (距离越近吸力越大)
                const force = this.pullForce * (1 + (this.radius - dist) / this.radius);
                
                // 移动敌人 (忽略碰撞检测，强制位移)
                enemy.x += Math.cos(angle) * force;
                enemy.y += Math.sin(angle) * force;
                
                // 造成持续伤害
                if (this.life % 10 === 0) { // 每10帧造成一次伤害
                    if (enemy.takeDamage(this.damage)) {
                        particleSystem.createExplosion(enemy.x + 20, enemy.y + 20, '#8a2be2', 10);
                    }
                }
            }
        }
        
        // 视觉特效：随机生成向心粒子
        if (Math.random() < 0.5) {
            const angle = Math.random() * Math.PI * 2;
            const dist = this.radius;
            const px = this.x + Math.cos(angle) * dist;
            const py = this.y + Math.sin(angle) * dist;
            // 这里可以添加一个向心移动的粒子，暂时用简单的闪烁代替
            // particleSystem.createParticle(px, py, ...); 
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        // 旋转效果
        const rotation = (Date.now() / 1000) * Math.PI; // 每2秒一圈
        ctx.rotate(rotation);

        // 绘制黑洞本体
        const gradient = ctx.createRadialGradient(0, 0, 5, 0, 0, this.radius);
        gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
        gradient.addColorStop(0.5, 'rgba(75, 0, 130, 0.5)');
        gradient.addColorStop(1, 'rgba(138, 43, 226, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // 绘制吸积盘线条
        ctx.strokeStyle = 'rgba(138, 43, 226, 0.5)';
        ctx.lineWidth = 2;
        for(let i=0; i<3; i++) {
            ctx.beginPath();
            ctx.arc(0, 0, this.radius * (0.3 + i*0.2), i + rotation, i + rotation + Math.PI);
            ctx.stroke();
        }

        ctx.restore();
    }
}

init();
