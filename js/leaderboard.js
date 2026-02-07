// 排行榜系统
class Leaderboard {
    constructor() {
        this.localStats = this.loadLocalStats();
        this.globalStats = [];
        this.currentSession = {
            kills: 0,
            deaths: 0,
            wins: 0,
            losses: 0,
            playtime: 0,
            startTime: Date.now()
        };
    }

    // 加载本地统计数据
    loadLocalStats() {
        try {
            const data = localStorage.getItem('tankwar_stats');
            if (data) {
                return JSON.parse(data);
            }
        } catch (e) {
            console.warn('Failed to load local stats:', e);
        }
        return {
            totalKills: 0,
            totalDeaths: 0,
            totalWins: 0,
            totalLosses: 0,
            totalPlaytime: 0,
            bestKillStreak: 0,
            lastPlayed: null
        };
    }

    // 保存本地统计数据
    saveLocalStats() {
        try {
            localStorage.setItem('tankwar_stats', JSON.stringify(this.localStats));
        } catch (e) {
            console.warn('Failed to save local stats:', e);
        }
    }

    // 记录击杀
    recordKill() {
        this.currentSession.kills++;
        this.localStats.totalKills++;
        this.saveLocalStats();
    }

    // 记录死亡
    recordDeath() {
        this.currentSession.deaths++;
        this.localStats.totalDeaths++;
        this.saveLocalStats();
    }

    // 记录胜利
    recordWin() {
        this.currentSession.wins++;
        this.localStats.totalWins++;
        this.saveLocalStats();
    }

    // 记录失败
    recordLoss() {
        this.currentSession.losses++;
        this.localStats.totalLosses++;
        this.saveLocalStats();
    }

    // 更新最佳连杀
    updateBestStreak(streak) {
        if (streak > this.localStats.bestKillStreak) {
            this.localStats.bestKillStreak = streak;
            this.saveLocalStats();
        }
    }

    // 更新游戏时间
    updatePlaytime() {
        const playtime = Math.floor((Date.now() - this.currentSession.startTime) / 1000);
        this.currentSession.playtime = playtime;
        this.localStats.totalPlaytime += playtime;
        this.localStats.lastPlayed = Date.now();
        this.saveLocalStats();
    }

    // 计算KD比
    getKDRatio() {
        if (this.localStats.totalDeaths === 0) {
            return this.localStats.totalKills;
        }
        return (this.localStats.totalKills / this.localStats.totalDeaths).toFixed(2);
    }

    // 计算胜率
    getWinRate() {
        const totalGames = this.localStats.totalWins + this.localStats.totalLosses;
        if (totalGames === 0) return 0;
        return ((this.localStats.totalWins / totalGames) * 100).toFixed(1);
    }

    // 获取统计摘要
    getStatsSummary() {
        return {
            kills: this.localStats.totalKills,
            deaths: this.localStats.totalDeaths,
            kd: this.getKDRatio(),
            wins: this.localStats.totalWins,
            losses: this.localStats.totalLosses,
            winRate: this.getWinRate(),
            bestStreak: this.localStats.bestKillStreak,
            playtime: this.formatPlaytime(this.localStats.totalPlaytime)
        };
    }

    // 格式化游戏时间
    formatPlaytime(seconds) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        if (hours > 0) {
            return `${hours}小时${minutes}分钟`;
        }
        return `${minutes}分钟`;
    }

    // 更新全局排行榜
    updateGlobalLeaderboard(data) {
        this.globalStats = data.sort((a, b) => {
            // 按击杀数排序
            return b.kills - a.kills;
        }).slice(0, 10); // 只保留前10名
    }

    // 获取排行榜数据（用于显示）
    getLeaderboardData() {
        return {
            local: this.getStatsSummary(),
            global: this.globalStats,
            session: {
                kills: this.currentSession.kills,
                deaths: this.currentSession.deaths,
                kd: this.currentSession.deaths === 0 
                    ? this.currentSession.kills 
                    : (this.currentSession.kills / this.currentSession.deaths).toFixed(2)
            }
        };
    }

    // 重置会话数据
    resetSession() {
        this.updatePlaytime();
        this.currentSession = {
            kills: 0,
            deaths: 0,
            wins: 0,
            losses: 0,
            playtime: 0,
            startTime: Date.now()
        };
    }
}

