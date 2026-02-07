// 道具系统
class PowerUp {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'health', 'shield', 'speed'
        this.size = 30;
        this.active = true;
        this.rotation = 0;
        this.pulseScale = 1;
        this.pulseDirection = 1;
        
        // 道具配置
        this.config = {
            health: {
                color: '#0f0',
                glowColor: '#0f0',
                symbol: '❤',
                name: '生命包',
                effect: 50 // 恢复50HP
            },
            shield: {
                color: '#00f',
                glowColor: '#0af',
                symbol: '🛡',
                name: '护盾',
                effect: 5000 // 持续5秒
            },
            speed: {
                color: '#ff0',
                glowColor: '#fa0',
                symbol: '⚡',
                name: '加速',
                effect: 7000 // 持续7秒
            }
        };
    }

    update() {
        if (!this.active) return;

        // 旋转动画
        this.rotation += 0.02;

        // 脉冲动画
        this.pulseScale += 0.02 * this.pulseDirection;
        if (this.pulseScale > 1.2) {
            this.pulseScale = 1.2;
            this.pulseDirection = -1;
        } else if (this.pulseScale < 0.8) {
            this.pulseScale = 0.8;
            this.pulseDirection = 1;
        }
    }

    draw(ctx) {
        if (!this.active) return;

        const cfg = this.config[this.type];
        
        ctx.save();
        ctx.translate(this.x + this.size / 2, this.y + this.size / 2);
        ctx.rotate(this.rotation);
        ctx.scale(this.pulseScale, this.pulseScale);

        // 外发光
        ctx.shadowBlur = 20;
        ctx.shadowColor = cfg.glowColor;

        // 背景圆
        ctx.fillStyle = cfg.color + '33';
        ctx.beginPath();
        ctx.arc(0, 0, this.size / 2, 0, Math.PI * 2);
        ctx.fill();

        // 边框
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.size / 2, 0, Math.PI * 2);
        ctx.stroke();

        // 内圈
        ctx.beginPath();
        ctx.arc(0, 0, this.size / 3, 0, Math.PI * 2);
        ctx.stroke();

        // 符号
        ctx.shadowBlur = 0;
        ctx.font = `${this.size * 0.6}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = cfg.color;
        ctx.fillText(cfg.symbol, 0, 0);

        ctx.restore();

        // 绘制名称（小字）
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillStyle = cfg.color;
        ctx.shadowBlur = 5;
        ctx.shadowColor = cfg.glowColor;
        ctx.fillText(cfg.name, this.x + this.size / 2, this.y + this.size + 10);
        ctx.shadowBlur = 0;
    }

    getRect() {
        return {
            x: this.x,
            y: this.y,
            width: this.size,
            height: this.size
        };
    }

    // 应用道具效果到坦克
    applyEffect(tank) {
        switch (this.type) {
            case 'health':
                tank.heal(this.config.health.effect);
                break;
            case 'shield':
                tank.activateShield(this.config.shield.effect);
                break;
            case 'speed':
                tank.activateSpeedBoost(this.config.speed.effect);
                break;
        }
        this.active = false;
    }
}

// 道具生成器
class PowerUpManager {
    constructor(mapWidth, mapHeight) {
        this.mapWidth = mapWidth;
        this.mapHeight = mapHeight;
        this.powerups = [];
        this.spawnInterval = 10000; // 10秒生成一个
        this.lastSpawnTime = 0;
        this.maxPowerups = 3; // 地图上最多3个道具
        this.types = ['health', 'shield', 'speed'];
    }

    update(currentTime) {
        // 更新现有道具
        this.powerups.forEach(p => p.update());

        // 移除失效道具
        this.powerups = this.powerups.filter(p => p.active);

        // 生成新道具
        if (currentTime - this.lastSpawnTime > this.spawnInterval && 
            this.powerups.length < this.maxPowerups) {
            this.spawnRandom();
            this.lastSpawnTime = currentTime;
        }
    }

    spawnRandom() {
        const type = this.types[Math.floor(Math.random() * this.types.length)];
        const x = 50 + Math.random() * (this.mapWidth - 100);
        const y = 50 + Math.random() * (this.mapHeight - 100);
        this.powerups.push(new PowerUp(x, y, type));
    }

    // 在指定位置生成道具
    spawn(x, y, type) {
        if (this.powerups.length >= this.maxPowerups) return;
        this.powerups.push(new PowerUp(x, y, type));
    }

    // 检查碰撞并应用效果
    checkCollision(tank) {
        for (let i = this.powerups.length - 1; i >= 0; i--) {
            const powerup = this.powerups[i];
            if (powerup.active && Utils.rectIntersect(tank.getRect(), powerup.getRect())) {
                powerup.applyEffect(tank);
                return powerup; // 返回被拾取的道具
            }
        }
        return null;
    }

    draw(ctx) {
        this.powerups.forEach(p => p.draw(ctx));
    }

    clear() {
        this.powerups = [];
    }

    // 获取所有道具数据（用于网络同步）
    getData() {
        return this.powerups.map(p => ({
            x: p.x,
            y: p.y,
            type: p.type,
            active: p.active
        }));
    }

    // 从数据恢复道具（用于网络同步）
    loadData(data) {
        this.powerups = data.map(d => {
            const p = new PowerUp(d.x, d.y, d.type);
            p.active = d.active;
            return p;
        });
    }
}
