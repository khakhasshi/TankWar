class Bullet {
    constructor(x, y, direction, owner, angle = null, particleSystem = null, damage = 25, speed = 8, type = 'classic') {
        this.x = x;
        this.y = y;
        this.direction = direction; // 0: up, 1: right, 2: down, 3: left
        this.owner = owner; // 'player' or 'enemy'
        this.speed = speed;
        this.damage = damage;
        this.width = 6;
        this.height = 6;
        this.active = true;
        this.particleSystem = particleSystem;
        this.type = type;
        this.bounces = (type === 'ricochet') ? 1 : 0;
        this.hitTargets = new Set(); // 记录已击中的目标，用于穿透效果
        
        if (angle !== null) {
            this.vx = Math.cos(angle) * this.speed;
            this.vy = Math.sin(angle) * this.speed;
            this.useVector = true;
        } else {
            this.useVector = false;
            // 为非向量移动初始化 vx, vy 以便反弹计算
            switch(this.direction) {
                case 0: this.vx = 0; this.vy = -this.speed; break;
                case 1: this.vx = this.speed; this.vy = 0; break;
                case 2: this.vx = 0; this.vy = this.speed; break;
                case 3: this.vx = -this.speed; this.vy = 0; break;
            }
        }
    }

    update(enemies = [], player = null) {
        // 生成拖尾效果
        if (this.particleSystem) {
            let color = this.owner === 'player' ? '#ff0' : '#f00';
            if (this.type === 'laser') color = '#f0f';
            if (this.type === 'ricochet') color = '#fa0';
            if (this.type === 'flame') color = '#ff4500';
            if (this.type === 'missile') color = '#9932cc';
            if (this.type === 'tesla') color = '#4169e1';
            if (this.type === 'cluster') color = '#c71585';
            
            // 激光产生更密集的拖尾
            if (this.type === 'laser' || this.type === 'missile' || this.type === 'tesla' || Math.random() < 0.5) {
                let size = 2;
                if (this.type === 'laser') size = 3;
                if (this.type === 'missile') size = 4;
                if (this.type === 'tesla') size = 2;
                
                this.particleSystem.createTrail(
                    this.x + this.width/2, 
                    this.y + this.height/2, 
                    color, 
                    size,
                    this.type === 'laser' ? 4.0 : 1.0 // 激光拖尾持续时间更长
                );
            }
        }
        
        // 导弹追踪逻辑
        if (this.type === 'missile' && this.active) {
            let target = null;
            let minDist = 400; // 追踪范围
            
            if (this.owner === 'player') {
                // 寻找最近的敌人
                for (let enemy of enemies) {
                    if (!enemy.active) continue;
                    let dx = enemy.x - this.x;
                    let dy = enemy.y - this.y;
                    let dist = Math.sqrt(dx*dx + dy*dy);
                    if (dist < minDist) {
                        minDist = dist;
                        target = enemy;
                    }
                }
            } else if (player && player.active) {
                // 敌人导弹追踪玩家
                let dx = player.x - this.x;
                let dy = player.y - this.y;
                let dist = Math.sqrt(dx*dx + dy*dy);
                if (dist < minDist) {
                    target = player;
                }
            }
            
            if (target) {
                // 计算目标角度
                let targetAngle = Math.atan2(target.y - this.y, target.x - this.x);
                
                // 当前速度角度
                let currentAngle = Math.atan2(this.vy, this.vx);
                if (!this.useVector) {
                    // 如果还没初始化向量，根据direction初始化
                    const angles = [-Math.PI/2, 0, Math.PI/2, Math.PI];
                    currentAngle = angles[this.direction];
                    this.useVector = true;
                    this.vx = Math.cos(currentAngle) * this.speed;
                    this.vy = Math.sin(currentAngle) * this.speed;
                }
                
                // 缓慢转向目标 (0.1弧度/帧)
                let angleDiff = targetAngle - currentAngle;
                // 规范化角度差到 -PI ~ PI
                while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
                while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
                
                let turnSpeed = 0.08;
                if (Math.abs(angleDiff) < turnSpeed) currentAngle = targetAngle;
                else if (angleDiff > 0) currentAngle += turnSpeed;
                else currentAngle -= turnSpeed;
                
                // 加速
                if (this.speed < 8) this.speed += 0.1;
                
                this.vx = Math.cos(currentAngle) * this.speed;
                this.vy = Math.sin(currentAngle) * this.speed;
            }
        }
        
        // 火焰逻辑：减速并变大
        if (this.type === 'flame') {
            this.width += 0.5;
            this.height += 0.5;
            // 稍微减速
            if (this.useVector) {
                this.vx *= 0.95;
                this.vy *= 0.95;
            } else {
                // 如果不是向量模式（应该不会，因为tank.js里flame用了angle），这里作为保险
                this.speed *= 0.95;
            }
            
            // 寿命控制（通过active或damage衰减）
            this.damage *= 0.95;
            if (this.damage < 1) this.active = false;
        }
        
        if (this.useVector || this.type === 'ricochet' || this.type === 'missile' || this.type === 'flame' || this.type === 'tesla' || this.type === 'cluster') {
            this.x += this.vx;
            this.y += this.vy;
        } else {
            switch(this.direction) {
                case 0: this.y -= this.speed; break;
                case 1: this.x += this.speed; break;
                case 2: this.y += this.speed; break;
                case 3: this.x -= this.speed; break;
            }
        }

        // 边界检查
        if (this.x < 0 || this.x > 800 || this.y < 0 || this.y > 600) {
            this.active = false;
        }
    }

    draw(ctx) {
        ctx.save();
        
        if (this.type === 'laser') {
            // 激光绘制：长条形
            ctx.fillStyle = '#0ff'; // 青色
            ctx.shadowColor = '#0ff';
            ctx.shadowBlur = 10;
            
            ctx.translate(this.x + this.width/2, this.y + this.height/2);
            // 计算旋转角度
            let angle = 0;
            if (this.useVector || this.vx !== undefined) {
                angle = Math.atan2(this.vy, this.vx);
            } else {
                const angles = [-Math.PI/2, 0, Math.PI/2, Math.PI];
                angle = angles[this.direction];
            }
            ctx.rotate(angle);
            
            // 绘制激光束
            ctx.fillRect(-10, -2, 20, 4);
            
        } else if (this.type === 'ricochet') {
            // 弹射子弹：菱形
            ctx.fillStyle = '#fa0'; // 橙色
            ctx.shadowColor = '#fa0';
            ctx.shadowBlur = 5;
            
            ctx.translate(this.x + this.width/2, this.y + this.height/2);
            ctx.rotate(Math.PI / 4); // 旋转45度变成菱形
            ctx.fillRect(-3, -3, 6, 6);
            
        } else if (this.type === 'flame') {
            // 火焰：圆形，半透明
            ctx.fillStyle = `rgba(255, 69, 0, ${Math.min(1, this.damage / 5)})`;
            ctx.shadowColor = '#ff4500';
            ctx.shadowBlur = 10;
            
            ctx.beginPath();
            ctx.arc(this.x + this.width/2, this.y + this.height/2, this.width/2, 0, Math.PI * 2);
            ctx.fill();
            
        } else if (this.type === 'missile') {
            // 导弹：火箭形状
            ctx.fillStyle = '#9932cc';
            ctx.shadowColor = '#9932cc';
            ctx.shadowBlur = 5;
            
            ctx.translate(this.x + this.width/2, this.y + this.height/2);
            let angle = Math.atan2(this.vy, this.vx);
            ctx.rotate(angle);
            
            // 弹头
            ctx.beginPath();
            ctx.moveTo(6, 0);
            ctx.lineTo(-4, -4);
            ctx.lineTo(-4, 4);
            ctx.fill();
            // 尾翼
            ctx.fillStyle = '#fff';
            ctx.fillRect(-6, -2, 4, 4);
            
        } else if (this.type === 'tesla') {
            // 电磁：闪电球
            ctx.fillStyle = '#4169e1';
            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 15;
            
            ctx.beginPath();
            ctx.arc(this.x + this.width/2, this.y + this.height/2, 4, 0, Math.PI * 2);
            ctx.fill();
            
            // 内部核心
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(this.x + this.width/2, this.y + this.height/2, 2, 0, Math.PI * 2);
            ctx.fill();
            
        } else if (this.type === 'cluster') {
            // 分裂：大圆弹
            ctx.fillStyle = '#c71585';
            ctx.shadowColor = '#ff1493';
            ctx.shadowBlur = 8;
            
            ctx.beginPath();
            ctx.arc(this.x + this.width/2, this.y + this.height/2, 5, 0, Math.PI * 2);
            ctx.fill();
            
        } else if (this.type === 'explosive') {
            // 高爆：橙色大圆弹，带红色核心
            ctx.fillStyle = '#ff8c00';
            ctx.shadowColor = '#ff4500';
            ctx.shadowBlur = 10;
            
            ctx.beginPath();
            ctx.arc(this.x + this.width/2, this.y + this.height/2, 5, 0, Math.PI * 2);
            ctx.fill();
            
            // 红色核心
            ctx.fillStyle = '#ff0000';
            ctx.beginPath();
            ctx.arc(this.x + this.width/2, this.y + this.height/2, 3, 0, Math.PI * 2);
            ctx.fill();
            
        } else if (this.type === 'void') {
            // 虚空：深紫色核心，黑色光晕
            ctx.fillStyle = '#000';
            ctx.shadowColor = '#8a2be2';
            ctx.shadowBlur = 15;
            
            ctx.beginPath();
            ctx.arc(this.x + this.width/2, this.y + this.height/2, 5, 0, Math.PI * 2);
            ctx.fill();
            
            // 内部核心
            ctx.fillStyle = '#4b0082';
            ctx.beginPath();
            ctx.arc(this.x + this.width/2, this.y + this.height/2, 3, 0, Math.PI * 2);
            ctx.fill();
            
        } else {
            // 普通子弹：圆形
            ctx.fillStyle = this.owner === 'player' ? '#ff0' : '#f00';
            ctx.shadowColor = ctx.fillStyle;
            ctx.shadowBlur = 5;
            
            ctx.beginPath();
            ctx.arc(this.x + this.width/2, this.y + this.height/2, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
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
