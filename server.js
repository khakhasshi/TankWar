const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// 静态文件服务
app.use(express.static(path.join(__dirname)));

// 房间管理
const rooms = new Map();
const players = new Map();

class Room {
    constructor(id, name, hostId, maxPlayers = 2, mapType = 'classic') {
        this.id = id;
        this.name = name;
        this.hostId = hostId;
        this.maxPlayers = maxPlayers;
        this.mapType = mapType;
        this.players = new Map();
        this.gameState = {
            started: false,
            tanks: {},
            bullets: [],
            walls: [],
            powerups: [],
            scores: {}
        };
    }

    addPlayer(playerId, playerName, userId) {
        if (this.players.size >= this.maxPlayers) return false;
        
        this.players.set(playerId, {
            id: playerId,
            userId: userId,
            name: playerName,
            ready: false,
            team: this.players.size === 0 ? 'red' : 'blue',
            score: 0,
            kills: 0,
            deaths: 0,
            connected: true
        });
        
        return true;
    }

    reconnectPlayer(oldSocketId, newSocketId) {
        const playerData = this.players.get(oldSocketId);
        if (playerData) {
            this.players.delete(oldSocketId);
            playerData.id = newSocketId;
            playerData.connected = true;
            this.players.set(newSocketId, playerData);
            
            // 更新游戏状态中的键
            if (this.gameState.tanks[oldSocketId]) {
                this.gameState.tanks[newSocketId] = this.gameState.tanks[oldSocketId];
                this.gameState.tanks[newSocketId].id = newSocketId; // 更新坦克ID
                delete this.gameState.tanks[oldSocketId];
            }
            if (this.gameState.scores[oldSocketId]) {
                this.gameState.scores[newSocketId] = this.gameState.scores[oldSocketId];
                delete this.gameState.scores[oldSocketId];
            }
            
            if (this.hostId === oldSocketId) {
                this.hostId = newSocketId;
            }
            
            return true;
        }
        return false;
    }

    removePlayer(playerId) {
        this.players.delete(playerId);
        delete this.gameState.tanks[playerId];
        delete this.gameState.scores[playerId];
    }

    canStart() {
        if (this.players.size < 2) return false;
        for (let player of this.players.values()) {
            if (!player.ready) return false;
        }
        return true;
    }

    toJSON() {
        return {
            id: this.id,
            name: this.name,
            hostId: this.hostId,
            maxPlayers: this.maxPlayers,
            currentPlayers: this.players.size,
            mapType: this.mapType,
            players: Array.from(this.players.values()),
            started: this.gameState.started
        };
    }
}

