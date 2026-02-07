class NetworkManager {
    constructor() {
        this.socket = null;
        this.connected = false;
        this.playerId = null;
        this.roomId = null;
        this.playerName = '';
        this.otherPlayers = new Map();
    }

    connect(serverUrl) {
        // 获取或生成持久化用户ID
        let userId = localStorage.getItem('tankwar_userid');
        if (!userId) {
            userId = Utils.generateUUID();
            localStorage.setItem('tankwar_userid', userId);
        }

        return new Promise((resolve, reject) => {
            this.socket = io(serverUrl, {
                transports: ['websocket'],
                reconnection: true,
                reconnectionDelay: 1000,
                reconnectionAttempts: 10,
                auth: {
                    userId: userId
                }
            });

            this.socket.on('connect', () => {
                console.log('✅ 已连接到服务器');
                this.connected = true;
                this.playerId = this.socket.id;
                
                // 如果是重连，尝试恢复状态
                if (this.roomId) {
                    console.log('🔄 尝试恢复房间连接:', this.roomId);
                    this.socket.emit('rejoinRoom', { roomId: this.roomId });
                }
                
                if (window.onNetworkConnect) window.onNetworkConnect();
                resolve();
            });

            this.socket.on('disconnect', () => {
                console.log('❌ 与服务器断开连接');
                this.connected = false;
                if (window.onNetworkDisconnect) window.onNetworkDisconnect();
            });

            this.socket.on('connect_error', (error) => {
                console.error('连接错误:', error);
                reject(error);
            });

            this.setupEventListeners();
        });
    }

    setupEventListeners() {
        // 房间列表更新
        this.socket.on('roomList', (rooms) => {
            if (window.onRoomListUpdate) {
                window.onRoomListUpdate(rooms);
            }
        });

        this.socket.on('roomListUpdate', (rooms) => {
            if (window.onRoomListUpdate) {
                window.onRoomListUpdate(rooms);
            }
        });

        // 房间创建成功
        this.socket.on('roomCreated', (room) => {
            this.roomId = room.id;
            if (window.onRoomCreated) {
                window.onRoomCreated(room);
            }
        });

        // 加入房间成功
        this.socket.on('roomJoined', (room) => {
            this.roomId = room.id;
            if (window.onRoomJoined) {
                window.onRoomJoined(room);
            }
        });

        // 加入房间失败
        this.socket.on('joinRoomError', (error) => {
            if (window.onJoinRoomError) {
                window.onJoinRoomError(error);
            }
        });

        // 玩家加入
        this.socket.on('playerJoined', (room) => {
            if (window.onPlayerJoined) {
                window.onPlayerJoined(room);
            }
        });

        // 玩家离开
        this.socket.on('playerLeft', (room) => {
            if (window.onPlayerLeft) {
                window.onPlayerLeft(room);
            }
        });

        // 玩家准备状态更新
        this.socket.on('playerReadyUpdate', (room) => {
            if (window.onPlayerReadyUpdate) {
                window.onPlayerReadyUpdate(room);
            }
        });

        // 游戏开始
        this.socket.on('gameStart', (room) => {
            if (window.onGameStart) {
                window.onGameStart(room);
            }
        });

        // 游戏状态同步
        this.socket.on('gameState', (data) => {
            if (window.onGameStateUpdate) {
                window.onGameStateUpdate(data);
            }
        });

        // 全量游戏状态同步
        this.socket.on('gameStateUpdate', (data) => {
            if (window.onFullGameStateUpdate) {
                window.onFullGameStateUpdate(data);
            }
        });

        // 玩家射击
        this.socket.on('playerShoot', (data) => {
            if (window.onPlayerShoot) {
                window.onPlayerShoot(data);
            }
        });

        // 击杀事件
        this.socket.on('killEvent', (data) => {
            if (window.onKillEvent) {
                window.onKillEvent(data);
            }
        });

        // 游戏结束
        this.socket.on('gameOver', (data) => {
            if (window.onGameOver) {
                window.onGameOver(data);
            }
        });

        // 玩家断线
        this.socket.on('playerDisconnected', (data) => {
            if (window.onPlayerDisconnected) {
                window.onPlayerDisconnected(data);
            }
        });

        // 玩家重连
        this.socket.on('playerReconnected', (data) => {
            if (window.onPlayerReconnected) {
                window.onPlayerReconnected(data);
            }
        });

        // 重连失败
        this.socket.on('rejoinError', (error) => {
            if (window.onRejoinError) {
                window.onRejoinError(error);
            }
        });
    }

    setPlayerName(name) {
        this.playerName = name;
        if (this.socket) {
            this.socket.emit('setPlayerName', name);
        }
    }

    getRoomList() {
        if (this.socket) {
            this.socket.emit('getRoomList');
        }
    }

    createRoom(roomName, maxPlayers = 2, mapType = 'classic') {
        if (this.socket) {
            this.socket.emit('createRoom', { roomName, maxPlayers, mapType });
        }
    }

    joinRoom(roomId) {
        if (this.socket) {
            this.socket.emit('joinRoom', roomId);
        }
    }

    leaveRoom() {
        if (this.socket) {
            this.socket.emit('leaveRoom');
            this.roomId = null;
        }
    }

    toggleReady() {
        if (this.socket && this.roomId) {
            this.socket.emit('toggleReady');
        }
    }

    sendGameUpdate(data) {
        if (this.socket && this.roomId) {
            this.socket.emit('gameUpdate', data);
        }
    }

    sendShoot(data) {
        if (this.socket && this.roomId) {
            this.socket.emit('playerShoot', data);
        }
    }

    sendPlayerKilled(killerId, victimId) {
        if (this.socket && this.roomId) {
            this.socket.emit('playerKilled', { killerId, victimId });
        }
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.connected = false;
        }
    }
}
