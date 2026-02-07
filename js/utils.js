// 工具函数

const Utils = {
    // 矩形碰撞检测
    rectIntersect: function(r1, r2) {
        return !(r2.x > r1.x + r1.width || 
                 r2.x + r2.width < r1.x || 
                 r2.y > r1.y + r1.height || 
                 r2.y + r2.height < r1.y);
    },

    // 生成随机数
    random: function(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    },

    // 计算两点距离
    distance: function(x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        return Math.sqrt(dx * dx + dy * dy);
    },

    // 生成UUID
    generateUUID: function() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    },

    // 增强版粒子效果管理器
    ParticleSystem: class {
        constructor() {
            this.particles = [];
            this.shockwaves = [];
            this.trails = [];
        }

        // 创建爆炸效果（增强版）
        createExplosion(x, y, color, count = 20, intense = false) {
            // 主要粒子
            for (let i = 0; i < count; i++) {
                const angle = (Math.PI * 2 * i) / count;
                const speed = intense ? 8 : 5;
                this.particles.push({
                    x: x,
                    y: y,
                    vx: Math.cos(angle) * speed * (0.5 + Math.random()),
                    vy: Math.sin(angle) * speed * (0.5 + Math.random()),
                    life: 1.0,
                    color: color,
                    size: Math.random() * 4 + 2,
                    type: 'explosion',
                    gravity: 0.2
                });
            }

            // 火花
            if (intense) {
                for (let i = 0; i < count / 2; i++) {
                    this.particles.push({
                        x: x,
                        y: y,
                        vx: (Math.random() - 0.5) * 15,
                        vy: (Math.random() - 0.5) * 15,
                        life: 0.8,
                        color: '#fff',
                        size: Math.random() * 2 + 1,
                        type: 'spark',
                        gravity: 0.1
                    });
                }
            }

            // 添加冲击波
            this.createShockwave(x, y, color);
        }

        // 创建冲击波效果
        createShockwave(x, y, color) {
            this.shockwaves.push({
                x: x,
                y: y,
                radius: 5,
                maxRadius: 60,
                life: 1.0,
                color: color
            });
        }

        // 创建拖尾效果
        createTrail(x, y, color, size = 3, life = 1.0) {
            this.trails.push({
                x: x,
                y: y,
                life: life,
                color: color,
                size: size
            });
        }

        // 创建火焰效果
        createFire(x, y, count = 10) {
            for (let i = 0; i < count; i++) {
                this.particles.push({
                    x: x + (Math.random() - 0.5) * 20,
                    y: y,
                    vx: (Math.random() - 0.5) * 2,
                    vy: -Math.random() * 4 - 2,
                    life: 1.0,
                    color: Math.random() > 0.5 ? '#ff4500' : '#ff8c00',
                    size: Math.random() * 5 + 3,
                    type: 'fire',
                    gravity: -0.1
                });
            }
        }

        // 创建烟雾效果
        createSmoke(x, y, count = 5) {
            for (let i = 0; i < count; i++) {
                this.particles.push({
                    x: x + (Math.random() - 0.5) * 10,
                    y: y,
                    vx: (Math.random() - 0.5) * 1,
                    vy: -Math.random() * 2 - 1,
                    life: 1.5,
                    color: `rgba(100, 100, 100, ${Math.random() * 0.5 + 0.3})`,
                    size: Math.random() * 10 + 5,
                    type: 'smoke',
                    gravity: -0.05
                });
            }
        }

        // 创建闪光效果
        createFlash(x, y, color) {
            this.particles.push({
                x: x,
                y: y,
                vx: 0,
                vy: 0,
                life: 0.3,
                color: color,
                size: 30,
                type: 'flash',
                gravity: 0
            });
        }

        // 创建击中火花
        createHitSparks(x, y, direction, count = 8) {
            const baseAngle = direction * Math.PI / 2 + Math.PI; // 反向
            for (let i = 0; i < count; i++) {
                const angle = baseAngle + (Math.random() - 0.5) * Math.PI / 2;
                this.particles.push({
                    x: x,
                    y: y,
                    vx: Math.cos(angle) * (Math.random() * 5 + 3),
                    vy: Math.sin(angle) * (Math.random() * 5 + 3),
                    life: 0.6,
                    color: '#fff',
                    size: Math.random() * 2 + 1,
                    type: 'spark',
                    gravity: 0.3
                });
            }
        }

        // 创建闪电效果
        createLightning(x1, y1, x2, y2, color = '#00ffff') {
            const dist = Math.sqrt((x2-x1)**2 + (y2-y1)**2);
            const steps = Math.floor(dist / 10);
            const dx = (x2 - x1) / steps;
            const dy = (y2 - y1) / steps;
            
            let cx = x1;
            let cy = y1;
            
            // 闪电由多段线段组成，每段有随机偏移
            for (let i = 0; i < steps; i++) {
                let nx = x1 + dx * (i + 1);
                let ny = y1 + dy * (i + 1);
                
                // 终点不偏移
                if (i < steps - 1) {
                    nx += (Math.random() - 0.5) * 15;
                    ny += (Math.random() - 0.5) * 15;
                }
                
                // 将线段作为粒子添加（这里简化为直接绘制，或者使用特殊的粒子类型）
                // 为了简单，我们使用短暂存在的线段粒子
                this.particles.push({
                    x: cx,
                    y: cy,
                    tx: nx, // 目标x
                    ty: ny, // 目标y
                    life: 0.2, // 极短寿命
                    color: color,
                    type: 'lightning',
                    width: 2
                });
                
                cx = nx;
                cy = ny;
            }
        }

        update() {
            // 更新粒子
            for (let i = this.particles.length - 1; i >= 0; i--) {
                let p = this.particles[i];
                p.x += p.vx;
                p.y += p.vy;
                
                // 应用重力
                if (p.gravity) {
                    p.vy += p.gravity;
                }
                
                // 根据类型调整衰减速度
                switch (p.type) {
                    case 'explosion':
                        p.life -= 0.03;
                        p.vx *= 0.95;
                        p.vy *= 0.95;
                        break;
                    case 'spark':
                        p.life -= 0.05;
                        break;
                    case 'fire':
                        p.life -= 0.04;
                        p.size *= 0.97;
                        break;
                    case 'smoke':
                        p.life -= 0.01;
                        p.size *= 1.02;
                        p.vx *= 0.98;
                        p.vy *= 0.98;
                        break;
                    case 'flash':
                        p.life -= 0.15;
                        p.size *= 1.3;
                        break;
                    case 'lightning':
                        p.life -= 0.05;
                        break;
                    default:
                        p.life -= 0.05;
                }
                
                if (p.life <= 0) {
                    this.particles.splice(i, 1);
                }
            }

            // 更新冲击波
            for (let i = this.shockwaves.length - 1; i >= 0; i--) {
                let sw = this.shockwaves[i];
                sw.radius += 3;
                sw.life -= 0.05;
                if (sw.life <= 0 || sw.radius > sw.maxRadius) {
                    this.shockwaves.splice(i, 1);
                }
            }

            // 更新拖尾
            for (let i = this.trails.length - 1; i >= 0; i--) {
                let t = this.trails[i];
                t.life -= 0.1;
                if (t.life <= 0) {
                    this.trails.splice(i, 1);
                }
            }
        }

        draw(ctx) {
            // 绘制拖尾
            for (let t of this.trails) {
                ctx.globalAlpha = t.life * 0.5;
                ctx.fillStyle = t.color;
                ctx.beginPath();
                ctx.arc(t.x, t.y, t.size, 0, Math.PI * 2);
                ctx.fill();
            }

            // 绘制粒子
            for (let p of this.particles) {
                ctx.globalAlpha = p.life;
                
                if (p.type === 'flash') {
                    // 闪光效果
                    ctx.shadowBlur = 30;
                    ctx.shadowColor = p.color;
                }
                
                if (p.type === 'lightning') {
                    ctx.strokeStyle = p.color;
                    ctx.lineWidth = p.width;
                    ctx.shadowBlur = 10;
                    ctx.shadowColor = p.color;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p.tx, p.ty);
                    ctx.stroke();
                    continue; // 闪电绘制完毕，跳过圆形绘制
                }
                
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                
                if (p.type === 'flash') {
                    ctx.shadowBlur = 0;
                }
            }

            // 绘制冲击波
            for (let sw of this.shockwaves) {
                ctx.globalAlpha = sw.life * 0.5;
                ctx.strokeStyle = sw.color;
                ctx.lineWidth = 3;
                ctx.shadowBlur = 10;
                ctx.shadowColor = sw.color;
                ctx.beginPath();
                ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.shadowBlur = 0;
            }

            ctx.globalAlpha = 1.0;
        }

        // 清空所有效果
        clear() {
            this.particles = [];
            this.shockwaves = [];
            this.trails = [];
        }
    }
};
