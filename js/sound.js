// 音效管理系统
class SoundManager {
    constructor() {
        this.sounds = {};
        this.enabled = true;
        this.volume = 0.5;
        this.audioContext = null;
        
        // 初始化 Web Audio API
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.warn('Web Audio API not supported');
        }
        
        // 音效配置（使用编程方式生成音效，无需外部文件）
        this.soundConfig = {
            shoot: { frequency: 300, duration: 0.1, type: 'square' },
            laser: { frequency: 600, duration: 0.15, type: 'sawtooth', slide: -300 }, // 激光音效
            ricochet: { frequency: 400, duration: 0.1, type: 'sine', slide: 200 }, // 弹射音效
            flame: { frequency: 100, duration: 0.2, type: 'sawtooth', slide: -50 }, // 火焰音效 (低频噪音感)
            missile: { frequency: 200, duration: 0.4, type: 'triangle', slide: 400 }, // 导弹音效 (升频)
            tesla: { frequency: 800, duration: 0.1, type: 'sawtooth', slide: 200 }, // 电磁音效 (尖锐)
            cluster: { frequency: 150, duration: 0.2, type: 'square', slide: -50 }, // 分裂炮发射 (沉闷)
            explosive: { frequency: 100, duration: 0.3, type: 'square', slide: -20 }, // 高爆弹发射 (低沉)
            void: { frequency: 50, duration: 0.5, type: 'sine', slide: 100 }, // 虚空发射 (深沉)
            blackhole: { frequency: 100, duration: 2.0, type: 'sawtooth', slide: -50 }, // 黑洞持续音
            freeze: { frequency: 1200, duration: 1.0, type: 'sine', slide: -800 }, // 冻结音效 (高频下降)
            explosion: { frequency: 150, duration: 0.3, type: 'sawtooth' },
            hit: { frequency: 200, duration: 0.15, type: 'triangle' },
            powerup: { frequency: 600, duration: 0.2, type: 'sine' },
            kill: { frequency: 800, duration: 0.3, type: 'sine' },
            shield: { frequency: 400, duration: 0.25, type: 'sine' },
            speedup: { frequency: 700, duration: 0.2, type: 'triangle' },
            freeze: { frequency: 250, duration: 0.3, type: 'sine' } // 时间冻结音效
        };
    }

    // 启用/禁用音效
    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }

    // 设置音量 (0-1)
    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
    }

    // 播放音效（使用编程合成）
    play(soundName) {
        if (!this.enabled || !this.audioContext) return;

        const config = this.soundConfig[soundName];
        if (!config) return;

        try {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.type = config.type;
            oscillator.frequency.setValueAtTime(config.frequency, this.audioContext.currentTime);
            
            // 频率滑音效果
            if (config.slide) {
                oscillator.frequency.linearRampToValueAtTime(config.frequency + config.slide, this.audioContext.currentTime + config.duration);
            }

            // 音量包络
            gainNode.gain.setValueAtTime(this.volume * 0.3, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + config.duration);

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + config.duration);
        } catch (e) {
            console.warn('Error playing sound:', e);
        }
    }

    // 播放射击音效
    playShoot() {
        this.play('shoot');
    }

    // 播放爆炸音效
    playExplosion() {
        this.play('explosion');
    }

    // 播放击中音效
    playHit() {
        this.play('hit');
    }

    // 播放道具拾取音效
    playPowerUp(type) {
        switch (type) {
            case 'health':
                this.play('powerup');
                break;
            case 'shield':
                this.play('shield');
                break;
            case 'speed':
                this.play('speedup');
                break;
            default:
                this.play('powerup');
        }
    }

    // 播放击杀音效
    playKill() {
        this.play('kill');
    }

    // 播放激光音效
    playLaser() {
        this.play('laser');
    }

    // 播放弹射音效
    playRicochet() {
        this.play('ricochet');
    }

    // 播放火焰音效
    playFlame() {
        // 降低音量，因为射速快
        const originalVolume = this.volume;
        this.volume = this.volume * 0.5;
        this.play('flame');
        this.volume = originalVolume;
    }

    // 播放导弹音效
    playMissile() {
        this.play('missile');
    }

    // 播放电磁音效
    playTesla() {
        this.play('tesla');
    }

    // 播放分裂炮音效
    playCluster() {
        this.play('cluster');
    }

    // 播放高爆弹音效
    playExplosive() {
        this.play('explosive');
    }

    // 播放虚空音效
    playVoid() {
        this.play('void');
    }

    // 播放黑洞音效
    playBlackHole() {
        this.play('blackhole');
    }

    // 播放更复杂的爆炸音效
    playBigExplosion() {
        if (!this.enabled || !this.audioContext) return;

        try {
            // 低频轰鸣
            const bass = this.audioContext.createOscillator();
            const bassGain = this.audioContext.createGain();
            bass.type = 'sawtooth';
            bass.frequency.setValueAtTime(80, this.audioContext.currentTime);
            bass.frequency.exponentialRampToValueAtTime(40, this.audioContext.currentTime + 0.5);
            bassGain.gain.setValueAtTime(this.volume * 0.5, this.audioContext.currentTime);
            bassGain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.5);
            bass.connect(bassGain);
            bassGain.connect(this.audioContext.destination);
            bass.start(this.audioContext.currentTime);
            bass.stop(this.audioContext.currentTime + 0.5);

            // 高频爆裂
            const crackle = this.audioContext.createOscillator();
            const crackleGain = this.audioContext.createGain();
            crackle.type = 'square';
            crackle.frequency.setValueAtTime(1000, this.audioContext.currentTime);
            crackle.frequency.exponentialRampToValueAtTime(100, this.audioContext.currentTime + 0.3);
            crackleGain.gain.setValueAtTime(this.volume * 0.3, this.audioContext.currentTime);
            crackleGain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3);
            crackle.connect(crackleGain);
            crackleGain.connect(this.audioContext.destination);
            crackle.start(this.audioContext.currentTime);
            crackle.stop(this.audioContext.currentTime + 0.3);
        } catch (e) {
            console.warn('Error playing big explosion:', e);
        }
    }

    // 播放时间冻结音效
    playFreeze() {
        this.play('freeze');
    }

    // 恢复音频上下文（某些浏览器需要用户交互后才能播放）
    resume() {
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    }
}

// 全局音效管理器实例
const soundManager = new SoundManager();

// 页面交互后恢复音频（处理浏览器自动播放策略）
document.addEventListener('click', () => {
    soundManager.resume();
}, { once: true });

document.addEventListener('keydown', () => {
    soundManager.resume();
}, { once: true });
