// 在线对战游戏逻辑
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 游戏状态
const ONLINE_STATE = {
    MENU: 0,
    LOBBY: 1,
    WAITING: 2,
    PLAYING: 3
};

let currentState = ONLINE_STATE.MENU;
let network = null;
let localPlayer = null;
let remotePlayers = new Map();
let bullets = [];
let pvpMap = null;
let particleSystem = null;
let powerUpManager = null;
let gameStartTime = 0;
let selectedMap = 'classic';

// UI 元素
const onlineMenu = document.getElementById('online-menu');
const createRoomMenu = document.getElementById('create-room-menu');
const roomListMenu = document.getElementById('room-list-menu');
const roomWaiting = document.getElementById('room-waiting');
const gameStats = document.getElementById('game-stats');
const reconnectOverlay = document.getElementById('reconnect-overlay');

const playerNameInput = document.getElementById('player-name-input');
const setNameBtn = document.getElementById('set-name-btn');
const connectionStatus = document.getElementById('connection-status');

const createRoomBtn = document.getElementById('create-room-btn');
const joinRoomBtn = document.getElementById('join-room-btn');
const confirmCreateBtn = document.getElementById('confirm-create-btn');
const cancelCreateBtn = document.getElementById('cancel-create-btn');
const refreshRoomsBtn = document.getElementById('refresh-rooms-btn');
const backFromListBtn = document.getElementById('back-from-list-btn');

const readyBtn = document.getElementById('ready-btn');
const leaveRoomBtn = document.getElementById('leave-room-btn');

const killFeed = document.getElementById('kill-feed');

// 输入控制
const keys = {};
window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
    }
});

window.addEventListener('keyup', e => {
    keys[e.code] = false;
});

// 初始化
function init() {
    network = new NetworkManager();
    particleSystem = new Utils.ParticleSystem();
    pvpMap = new PVPMap(canvas.width, canvas.height);
    powerUpManager = new PowerUpManager(canvas.width, canvas.height);
    
    // 初始化移动端控件
    if (typeof setupMobileControls === 'function') {
        setupMobileControls(keys);
    }

    setupEventListeners();
    drawBackground();
}

function setupEventListeners() {
    // backToMainBtn 的返回功能已经在 HTML 中用 onclick 处理

    // 设置名称
    setNameBtn.addEventListener('click', setPlayerName);
    playerNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') setPlayerName();
    });

    // 房间操作
    createRoomBtn.addEventListener('click', () => showScreen(createRoomMenu));
    joinRoomBtn.addEventListener('click', () => {
        showScreen(roomListMenu);
        network.getRoomList();
    });

    confirmCreateBtn.addEventListener('click', createRoom);
    cancelCreateBtn.addEventListener('click', () => showScreen(onlineMenu));
    refreshRoomsBtn.addEventListener('click', () => network.getRoomList());
    backFromListBtn.addEventListener('click', () => showScreen(onlineMenu));

    readyBtn.addEventListener('click', toggleReady);
    leaveRoomBtn.addEventListener('click', leaveRoom);

    // 网络事件回调
    setupNetworkCallbacks();
}

function setupNetworkCallbacks() {
    window.onRoomListUpdate = updateRoomList;
    window.onRoomCreated = onRoomCreated;
    window.onRoomJoined = onRoomJoined;
    window.onJoinRoomError = (error) => alert(error);
    window.onPlayerJoined = updateRoomPlayers;
    window.onPlayerLeft = updateRoomPlayers;
    window.onPlayerReadyUpdate = updateRoomPlayers;
    window.onGameStart = startOnlineGame;
    window.onGameStateUpdate = updateRemotePlayer;
    window.onFullGameStateUpdate = syncFullGameState;
    window.onPlayerShoot = handleRemoteShoot;
    window.onKillEvent = showKillMessage;
    
    // 连接状态回调
    window.onNetworkConnect = () => {
        connectionStatus.textContent = '已连接';
        connectionStatus.style.color = '#0f0';
        reconnectOverlay.style.display = 'none';
    };
    
    window.onNetworkDisconnect = () => {
        connectionStatus.textContent = '连接断开';
        connectionStatus.style.color = '#f00';
        if (currentState !== ONLINE_STATE.MENU) {
            reconnectOverlay.style.display = 'flex';
        }
    };
    
    window.onPlayerDisconnected = (data) => {
        const msg = `${data.name} 断开连接`;
        showKillFeed(msg);
    };
    
    window.onPlayerReconnected = (data) => {
        const msg = `${data.name} 重新连接`;
        showKillFeed(msg);
    };
    
    window.onRejoinError = (error) => {
        alert('重连失败: ' + error);
        location.reload();
    };
}