// 排行榜UI管理器
class LeaderboardUI {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.leaderboard = new Leaderboard();
    }

    // 显示排行榜界面
    show() {
        if (!this.container) return;
        
        const data = this.leaderboard.getLeaderboardData();
        
        this.container.innerHTML = `
            <div class="leaderboard-panel">
                <div class="leaderboard-header">
                    <h2>📊 排行榜</h2>
                    <button class="close-btn" onclick="leaderboardUI.hide()">×</button>
                </div>
                
                <div class="leaderboard-tabs">
                    <button class="tab-btn active" data-tab="personal">个人统计</button>
                    <button class="tab-btn" data-tab="session">本局数据</button>
                    <button class="tab-btn" data-tab="global">全球排名</button>
                </div>
                
                <div class="leaderboard-content">
                    <div class="tab-content active" data-content="personal">
                        ${this.renderPersonalStats(data.local)}
                    </div>
                    
                    <div class="tab-content" data-content="session">
                        ${this.renderSessionStats(data.session)}
                    </div>
                    
                    <div class="tab-content" data-content="global">
                        ${this.renderGlobalLeaderboard(data.global)}
                    </div>
                </div>
            </div>
        `;
        
        this.container.classList.add('active');
        this.setupTabListeners();
    }

    // 渲染个人统计
    renderPersonalStats(stats) {
        return `
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-icon">🎯</div>
                    <div class="stat-value">${stats.kills}</div>
                    <div class="stat-label">总击杀</div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon">💀</div>
                    <div class="stat-value">${stats.deaths}</div>
                    <div class="stat-label">总死亡</div>
                </div>
                <div class="stat-card highlight">
                    <div class="stat-icon">📈</div>
                    <div class="stat-value">${stats.kd}</div>
                    <div class="stat-label">K/D 比率</div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon">🏆</div>
                    <div class="stat-value">${stats.wins}</div>
                    <div class="stat-label">胜场</div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon">❌</div>
                    <div class="stat-value">${stats.losses}</div>
                    <div class="stat-label">败场</div>
                </div>
                <div class="stat-card highlight">
                    <div class="stat-icon">📊</div>
                    <div class="stat-value">${stats.winRate}%</div>
                    <div class="stat-label">胜率</div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon">🔥</div>
                    <div class="stat-value">${stats.bestStreak}</div>
                    <div class="stat-label">最佳连杀</div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon">⏱️</div>
                    <div class="stat-value">${stats.playtime}</div>
                    <div class="stat-label">游戏时间</div>
                </div>
            </div>
        `;
    }

    // 渲染本局统计
    renderSessionStats(stats) {
        return `
            <div class="session-stats">
                <h3>本局游戏数据</h3>
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-icon">🎯</div>
                        <div class="stat-value">${stats.kills}</div>
                        <div class="stat-label">击杀</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon">💀</div>
                        <div class="stat-value">${stats.deaths}</div>
                        <div class="stat-label">死亡</div>
                    </div>
                    <div class="stat-card highlight">
                        <div class="stat-icon">📈</div>
                        <div class="stat-value">${stats.kd}</div>
                        <div class="stat-label">K/D</div>
                    </div>
                </div>
                <p class="session-note">* 本局数据会在游戏结束后累计到总统计中</p>
            </div>
        `;
    }

    // 渲染全球排行榜
    renderGlobalLeaderboard(rankings) {
        if (rankings.length === 0) {
            return `
                <div class="no-data">
                    <p>暂无排行榜数据</p>
                    <p class="hint">开始联机游戏后，数据会自动同步</p>
                </div>
            `;
        }

        return `
            <div class="rankings-list">
                ${rankings.map((player, index) => `
                    <div class="ranking-item ${index < 3 ? 'top-' + (index + 1) : ''}">
                        <div class="rank">${this.getRankBadge(index + 1)}</div>
                        <div class="player-info">
                            <div class="player-name">${player.name}</div>
                            <div class="player-stats">
                                ${player.kills} 击杀 | ${player.deaths} 死亡 | ${player.kd} K/D
                            </div>
                        </div>
                        <div class="player-score">${player.score}</div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    // 获取排名徽章
    getRankBadge(rank) {
        switch(rank) {
            case 1: return '🥇';
            case 2: return '🥈';
            case 3: return '🥉';
            default: return `#${rank}`;
        }
    }

    // 设置标签页监听器
    setupTabListeners() {
        const tabBtns = this.container.querySelectorAll('.tab-btn');
        const tabContents = this.container.querySelectorAll('.tab-content');
        
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const tabName = btn.dataset.tab;
                
                // 切换按钮状态
                tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                
                // 切换内容
                tabContents.forEach(content => {
                    if (content.dataset.content === tabName) {
                        content.classList.add('active');
                    } else {
                        content.classList.remove('active');
                    }
                });
            });
        });
    }

    // 隐藏排行榜
    hide() {
        if (this.container) {
            this.container.classList.remove('active');
        }
    }

    // 更新统计数据（游戏中调用）
    updateStats(type, value) {
        switch(type) {
            case 'kill':
                this.leaderboard.recordKill();
                break;
            case 'death':
                this.leaderboard.recordDeath();
                break;
            case 'win':
                this.leaderboard.recordWin();
                break;
            case 'loss':
                this.leaderboard.recordLoss();
                break;
            case 'streak':
                this.leaderboard.updateBestStreak(value);
                break;
        }
    }

    // 获取排行榜实例
    getLeaderboard() {
        return this.leaderboard;
    }
}

// 全局排行榜UI实例
let leaderboardUI = null;
