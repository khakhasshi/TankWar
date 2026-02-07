// 坦克类型定义
const TANK_CLASSES = {
    'classic': {
        name: '经典',
        hp: 100,
        speed: 3.5,
        cooldown: 25,
        damage: 25,
        bulletSpeed: 8,
        color: '#0ff',
        description: '平衡型坦克，各项能力均衡'
    },
    'heavy': {
        name: '重炮',
        hp: 150,
        speed: 2.5,
        cooldown: 50,
        damage: 100,
        bulletSpeed: 12,
        color: '#f00',
        description: '高伤害，高血量，但移动和射速较慢'
    },
    'rapid': {
        name: '加特林',
        hp: 80,
        speed: 4,
        cooldown: 8,
        damage: 10,
        bulletSpeed: 10,
        color: '#ff0',
        description: '极快射速，高机动性，但单发伤害低'
    },
    'shotgun': {
        name: '散弹',
        hp: 100,
        speed: 3,
        cooldown: 45,
        damage: 20,
        bulletSpeed: 9,
        color: '#0f0',
        description: '一次发射多枚子弹，近战爆发强'
    },
    'laser': {
        name: '激光',
        hp: 90,
        speed: 3.5,
        cooldown: 60,
        damage: 45,
        bulletSpeed: 15,
        color: '#00ffff',
        description: '发射高能激光，冷却长，伤害高，带溅射'
    },
    'ricochet': {
        name: '弹射',
        hp: 110,
        speed: 3,
        cooldown: 15,
        damage: 15,
        bulletSpeed: 7,
        color: '#ffaa00',
        description: '子弹可在墙壁反弹一次，适合复杂地形'
    },
    'flame': {
        name: '火焰',
        hp: 100,
        speed: 4,
        cooldown: 4,
        damage: 5,
        bulletSpeed: 7,
        color: '#ff4500',
        description: '喷射火焰，射速极快，近战持续伤害高'
    },
    'missile': {
        name: '导弹',
        hp: 120,
        speed: 2.5,
        cooldown: 70,
        damage: 60,
        bulletSpeed: 5,
        color: '#9932cc',
        description: '发射追踪导弹，自动寻找目标，威力巨大'
    },
    'tesla': {
        name: '电磁',
        hp: 90,
        speed: 3.5,
        cooldown: 45,
        damage: 35,
        bulletSpeed: 12,
        color: '#4169e1',
        description: '发射闪电球，命中后连锁攻击附近敌人'
    },
    'cluster': {
        name: '分裂',
        hp: 110,
        speed: 2.5,
        cooldown: 60,
        damage: 40,
        bulletSpeed: 9,
        color: '#c71585',
        description: '发射母弹，击中目标后分裂出6枚子弹'
    },
    'explosive': {
        name: '高爆',
        hp: 110,
        speed: 2.5,
        cooldown: 55,
        damage: 80,
        bulletSpeed: 10,
        color: '#ff8c00',
        description: '发射高爆弹头，造成大范围爆炸伤害'
    },
    'void': {
        name: '虚空',
        hp: 130,
        speed: 2.0,
        cooldown: 100,
        damage: 10, // 初始伤害低，主要靠黑洞持续伤害
        bulletSpeed: 6,
        color: '#8a2be2', // 蓝紫色
        description: '发射奇点，生成黑洞吸附并持续伤害敌人'
    }
};

class Tank {
    constructor(x, y, type, classType = 'classic') {
        this.x = x;
        this.y = y;
        this.width = 40;
        this.height = 40;
        this.type = type; // 'player' or 'enemy'
        this.classType = classType;
        
        // 获取类型配置
        const config = TANK_CLASSES[classType] || TANK_CLASSES['classic'];
        
        this.direction = 0; // 0: up, 1: right, 2: down, 3: left
        this.speed = type === 'player' ? config.speed : 2;
        this.baseSpeed = this.speed; // 记录基础速度
        this.active = true;
        this.cooldown = 0;
        this.maxCooldown = type === 'player' ? config.cooldown : 60;
        this.weaponLevel = 0; // 0: 普通, 1: 射速+, 2: 散弹
        
        // 战斗属性
        this.damage = config.damage;
        this.bulletSpeed = config.bulletSpeed;
        
        // 生命值系统
        this.maxHP = config.hp;
        this.hp = this.maxHP;
        
        // 道具效果
        this.hasShield = false;
        this.shieldEndTime = 0;
        this.speedBoostEndTime = 0;
        
        // 名称（用于显示）
        this.name = '';
        this.team = ''; // 'red' or 'blue'
    }

