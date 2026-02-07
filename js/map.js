class GameMap {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.walls = [];
        this.base = { x: 380, y: 560, width: 40, height: 40, active: true };
    }

    // 生成简单的关卡地图
    generateLevel(level) {
        this.walls = [];
        
        // 保护基地的围墙
        this.walls.push({x: 360, y: 560, width: 20, height: 40, type: 'brick'});
        this.walls.push({x: 360, y: 540, width: 80, height: 20, type: 'brick'});
        this.walls.push({x: 420, y: 560, width: 20, height: 40, type: 'brick'});

        // 根据关卡生成随机障碍物
        // 简单的网格生成法
        const cols = 10;
        const rows = 8;
        const cellW = 80;
        const cellH = 60;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                // 避开出生点和基地附近
                if (r < 2) continue; // 顶部留给敌人出生
                if (r > 6 && c > 3 && c < 6) continue; // 底部留给玩家和基地

                if (Math.random() < 0.3 + (level * 0.05)) {
                    let type = Math.random() < 0.2 ? 'steel' : 'brick';
                    this.walls.push({
                        x: c * cellW + 10,
                        y: r * cellH + 10,
                        width: 60,
                        height: 40,
                        type: type
                    });
                }
            }
        }
    }

    draw(ctx) {
        // 绘制墙壁
        for (let wall of this.walls) {
            if (wall.type === 'brick') {
                ctx.fillStyle = '#a52a2a';
                ctx.strokeStyle = '#8b0000';
            } else {
                ctx.fillStyle = '#c0c0c0';
                ctx.strokeStyle = '#fff';
            }
            
            ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
            
            // 简单的纹理效果
            ctx.beginPath();
            ctx.rect(wall.x, wall.y, wall.width, wall.height);
            ctx.stroke();
            
            // 砖块纹理
            if (wall.type === 'brick') {
                ctx.beginPath();
                ctx.moveTo(wall.x, wall.y + wall.height/2);
                ctx.lineTo(wall.x + wall.width, wall.y + wall.height/2);
                ctx.moveTo(wall.x + wall.width/2, wall.y);
                ctx.lineTo(wall.x + wall.width/2, wall.y + wall.height);
                ctx.stroke();
            }
        }

        // 绘制基地
        if (this.base.active) {
            ctx.fillStyle = '#00f';
            ctx.save();
            ctx.translate(this.base.x + 20, this.base.y + 20);
            // 绘制老鹰图标（简化为五角星或特殊符号）
            ctx.fillStyle = '#ff00ff';
            ctx.font = '30px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('★', 0, 0);
            ctx.restore();
            
            // 基地外框
            ctx.strokeStyle = '#0ff';
            ctx.lineWidth = 2;
            ctx.strokeRect(this.base.x, this.base.y, this.base.width, this.base.height);
        }
    }
}