async function setPlayerName() {
    const name = playerNameInput.value.trim();
    if (!name) {
        alert('请输入名称');
        return;
    }

    connectionStatus.textContent = '正在连接...';
    connectionStatus.style.color = '#ff0';

    try {
        // 连接到服务器（根据部署环境修改URL）
        const serverUrl = window.location.hostname === 'localhost' 
            ? 'http://localhost:3000' 
            : window.location.origin;
        
        await network.connect(serverUrl);
        network.setPlayerName(name);

        connectionStatus.textContent = '✅ 已连接';
        connectionStatus.classList.add('connected');
        
        createRoomBtn.disabled = false;
        joinRoomBtn.disabled = false;
        setNameBtn.disabled = true;
        playerNameInput.disabled = true;
    } catch (error) {
        connectionStatus.textContent = '❌ 连接失败';
        connectionStatus.style.color = '#f00';
        alert('无法连接到服务器');
    }
}

function createRoom() {
    const roomName = document.getElementById('room-name-input').value.trim() || '未命名房间';
    const maxPlayers = parseInt(document.getElementById('max-players-select').value);
    selectedMap = document.getElementById('map-select').value;
    
    network.createRoom(roomName, maxPlayers, selectedMap);
}

function onRoomCreated(room) {
    currentState = ONLINE_STATE.WAITING;
    showScreen(roomWaiting);
    document.getElementById('current-room-name').textContent = room.name;
    updateRoomPlayers(room);
}

function onRoomJoined(room) {
    currentState = ONLINE_STATE.WAITING;
    showScreen(roomWaiting);
    document.getElementById('current-room-name').textContent = room.name;
    updateRoomPlayers(room);
}

function updateRoomList(rooms) {
    const container = document.getElementById('room-list-container');
    
    if (rooms.length === 0) {
        container.innerHTML = '<div class="no-rooms">暂无可用房间</div>';
        return;
    }

    container.innerHTML = rooms.map(room => `
        <div class="room-item">
            <div class="room-info">
                <div class="room-name">${room.name}</div>
                <div class="room-players">${room.currentPlayers}/${room.maxPlayers} 玩家</div>
            </div>
            <button class="join-room-btn" onclick="joinRoom('${room.id}')">加入</button>
        </div>
    `).join('');
}

function joinRoom(roomId) {
    network.joinRoom(roomId);
}

function updateRoomPlayers(room) {
    const container = document.getElementById('players-in-room');
    
    container.innerHTML = room.players.map(player => {
        const isHost = player.id === room.hostId;
        const isReady = player.ready ? 'ready' : '';
        const teamClass = player.team === 'red' ? 'red-team' : 'blue-team';
        
        return `
            <div class="player-item ${isReady} ${teamClass}">
                <div>
                    <span class="player-name">${player.name}</span>
                    ${isHost ? '<span class="host-badge">房主</span>' : ''}
                </div>
                <span class="player-status ${isReady}">${player.ready ? '✓ 准备' : '未准备'}</span>
            </div>
        `;
    }).join('');
}

function toggleReady() {
    network.toggleReady();
    readyBtn.textContent = readyBtn.textContent === '准备' ? '取消准备' : '准备';
}

function leaveRoom() {
    network.leaveRoom();
    currentState = ONLINE_STATE.LOBBY;
    showScreen(onlineMenu);
    readyBtn.textContent = '准备';
}

function startOnlineGame(room) {
    currentState = ONLINE_STATE.PLAYING;
    hideAllScreens();
    gameStats.style.display = 'flex';

    // 初始化地图（使用选定的地图类型）
    const mapType = room.mapType || selectedMap || 'classic';
    pvpMap.generatePVPMap(mapType);

    // 创建本地玩家
    const myPlayerData = room.players.find(p => p.id === network.playerId);
    const spawnX = myPlayerData.team === 'red' ? 50 : 750;
    const spawnY = 300;
    
    localPlayer = new Tank(spawnX, spawnY, 'player');
    localPlayer.id = network.playerId;
    localPlayer.team = myPlayerData.team;
    localPlayer.name = myPlayerData.name;

    // 初始化远程玩家
    remotePlayers.clear();
    room.players.forEach(p => {
        if (p.id !== network.playerId) {
            const enemySpawnX = p.team === 'red' ? 50 : 750;
            const enemy = new Tank(enemySpawnX, 300, 'enemy');
            enemy.id = p.id;
            enemy.team = p.team;
            enemy.name = p.name;
            remotePlayers.set(p.id, enemy);
        }
    });

    bullets = [];
    powerUpManager.clear();
    gameStartTime = Date.now();
    gameLoop();
}