    move(dir, mapWalls, otherTanks) {
        this.direction = dir;
        let nextX = this.x;
        let nextY = this.y;

        switch(dir) {
            case 0: nextY -= this.speed; break;
            case 1: nextX += this.speed; break;
            case 2: nextY += this.speed; break;
            case 3: nextX -= this.speed; break;
        }

        // 边界检查
        if (nextX < 0) nextX = 0;
        if (nextY < 0) nextY = 0;
        if (nextX + this.width > 800) nextX = 800 - this.width;
        if (nextY + this.height > 600) nextY = 600 - this.height;

        // 碰撞检测
        let rect = {x: nextX, y: nextY, width: this.width, height: this.height};
        
        // 检查墙壁
        for (let wall of mapWalls) {
            if (Utils.rectIntersect(rect, wall)) {
                return; // 碰撞，不移动
            }
        }

        // 检查其他坦克
        if (otherTanks) {
            for (let tank of otherTanks) {
                if (tank !== this && tank.active && Utils.rectIntersect(rect, tank)) {
                    return;
                }
            }
        }

        this.x = nextX;
        this.y = nextY;
    }

    shoot(particleSystem = null) {
        if (this.cooldown > 0) return null;
        
        // 武器等级1：射速提升 (基于基础冷却时间减少)
        let currentMaxCooldown = this.maxCooldown;
        if (this.type === 'player' && this.weaponLevel >= 1) {
            currentMaxCooldown = Math.max(5, this.maxCooldown * 0.7);
        }
        
        this.cooldown = currentMaxCooldown;
        
        // 子弹发射位置计算
        let bx = this.x + this.width / 2 - 3;
        let by = this.y + this.height / 2 - 3;
        
        switch(this.direction) {
            case 0: by = this.y - 6; break;
            case 1: bx = this.x + this.width; break;
            case 2: by = this.y + this.height; break;
            case 3: bx = this.x - 6; break;
        }

        // 添加枪口闪光效果
        if (particleSystem) {
            let color = this.type === 'player' ? '#ff0' : '#f00';
            if (this.classType === 'laser') color = '#0ff';
            if (this.classType === 'ricochet') color = '#fa0';
            if (this.classType === 'flame') color = '#ff4500';
            if (this.classType === 'missile') color = '#9932cc';
            if (this.classType === 'tesla') color = '#4169e1';
            if (this.classType === 'cluster') color = '#c71585';
            particleSystem.createFlash(bx + 3, by + 3, color);
        }

        let bullets = [];
        
        // 散弹类型特殊处理
        if (this.classType === 'shotgun') {
            let baseAngle = 0;
            switch(this.direction) {
                case 0: baseAngle = -Math.PI / 2; break;
                case 1: baseAngle = 0; break;
                case 2: baseAngle = Math.PI / 2; break;
                case 3: baseAngle = Math.PI; break;
            }
            
            // 发射3发子弹
            bullets.push(new Bullet(bx, by, this.direction, this.type, baseAngle, particleSystem, this.damage, this.bulletSpeed, this.classType));
            bullets.push(new Bullet(bx, by, this.direction, this.type, baseAngle - 0.15, particleSystem, this.damage, this.bulletSpeed, this.classType));
            bullets.push(new Bullet(bx, by, this.direction, this.type, baseAngle + 0.15, particleSystem, this.damage, this.bulletSpeed, this.classType));
            
            // 升级后发射5发
            if (this.weaponLevel >= 2) {
                bullets.push(new Bullet(bx, by, this.direction, this.type, baseAngle - 0.3, particleSystem, this.damage, this.bulletSpeed, this.classType));
                bullets.push(new Bullet(bx, by, this.direction, this.type, baseAngle + 0.3, particleSystem, this.damage, this.bulletSpeed, this.classType));
            }
        } else if (this.classType === 'flame') {
            // 火焰喷射器：随机角度散射
            let baseAngle = 0;
            switch(this.direction) {
                case 0: baseAngle = -Math.PI / 2; break;
                case 1: baseAngle = 0; break;
                case 2: baseAngle = Math.PI / 2; break;
                case 3: baseAngle = Math.PI; break;
            }
            // 随机偏移 +/- 0.2弧度
            const spread = (Math.random() - 0.5) * 0.4;
            bullets.push(new Bullet(bx, by, this.direction, this.type, baseAngle + spread, particleSystem, this.damage, this.bulletSpeed, this.classType));
            
        } else {
            // 普通发射 (包括 classic, heavy, rapid, laser, ricochet, missile)
            bullets.push(new Bullet(bx, by, this.direction, this.type, null, particleSystem, this.damage, this.bulletSpeed, this.classType));

            // 武器等级2：散弹 (发射额外两发倾斜子弹) - 仅对非散弹枪生效
            // 注意：激光和弹射炮台也可以享受这个升级
            // 导弹不享受此升级（太强了）
            if (this.type === 'player' && this.weaponLevel >= 2 && this.classType !== 'missile') {
                let baseAngle = 0;
                switch(this.direction) {
                    case 0: baseAngle = -Math.PI / 2; break;
                    case 1: baseAngle = 0; break;
                    case 2: baseAngle = Math.PI / 2; break;
                    case 3: baseAngle = Math.PI; break;
                }
                bullets.push(new Bullet(bx, by, this.direction, this.type, baseAngle - 0.15, particleSystem, this.damage, this.bulletSpeed, this.classType));
                bullets.push(new Bullet(bx, by, this.direction, this.type, baseAngle + 0.15, particleSystem, this.damage, this.bulletSpeed, this.classType));
            }
        }
        
        return bullets;
    }