// Socket.IO 连接处理
io.on('connection', (socket) => {
    const userId = socket.handshake.auth.userId;
    console.log(`玩家连接: ${socket.id}, UserID: ${userId}`);
    
    players.set(socket.id, {
        id: socket.id,
        userId: userId,
        name: '',
        roomId: null
    });

    // 设置玩家名称
    socket.on('setPlayerName', (name) => {
        const player = players.get(socket.id);
        if (player) {
            player.name = name;
            console.log(`玩家 ${socket.id} (${userId}) 设置名称: ${name}`);
        }
    });

    // 获取房间列表
    socket.on('getRoomList', () => {
        const roomList = Array.from(rooms.values())
            .filter(room => !room.gameState.started)
            .map(room => room.toJSON());
        socket.emit('roomList', roomList);
    });

    // 创建房间
    socket.on('createRoom', (data) => {
        const roomId = `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const room = new Room(roomId, data.roomName, socket.id, data.maxPlayers || 2, data.mapType || 'classic');
        
        const player = players.get(socket.id);
        room.addPlayer(socket.id, player.name || 'Player', player.userId);
        player.roomId = roomId;
        
        rooms.set(roomId, room);
        socket.join(roomId);
        
        socket.emit('roomCreated', room.toJSON());
        io.emit('roomListUpdate', Array.from(rooms.values()).map(r => r.toJSON()));
        
        console.log(`房间创建: ${roomId} by ${socket.id}, 地图: ${room.mapType}`);
    });

    // 加入房间
    socket.on('joinRoom', (roomId) => {
        const room = rooms.get(roomId);
        const player = players.get(socket.id);
        
        if (!room) {
            socket.emit('joinRoomError', '房间不存在');
            return;
        }
        
        if (room.gameState.started) {
            // 检查是否是重连玩家
            let isReconnecting = false;
            for (let [pid, p] of room.players) {
                if (p.userId === player.userId && !p.connected) {
                    isReconnecting = true;
                    break;
                }
            }
            
            if (!isReconnecting) {
                socket.emit('joinRoomError', '游戏已开始');
                return;
            }
        }
        
        if (room.addPlayer(socket.id, player.name || 'Player', player.userId)) {
            player.roomId = roomId;
            socket.join(roomId);
            socket.emit('roomJoined', room.toJSON());
            io.to(roomId).emit('playerJoined', room.toJSON());
            io.emit('roomListUpdate', Array.from(rooms.values()).map(r => r.toJSON()));
            console.log(`玩家 ${socket.id} 加入房间 ${roomId}`);
        } else {
            socket.emit('joinRoomError', '房间已满');
        }
    });

    // 离开房间
    socket.on('leaveRoom', () => {
        const player = players.get(socket.id);
        if (!player || !player.roomId) return;
        
        const room = rooms.get(player.roomId);
        if (!room) return;
        
        room.removePlayer(socket.id);
        socket.leave(player.roomId);
        
        if (room.players.size === 0) {
            rooms.delete(player.roomId);
            console.log(`房间 ${player.roomId} 已删除（无玩家）`);
        } else {
            // 如果房主离开，转移房主
            if (room.hostId === socket.id) {
                room.hostId = Array.from(room.players.keys())[0];
            }
            io.to(player.roomId).emit('playerLeft', room.toJSON());
        }
        
        player.roomId = null;
        io.emit('roomListUpdate', Array.from(rooms.values()).map(r => r.toJSON()));
    });

    // 准备/取消准备
    socket.on('toggleReady', () => {
        const player = players.get(socket.id);
        if (!player || !player.roomId) return;
        
        const room = rooms.get(player.roomId);
        if (!room) return;
        
        const roomPlayer = room.players.get(socket.id);
        if (roomPlayer) {
            roomPlayer.ready = !roomPlayer.ready;
            io.to(player.roomId).emit('playerReadyUpdate', room.toJSON());
            
            // 检查是否可以开始游戏
            if (room.canStart()) {
                setTimeout(() => {
                    room.gameState.started = true;
                    
                    // 初始化坦克状态
                    room.players.forEach(p => {
                        const spawnX = p.team === 'red' ? 50 : 750;
                        const spawnY = 300;
                        room.gameState.tanks[p.id] = {
                            id: p.id,
                            x: spawnX,
                            y: spawnY,
                            direction: p.team === 'red' ? 1 : 3, // 红队向右，蓝队向左
                            active: true,
                            hp: 100,
                            team: p.team,
                            name: p.name
                        };
                    });

                    io.to(player.roomId).emit('gameStart', room.toJSON());
                }, 1000);
            }
        }
    });

    // 游戏状态同步
    socket.on('gameUpdate', (data) => {
        const player = players.get(socket.id);
        if (!player || !player.roomId) return;
        
        const room = rooms.get(player.roomId);
        if (!room || !room.gameState.started) return;
        
        // 更新服务器端游戏状态
        if (room.gameState.tanks[socket.id]) {
            Object.assign(room.gameState.tanks[socket.id], data);
        }

        // 广播给房间内其他玩家
        socket.to(player.roomId).emit('gameState', {
            playerId: socket.id,
            ...data
        });
    });

    // 玩家射击
    socket.on('playerShoot', (data) => {
        const player = players.get(socket.id);
        if (!player || !player.roomId) return;
        
        socket.to(player.roomId).emit('playerShoot', {
            playerId: socket.id,
            ...data
        });
    });

    // 玩家击杀事件
    socket.on('playerKilled', (data) => {
        const player = players.get(socket.id);
        if (!player || !player.roomId) return;
        
        const room = rooms.get(player.roomId);
        if (!room) return;
        
        const killer = room.players.get(data.killerId);
        const victim = room.players.get(data.victimId);
        
        if (killer) killer.kills++;
        if (victim) victim.deaths++;
        
        io.to(player.roomId).emit('killEvent', {
            killerName: killer?.name,
            victimName: victim?.name,
            scores: room.toJSON()
        });
    });

    // 断开连接
    socket.on('disconnect', () => {
        console.log(`玩家断开: ${socket.id}`);
        
        const player = players.get(socket.id);
        if (player && player.roomId) {
            const room = rooms.get(player.roomId);
            if (room) {
                // 标记玩家为断开连接，但不立即移除
                const roomPlayer = room.players.get(socket.id);
                if (roomPlayer) {
                    roomPlayer.connected = false;
                    
                    // 通知房间内其他人
                    io.to(player.roomId).emit('playerDisconnected', {
                        id: socket.id,
                        name: roomPlayer.name
                    });
                    
                    // 设置超时移除 (30秒)
                    setTimeout(() => {
                        // 检查是否仍然断开（可能已经重连并换了ID，或者这个ID确实已经废弃）
                        // 注意：如果重连成功，旧ID的条目已经被删除了，所以这里再次获取会是undefined
                        if (room.players.has(socket.id)) {
                            const p = room.players.get(socket.id);
                            if (!p.connected) {
                                console.log(`玩家超时移除: ${socket.id}`);
                                room.removePlayer(socket.id);
                                
                                if (room.players.size === 0) {
                                    rooms.delete(player.roomId);
                                } else {
                                    if (room.hostId === socket.id) {
                                        room.hostId = Array.from(room.players.keys())[0];
                                    }
                                    io.to(player.roomId).emit('playerLeft', room.toJSON());
                                }
                                io.emit('roomListUpdate', Array.from(rooms.values()).map(r => r.toJSON()));
                            }
                        }
                    }, 30000);
                }
            }
        }
        
        players.delete(socket.id);
    });
    
    // 重新加入房间（断线重连）
    socket.on('rejoinRoom', (data) => {
        const roomId = data.roomId;
        const room = rooms.get(roomId);
        const player = players.get(socket.id);
        
        if (!room || !player) return;
        
        // 查找是否有匹配的断线玩家
        let oldSocketId = null;
        for (let [pid, p] of room.players) {
            if (p.userId === player.userId) {
                oldSocketId = pid;
                break;
            }
        }
        
        if (oldSocketId) {
            console.log(`玩家重连: ${player.userId}, OldSocket: ${oldSocketId}, NewSocket: ${socket.id}`);
            
            // 执行重连逻辑
            if (room.reconnectPlayer(oldSocketId, socket.id)) {
                player.roomId = roomId;
                player.name = room.players.get(socket.id).name; // 恢复名字
                
                socket.join(roomId);
                
                // 发送当前房间状态
                socket.emit('roomJoined', room.toJSON());
                
                // 如果游戏已经开始，发送游戏状态
                if (room.gameState.started) {
                    socket.emit('gameStart', room.toJSON());
                    // 发送当前的实体状态
                    socket.emit('gameStateUpdate', room.gameState);
                }
                
                // 通知其他人
                io.to(roomId).emit('playerReconnected', {
                    id: socket.id,
                    name: player.name
                });
                
                io.emit('roomListUpdate', Array.from(rooms.values()).map(r => r.toJSON()));
            }
        } else {
            // 无法恢复，通知客户端
            socket.emit('rejoinError', '无法恢复会话');
        }
    });
});

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

server.listen(PORT, HOST, () => {
    console.log(`🚀 坦克大战服务器运行在 ${HOST}:${PORT}`);
    console.log(`📍 本地访问: http://localhost:${PORT}`);
    console.log(`📍 局域网访问: http://<your-ip>:${PORT}`);
});