function update() {
    if (currentState !== ONLINE_STATE.PLAYING) return;

    // 本地玩家控制
    if (localPlayer && localPlayer.active) {
        let moved = false;
        if (keys['ArrowUp'] || keys['KeyW']) { localPlayer.move(0, pvpMap.walls, []); moved = true; }
        else if (keys['ArrowRight'] || keys['KeyD']) { localPlayer.move(1, pvpMap.walls, []); moved = true; }
        else if (keys['ArrowDown'] || keys['KeyS']) { localPlayer.move(2, pvpMap.walls, []); moved = true; }
        else if (keys['ArrowLeft'] || keys['KeyA']) { localPlayer.move(3, pvpMap.walls, []); moved = true; }

        if (keys['Space']) {
            let newBullets = localPlayer.shoot();
            if (newBullets) {
                if (Array.isArray(newBullets)) {
                    bullets.push(...newBullets);
                } else {
                    bullets.push(newBullets);
                }
                soundManager.playShoot(); // 播放射击音效
                
                // 发送射击事件
                network.sendShoot({
                    x: localPlayer.x,
                    y: localPlayer.y,
                    direction: localPlayer.direction
                });
            }
        }

        localPlayer.update();

        // 发送玩家状态到服务器（节流）
        if (Date.now() % 50 < 16) {
            network.sendGameUpdate({
                x: localPlayer.x,
                y: localPlayer.y,
                direction: localPlayer.direction,
                active: localPlayer.active,
                hp: localPlayer.hp
            });
        }
    }

    // 道具系统更新
    powerUpManager.update(Date.now());
    
    // 检查玩家拾取道具
    if (localPlayer && localPlayer.active) {
        const pickedUp = powerUpManager.checkCollision(localPlayer);
        if (pickedUp) {
            soundManager.playPowerUp(pickedUp.type);
            showPowerUpNotification(pickedUp.config[pickedUp.type].name);
        }
    }

    // 子弹更新
    for (let i = bullets.length - 1; i >= 0; i--) {
        let b = bullets[i];
        b.update();
        
        if (!b.active) {
            bullets.splice(i, 1);
            continue;
        }

        let bRect = b.getRect();

        // 子弹击中墙壁
        for (let wIndex = pvpMap.walls.length - 1; wIndex >= 0; wIndex--) {
            let wall = pvpMap.walls[wIndex];
            if (Utils.rectIntersect(bRect, wall)) {
                b.active = false;
                particleSystem.createExplosion(b.x, b.y, '#fff', 5);
                soundManager.playHit(); // 播放击中音效
                
                if (wall.type === 'brick') {
                    pvpMap.walls.splice(wIndex, 1);
                }
                break;
            }
        }
        if (!b.active) {
            bullets.splice(i, 1);
            continue;
        }

        // 子弹击中玩家
        if (b.owner === 'player' && localPlayer.id !== b.ownerId) {
            // 本地玩家的子弹击中远程玩家
            for (let [id, enemy] of remotePlayers) {
                if (enemy.active && Utils.rectIntersect(bRect, enemy.getRect())) {
                    const destroyed = enemy.takeDamage(50);
                    if (destroyed) {
                        particleSystem.createExplosion(enemy.x + 20, enemy.y + 20, '#f00', 30);
                        soundManager.playExplosion();
                        network.sendPlayerKilled(localPlayer.id, enemy.id);
                    } else {
                        soundManager.playHit();
                    }
                    b.active = false;
                    bullets.splice(i, 1);
                    break;
                }
            }
        } else if (b.owner === 'enemy' || (b.owner === 'player' && b.ownerId !== localPlayer.id)) {
            // 敌人子弹击中本地玩家
            if (localPlayer && localPlayer.active && Utils.rectIntersect(bRect, localPlayer.getRect())) {
                b.active = false;
                bullets.splice(i, 1);
                
                const destroyed = localPlayer.takeDamage(25);
                if (destroyed) {
                    particleSystem.createExplosion(localPlayer.x + 20, localPlayer.y + 20, '#0ff', 40);
                    soundManager.playExplosion();
                    
                    // 3秒后重生
                    setTimeout(() => {
                        if (localPlayer) {
                            localPlayer.hp = localPlayer.maxHP;
                            localPlayer.active = true;
                            localPlayer.x = localPlayer.team === 'red' ? 50 : 750;
                            localPlayer.y = 300;
                        }
                    }, 3000);
                } else {
                    soundManager.playHit();
                    particleSystem.createExplosion(localPlayer.x + 20, localPlayer.y + 20, '#0ff', 15);
                }
            }
        }
    }

    particleSystem.update();
}

function updateRemotePlayer(data) {
    if (!remotePlayers.has(data.playerId)) {
        remotePlayers.set(data.playerId, new Tank(data.x, data.y, 'enemy'));
    }
    
    const enemy = remotePlayers.get(data.playerId);
    enemy.x = data.x;
    enemy.y = data.y;
    enemy.direction = data.direction;
    enemy.active = data.active;
}