    update() {
        if (this.cooldown > 0) this.cooldown--;
        
        // 更新道具效果
        const currentTime = Date.now();
        
        // 检查护盾是否过期
        if (this.hasShield && currentTime > this.shieldEndTime) {
            this.hasShield = false;
        }
        
        // 检查加速是否过期
        if (currentTime < this.speedBoostEndTime) {
            this.speed = this.baseSpeed * 1.5; // 加速50%
        } else {
            this.speed = this.baseSpeed;
        }
    }
    
    // 受到伤害
    takeDamage(damage) {
        if (this.hasShield) {
            return false; // 护盾保护，不受伤
        }
        
        this.hp -= damage;
        if (this.hp <= 0) {
            this.hp = 0;
            this.active = false;
            return true; // 坦克被摧毁
        }
        return false;
    }
    
    // 治疗
    heal(amount) {
        this.hp = Math.min(this.maxHP, this.hp + amount);
    }
    
    // 激活护盾
    activateShield(duration) {
        this.hasShield = true;
        this.shieldEndTime = Date.now() + duration;
    }
    
    // 激活加速
    activateSpeedBoost(duration) {
        this.speedBoostEndTime = Date.now() + duration;
    }

    draw(ctx) {
        if (!this.active) return;
        
        ctx.save();
        
        // 绘制护盾效果
        if (this.hasShield) {
            ctx.save();
            ctx.translate(this.x + this.width/2, this.y + this.height/2);
            
            // 护盾脉冲动画
            const pulse = Math.sin(Date.now() * 0.01) * 0.2 + 1;
            ctx.strokeStyle = '#00f';
            ctx.shadowColor = '#00f';
            ctx.shadowBlur = 15;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 30 * pulse, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
        
        // 绘制加速效果
        if (Date.now() < this.speedBoostEndTime) {
            ctx.save();
            // 拖尾效果
            ctx.globalAlpha = 0.3;
            ctx.fillStyle = '#ff0';
            for (let i = 0; i < 3; i++) {
                const offset = (i + 1) * 5;
                let trailX = this.x;
                let trailY = this.y;
                switch(this.direction) {
                    case 0: trailY += offset; break;
                    case 1: trailX -= offset; break;
                    case 2: trailY -= offset; break;
                    case 3: trailX += offset; break;
                }
                ctx.fillRect(trailX, trailY, this.width, this.height);
            }
            ctx.restore();
        }
        
        ctx.translate(this.x + this.width/2, this.y + this.height/2);
        ctx.rotate(this.direction * Math.PI / 2);
        
        // 确定颜色
        let mainColor, glowColor;
        
        if (this.type === 'player') {
            const classInfo = TANK_CLASSES[this.classType] || TANK_CLASSES['classic'];
            mainColor = classInfo.color || '#0ff';
            glowColor = mainColor;
        } else {
            // 敌人颜色
            if (this.team === 'red') {
                mainColor = '#f00';
            } else if (this.team === 'blue') {
                mainColor = '#00f';
            } else {
                mainColor = '#f00';
            }
            glowColor = mainColor;
        }

        // 1. 绘制履带
        ctx.fillStyle = '#222';
        ctx.shadowBlur = 0;
        // 左履带
        ctx.fillRect(-18, -18, 8, 36);
        // 右履带
        ctx.fillRect(10, -18, 8, 36);
        
        // 履带细节 (纹路)
        ctx.fillStyle = '#111';
        for(let i = -16; i < 18; i+=4) {
            ctx.fillRect(-18, i, 8, 2);
            ctx.fillRect(10, i, 8, 2);
        }

        // 2. 绘制车身
        ctx.fillStyle = '#1a1a1a'; // 深色底座
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 15;
        ctx.fillRect(-12, -14, 24, 28);
        
        // 车身霓虹线条
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(-10, -12, 20, 24);
        
        // 3. 绘制炮塔底座
        ctx.fillStyle = '#111';
        ctx.fillRect(-8, -8, 16, 16);
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(-8, -8, 16, 16);

        // 4. 绘制炮管 (根据类型变化)
        ctx.fillStyle = '#333';
        ctx.shadowBlur = 0;
        
        if (this.classType === 'shotgun') {
            // 散弹：三管
            ctx.fillRect(-6, -24, 4, 16);
            ctx.fillRect(-2, -26, 4, 18);
            ctx.fillRect(2, -24, 4, 16);
        } else if (this.classType === 'heavy') {
            // 重炮：粗短
            ctx.fillRect(-6, -22, 12, 14);
            ctx.fillStyle = mainColor;
            ctx.fillRect(-6, -22, 12, 4); // 炮口光环
        } else if (this.classType === 'rapid') {
            // 加特林：细长多管
            ctx.fillRect(-2, -28, 4, 20);
            ctx.fillStyle = '#555';
            ctx.fillRect(-3, -26, 6, 2);
            ctx.fillRect(-3, -22, 6, 2);
        } else if (this.classType === 'laser') {
            // 激光：科技感发射器
            ctx.fillStyle = '#222';
            ctx.fillRect(-4, -24, 8, 16);
            ctx.fillStyle = mainColor; // 核心发光
            ctx.fillRect(-2, -24, 4, 16);
        } else if (this.classType === 'missile') {
             // 导弹：发射架
            ctx.fillStyle = '#222';
            ctx.fillRect(-9, -20, 18, 12);
            // 导弹头
            ctx.fillStyle = mainColor;
            ctx.beginPath(); ctx.arc(-5, -20, 3, 0, Math.PI*2); ctx.fill();
            ctx.beginPath(); ctx.arc(5, -20, 3, 0, Math.PI*2); ctx.fill();
        } else if (this.classType === 'flame') {
            // 火焰：喷嘴
            ctx.fillStyle = '#333';
            ctx.fillRect(-5, -22, 10, 14);
            ctx.fillStyle = '#f50'; // 橙色喷口
            ctx.beginPath();
            ctx.arc(0, -22, 5, 0, Math.PI, true);
            ctx.fill();
        } else if (this.classType === 'tesla') {
            // 电磁：线圈
            ctx.fillStyle = '#222';
            ctx.fillRect(-6, -24, 12, 16);
            // 线圈绕组
            ctx.strokeStyle = '#0ff';
            ctx.lineWidth = 1;
            for(let i=0; i<4; i++) {
                ctx.strokeRect(-5, -22 + i*4, 10, 2);
            }
            // 顶部放电针
            ctx.fillStyle = '#fff';
            ctx.fillRect(-1, -28, 2, 4);
        } else if (this.classType === 'cluster') {
            // 分裂：大口径短炮
            ctx.fillStyle = '#222';
            ctx.fillRect(-8, -20, 16, 12);
            ctx.fillStyle = '#c71585';
            ctx.fillRect(-6, -20, 12, 4); // 炮口环
            // 侧面弹仓
            ctx.fillStyle = '#444';
            ctx.fillRect(-10, -12, 4, 8);
            ctx.fillRect(6, -12, 4, 8);
        } else {
            // 经典：标准炮管
            ctx.fillRect(-3, -24, 6, 16);
            ctx.fillStyle = mainColor;
            ctx.fillRect(-3, -24, 6, 4); // 炮口装饰
        }

        // 5. 核心能量点
        ctx.fillStyle = mainColor;
        ctx.shadowColor = mainColor;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
        
        // 绘制血条
        this.drawHealthBar(ctx);
        
        // 绘制名称
        if (this.name) {
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.fillStyle = mainColor;
            ctx.shadowBlur = 5;
            ctx.shadowColor = glowColor;
            ctx.fillText(this.name, this.x + this.width/2, this.y - 20);
            ctx.shadowBlur = 0;
        }
    }
    
    // 绘制血条
    drawHealthBar(ctx) {
        const barWidth = 40;
        const barHeight = 4;
        const barX = this.x;
        const barY = this.y - 10;
        
        // 背景（红色）
        ctx.fillStyle = '#300';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        
        // 当前生命值（绿到红渐变）
        const hpPercent = this.hp / this.maxHP;
        const hpBarWidth = barWidth * hpPercent;
        
        if (hpPercent > 0.5) {
            ctx.fillStyle = '#0f0';
        } else if (hpPercent > 0.25) {
            ctx.fillStyle = '#ff0';
        } else {
            ctx.fillStyle = '#f00';
        }
        
        ctx.fillRect(barX, barY, hpBarWidth, barHeight);
        
        // 边框
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barWidth, barHeight);
    }
    
