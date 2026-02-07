class PVPMap {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.walls = [];
        this.currentMap = 'classic';
        
        // 地图配置
        this.maps = {
            classic: { name: '经典十字', description: '对称十字掩体，适合中距离交战' },
            maze: { name: '迷宫', description: '复杂地形，考验走位和策略' },
            open: { name: '开阔战场', description: '少量掩体，适合快速决战' },
            fortress: { name: '双堡垒', description: '两座堡垒对峙，攻防兼备' },
            corridors: { name: '走廊', description: '狭窄通道，近战肉搏' }
        };
    }

    // 生成指定类型的PVP地图
    generatePVPMap(mapType = 'classic') {
        this.walls = [];
        this.currentMap = mapType;
        
        const centerX = this.width / 2;
        const centerY = this.height / 2;
        
        switch(mapType) {
            case 'classic':
                this.generateClassicMap(centerX, centerY);
                break;
            case 'maze':
                this.generateMazeMap();
                break;
            case 'open':
                this.generateOpenMap(centerX, centerY);
                break;
            case 'fortress':
                this.generateFortressMap();
                break;
            case 'corridors':
                this.generateCorridorsMap();
                break;
            default:
                this.generateClassicMap(centerX, centerY);
        }
        
        // 所有地图都加边界
        this.addBorderWalls();
        
        return this.walls;
    }
    
    // 经典十字地图
    generateClassicMap(cx, cy) {
        // 中央掩体区域
        this.addCenterObstacles(cx, cy);
        
        // 对称的侧边掩体
        this.addSymmetricalObstacles();
    }
    
    // 迷宫地图
    generateMazeMap() {
        const blockSize = 40;
        const spacing = 80;
        
        // 创建迷宫般的墙壁
        for (let x = 100; x < this.width - 100; x += spacing) {
            for (let y = 100; y < this.height - 100; y += spacing) {
                // 随机放置墙壁，但保持对称
                if (x < this.width / 2 && Math.random() < 0.6) {
                    // 左侧墙
                    this.walls.push({
                        x: x, y: y, 
                        width: blockSize, 
                        height: blockSize,
                        type: Math.random() < 0.7 ? 'brick' : 'steel'
                    });
                    
                    // 右侧镜像墙
                    this.walls.push({
                        x: this.width - x - blockSize,
                        y: y,
                        width: blockSize,
                        height: blockSize,
                        type: this.walls[this.walls.length - 1].type
                    });
                }
            }
        }
        
        // 确保中央有通道
        this.walls = this.walls.filter(wall => {
            const cx = this.width / 2;
            const cy = this.height / 2;
            return Math.abs(wall.x - cx) > 60 || Math.abs(wall.y - cy) > 60;
        });
    }
    
    // 开阔战场
    generateOpenMap(cx, cy) {
        // 只有少量掩体
        const obstacles = [
            // 中央单个掩体
            {x: cx - 30, y: cy - 30, width: 60, height: 60, type: 'steel'},
            
            // 四角掩体
            {x: 150, y: 150, width: 50, height: 50, type: 'brick'},
            {x: 150, y: 400, width: 50, height: 50, type: 'brick'},
        ];
        
        obstacles.forEach(obs => {
            this.walls.push({...obs});
            
            // 镜像
            if (obs.x !== cx - 30) {
                this.walls.push({
                    x: this.width - obs.x - obs.width,
                    y: obs.y,
                    width: obs.width,
                    height: obs.height,
                    type: obs.type
                });
            }
        });
    }
    
    // 双堡垒地图
    generateFortressMap() {
        // 左侧堡垒
        const leftFort = [
            {x: 80, y: 200, width: 100, height: 20, type: 'steel'}, // 顶
            {x: 80, y: 380, width: 100, height: 20, type: 'steel'}, // 底
            {x: 80, y: 220, width: 20, height: 160, type: 'steel'}, // 左
            {x: 160, y: 220, width: 20, height: 80, type: 'brick'},  // 右上
            {x: 160, y: 320, width: 20, height: 80, type: 'brick'},  // 右下
        ];
        
        leftFort.forEach(wall => {
            // 左堡垒
            this.walls.push({...wall});
            
            // 右堡垒（镜像）
            this.walls.push({
                x: this.width - wall.x - wall.width,
                y: wall.y,
                width: wall.width,
                height: wall.height,
                type: wall.type
            });
        });
        
        // 中央缓冲区掩体
        this.walls.push({
            x: this.width / 2 - 20, 
            y: 250, 
            width: 40, 
            height: 100, 
            type: 'steel'
        });
    }
    
    // 走廊地图
    generateCorridorsMap() {
        const corridorWidth = 80;
        const wallThickness = 40;
        
        // 横向走廊
        [150, 300, 450].forEach(y => {
            // 上墙
            this.walls.push({
                x: 100, 
                y: y - corridorWidth / 2 - wallThickness,
                width: this.width - 200,
                height: wallThickness,
                type: 'brick'
            });
            
            // 下墙
            this.walls.push({
                x: 100,
                y: y + corridorWidth / 2,
                width: this.width - 200,
                height: wallThickness,
                type: 'brick'
            });
        });
        
        // 纵向通道（制造交叉点）
        [250, 400, 550].forEach(x => {
            this.walls.push({
                x: x - wallThickness / 2,
                y: 100,
                width: wallThickness,
                height: 150,
                type: 'brick'
            });
            
            this.walls.push({
                x: x - wallThickness / 2,
                y: 350,
                width: wallThickness,
                height: 150,
                type: 'brick'
            });
        });
    }

    addCenterObstacles(cx, cy) {
        // 中央十字掩体
        this.walls.push({
            x: cx - 100, y: cy - 20, width: 200, height: 40, type: 'steel'
        });
        this.walls.push({
            x: cx - 20, y: cy - 100, width: 40, height: 200, type: 'steel'
        });
        
        // 四角小掩体
        const offset = 80;
        const size = 40;
        [
            {x: cx - offset - size, y: cy - offset - size},
            {x: cx + offset, y: cy - offset - size},
            {x: cx - offset - size, y: cy + offset},
            {x: cx + offset, y: cy + offset}
        ].forEach(pos => {
            this.walls.push({
                x: pos.x, y: pos.y, width: size, height: size, type: 'brick'
            });
        });
    }

    addSymmetricalObstacles() {
        // 左右对称的掩体群
        const obstacles = [
            // 左侧
            {x: 100, y: 150, width: 80, height: 40, type: 'brick'},
            {x: 100, y: 250, width: 40, height: 100, type: 'brick'},
            {x: 150, y: 400, width: 60, height: 60, type: 'steel'},
            
            // 上下对称
            {x: 250, y: 80, width: 60, height: 40, type: 'brick'},
            {x: 250, y: 480, width: 60, height: 40, type: 'brick'},
        ];
        
        obstacles.forEach(obs => {
            // 添加原始位置
            this.walls.push({...obs});
            
            // 添加镜像位置（水平镜像）
            this.walls.push({
                x: this.width - obs.x - obs.width,
                y: obs.y,
                width: obs.width,
                height: obs.height,
                type: obs.type
            });
        });
    }

    addBorderWalls() {
        const thickness = 20;
        
        // 上下边界
        this.walls.push({x: 0, y: 0, width: this.width, height: thickness, type: 'steel'});
        this.walls.push({x: 0, y: this.height - thickness, width: this.width, height: thickness, type: 'steel'});
        
        // 左右边界
        this.walls.push({x: 0, y: 0, width: thickness, height: this.height, type: 'steel'});
        this.walls.push({x: this.width - thickness, y: 0, width: thickness, height: this.height, type: 'steel'});
    }

    draw(ctx) {
        for (let wall of this.walls) {
            if (wall.type === 'brick') {
                ctx.fillStyle = '#b22222';
                ctx.strokeStyle = '#800000';
            } else {
                ctx.fillStyle = '#ccc';
                ctx.strokeStyle = '#fff';
            }
            
            ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
            ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
            
            if (wall.type === 'brick') {
                ctx.beginPath();
                ctx.moveTo(wall.x, wall.y + wall.height/2);
                ctx.lineTo(wall.x + wall.width, wall.y + wall.height/2);
                ctx.moveTo(wall.x + wall.width/2, wall.y);
                ctx.lineTo(wall.x + wall.width/2, wall.y + wall.height);
                ctx.stroke();
            }
        }
    }
}