function syncFullGameState(gameState) {
    if (gameState.tanks) {
        Object.values(gameState.tanks).forEach(tankData => {
            if (tankData.id !== network.playerId) {
                // 更新远程玩家
                updateRemotePlayer({
                    playerId: tankData.id,
                    ...tankData
                });
            } else if (localPlayer) {
                // 可选：同步本地玩家位置（如果是重连）
                localPlayer.x = tankData.x;
                localPlayer.y = tankData.y;
                localPlayer.direction = tankData.direction;
                localPlayer.active = tankData.active;
                localPlayer.hp = tankData.hp;
            }
        });
    }
}

function handleRemoteShoot(data) {
    const enemy = remotePlayers.get(data.playerId);
    if (enemy && enemy.active) {
        // 强制同步位置和方向，确保子弹发射位置准确
        enemy.x = data.x;
        enemy.y = data.y;
        enemy.direction = data.direction;
        
        let newBullets = enemy.shoot();
        if (newBullets) {
            if (Array.isArray(newBullets)) {
                bullets.push(...newBullets);
            } else {
                bullets.push(newBullets);
            }
            // 为远程玩家子弹标记所有者ID，防止误伤自己
            if (Array.isArray(newBullets)) {
                newBullets.forEach(b => b.ownerId = data.playerId);
            } else {
                newBullets.ownerId = data.playerId;
            }
            soundManager.playShoot();
        }
    }
}

function showKillFeed(text) {
    const msg = document.createElement('div');
    msg.className = 'kill-message';
    msg.textContent = text;
    killFeed.appendChild(msg);

    setTimeout(() => {
        msg.style.opacity = '0';
        setTimeout(() => msg.remove(), 300);
    }, 3000);
}

function showKillMessage(data) {
    showKillFeed(`${data.killerName} 击杀了 ${data.victimName}`);

    // 更新分数
    if (data.scores && data.scores.players) {
        const myData = data.scores.players.find(p => p.id === network.playerId);
        if (myData) {
            document.getElementById('your-score').textContent = myData.kills;
            document.getElementById('your-deaths').textContent = myData.deaths;
        }

        const enemyData = data.scores.players.find(p => p.id !== network.playerId);
        if (enemyData) {
            document.getElementById('enemy-score').textContent = enemyData.kills;
            document.getElementById('enemy-deaths').textContent = enemyData.deaths;
        }
    }
}

function draw() {
    drawBackground();

    if (currentState === ONLINE_STATE.PLAYING) {
        pvpMap.draw(ctx);
        
        if (localPlayer && localPlayer.active) {
            localPlayer.draw(ctx);
        }

        for (let enemy of remotePlayers.values()) {
            if (enemy.active) {
                enemy.draw(ctx);
            }
        }

        for (let bullet of bullets) {
            bullet.draw(ctx);
        }
        
        // 绘制道具
        powerUpManager.draw(ctx);

        particleSystem.draw(ctx);
    }
}

function drawBackground() {
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    for(let i=0; i<=canvas.width; i+=40) {
        ctx.beginPath(); ctx.moveTo(i,0); ctx.lineTo(i,canvas.height); ctx.stroke();
    }
    for(let i=0; i<=canvas.height; i+=40) {
        ctx.beginPath(); ctx.moveTo(0,i); ctx.lineTo(canvas.width,i); ctx.stroke();
    }
}

function gameLoop() {
    if (currentState === ONLINE_STATE.PLAYING) {
        update();
        draw();
        requestAnimationFrame(gameLoop);
    }
}

function showScreen(screen) {
    hideAllScreens();
    screen.classList.add('active');
}

function hideAllScreens() {
    [onlineMenu, createRoomMenu, roomListMenu, roomWaiting].forEach(s => {
        s.classList.remove('active');
    });
}

// showMainMenu 和 showOnlineMenu 函数已移除，因为不再需要主菜单切换

// 显示道具拾取通知
function showPowerUpNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 30%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: linear-gradient(135deg, rgba(0, 255, 255, 0.9), rgba(0, 200, 255, 0.9));
        color: #000;
        padding: 15px 30px;
        border-radius: 8px;
        font-size: 20px;
        font-weight: bold;
        z-index: 2000;
        box-shadow: 0 0 20px rgba(0, 255, 255, 0.8);
        animation: slideDown 0.3s ease-out;
    `;
    notification.textContent = `获得：${message}！`;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'fadeOut 0.3s ease-in';
        setTimeout(() => notification.remove(), 300);
    }, 1500);
}

// 页面加载完成后初始化
window.addEventListener('load', init);