    getRect() {
        return {
            x: this.x,
            y: this.y,
            width: this.width,
            height: this.height
        };
    }
}

class EnemyTank extends Tank {
    constructor(x, y, classType = 'classic') {
        super(x, y, 'enemy', classType);
        this.speed = 2;
        this.moveTimer = 0;
        this.currentDir = 2;
        this.maxCooldown = 60; // 敌人射速慢一点

        // 如果是导弹坦克，初始化A*算法
        if (this.classType === 'missile') {
            this.astar = new AStar(800, 600, 40);
            this.pathUpdateTimer = 0; // 路径更新计时器
            this.currentPath = [];
        }
    }

    updateAI(mapWalls, playerTank, otherEnemies, particleSystem = null) {
        super.update();
        
        // 导弹坦克使用A*算法追踪玩家
        if (this.classType === 'missile' && playerTank.active) {
            this.pathUpdateTimer--;
            
            // 每隔一段时间更新路径（避免每帧计算，优化性能）
            if (this.pathUpdateTimer <= 0) {
                this.pathUpdateTimer = 30; // 每30帧更新一次路径
                
                // 计算中心点
                const startX = this.x + this.width / 2;
                const startY = this.y + this.height / 2;
                const endX = playerTank.x + playerTank.width / 2;
                const endY = playerTank.y + playerTank.height / 2;
                
                // 获取路径
                this.currentPath = this.astar.findPath(startX, startY, endX, endY, mapWalls);
            }
            
            // 如果有路径，沿着路径移动
            if (this.currentPath && this.currentPath.length > 0) {
                const nextNode = this.currentPath[0];
                const targetPos = this.astar.gridToWorld(nextNode.c, nextNode.r);
                
                // 简单的移动逻辑：判断目标点相对于当前位置的方向
                // 容差设为5像素
                const dx = targetPos.x - (this.x + this.width / 2);
                const dy = targetPos.y - (this.y + this.height / 2);
                
                if (Math.abs(dx) > Math.abs(dy)) {
                    this.currentDir = dx > 0 ? 1 : 3;
                } else {
                    this.currentDir = dy > 0 ? 2 : 0;
                }
                
                // 如果非常接近目标点，移除该节点，前往下一个
                if (Math.abs(dx) < 5 && Math.abs(dy) < 5) {
                    this.currentPath.shift();
                }
            } else {
                // 无路径或已到达，简单的朝向玩家
                 if (Math.abs(playerTank.x - this.x) > Math.abs(playerTank.y - this.y)) {
                    this.currentDir = playerTank.x > this.x ? 1 : 3;
                } else {
                    this.currentDir = playerTank.y > this.y ? 2 : 0;
                }
            }
            
            this.move(this.currentDir, mapWalls, [playerTank, ...otherEnemies]);
            
            // 导弹坦克射击频率稍高
            if (Math.random() < 0.03) {
                return this.shoot(particleSystem);
            }
            return null;
        }
        
        // 简单的AI：随机移动，偶尔朝向玩家
        this.moveTimer--;
        if (this.moveTimer <= 0) {
            this.moveTimer = Utils.random(30, 100);
            
            // 30% 概率朝向玩家
            if (Math.random() < 0.3 && playerTank.active) {
                if (Math.abs(playerTank.x - this.x) > Math.abs(playerTank.y - this.y)) {
                    this.currentDir = playerTank.x > this.x ? 1 : 3;
                } else {
                    this.currentDir = playerTank.y > this.y ? 2 : 0;
                }
            } else {
                this.currentDir = Utils.random(0, 3);
            }
        }

        this.move(this.currentDir, mapWalls, [playerTank, ...otherEnemies]);

        // 随机射击
        if (Math.random() < 0.02) {
            return this.shoot(particleSystem);
        }
        return null;
    }
}
