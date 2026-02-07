# 🎮 霓虹坦克大战 - 启动指南

## 🚀 快速启动（推荐）

### 方法一：使用启动脚本
```bash
cd /Users/jingzhejiang/Desktop/tankwar
./start.sh
```

### 方法二：手动启动
```bash
cd /Users/jingzhejiang/Desktop/tankwar
npm install  # 首次运行
npm start
```

然后打开浏览器访问：
- **单人模式**: http://localhost:3000/index.html
- **联机模式**: http://localhost:3000/online.html

---

## 🎯 快速测试第一阶段功能

### 1. 测试道具系统（单人模式）
```bash
# 启动后打开单人模式
open http://localhost:3000/index.html

# 或直接双击打开 index.html（无需服务器）
```

**测试步骤：**
1. 点击 "START MISSION" 开始游戏
2. 等待10秒，观察道具生成
3. 移动到道具位置拾取
4. 验证三种道具效果：
   - ❤ 生命包：血条恢复
   - 🛡 护盾：蓝色圈环绕，5秒无敌
   - ⚡ 加速：黄色拖尾，速度提升

### 2. 测试音效系统
**测试步骤：**
1. 开始游戏后按空格射击 → 听到"哔"声
2. 子弹击中墙壁 → 短促击中音
3. 击毁敌人 → 爆炸音
4. 拾取道具 → 不同的拾取音
5. 游戏结束 → 大爆炸音

**提示：**首次点击后音效才会激活（浏览器限制）

### 3. 测试血条系统
**测试步骤：**
1. 观察玩家和敌人头上的血条
2. 让敌人射中你 → 血条减少
3. 血量变化时颜色会改变：
   - 绿色 → 黄色 → 红色
4. 拾取生命包 → 血条恢复

### 4. 测试多张地图（联机模式）
```bash
# 确保服务器运行
npm start

# 打开联机模式
open http://localhost:3000/online.html
```

**测试步骤：**
1. 输入名字并连接
2. 点击"创建房间"
3. 在地图选择下拉菜单中选择：
   - 经典十字
   - 迷宫
   - 开阔战场
   - 双堡垒
   - 走廊
4. 创建房间并开始游戏
5. 观察不同地图的布局

---

## 🎮 游戏控制

### 基础操作
- **WASD** 或 **方向键**: 移动坦克
- **空格**: 射击
- **连续射击**: 连按空格

### 道具效果
- **生命包** ❤: 自动恢复50 HP
- **护盾** 🛡: 5秒无敌（蓝色光圈）
- **加速** ⚡: 7秒速度+50%（黄色拖尾）

---

## 📊 功能完成度

### ✅ 第一阶段（已完成100%）
- [x] 道具系统（生命包、护盾、加速）
- [x] 音效系统（7种不同音效）
- [x] 血条显示（三色渐变）
- [x] 多张地图（5张风格各异）

### 集成情况
- [x] 单人模式完全集成
- [x] 联机模式完全集成
- [x] 音效全面覆盖
- [x] 视觉效果丰富

---

## 🐛 常见问题

### Q: 听不到音效？
**A:** 首次打开页面后，点击一下屏幕或按任意键激活音频。

### Q: 道具不生成？
**A:** 道具每10秒生成一次，最多同时3个，请耐心等待。

### Q: 地图选择无效？
**A:** 确保：
1. 服务器正常运行
2. 使用联机模式（online.html）
3. 创建房间时正确选择地图

### Q: 血条不显示？
**A:** 血条已集成，检查：
1. Tank.js 是否正确加载
2. 浏览器控制台是否有错误
3. 刷新页面重试

### Q: 联机无法连接？
**A:** 检查：
```bash
# 查看服务器是否运行
ps aux | grep node

# 查看端口是否被占用
lsof -i :3000

# 重新启动服务器
npm start
```

---

## 📝 开发模式

### 启动开发服务器
```bash
npm run dev
```

### 音效调试
```javascript
// 在浏览器控制台测试音效
soundManager.playShoot();
soundManager.playExplosion();
soundManager.playPowerUp('health');
soundManager.setVolume(0.3); // 调整音量
```

### 道具调试
```javascript
// 在游戏中手动生成道具
powerUpManager.spawn(400, 300, 'health');
powerUpManager.spawn(400, 350, 'shield');
powerUpManager.spawn(400, 400, 'speed');
```

### 地图预览
```javascript
// 切换不同地图
pvpMap.generatePVPMap('classic');  // 经典
pvpMap.generatePVPMap('maze');     // 迷宫
pvpMap.generatePVPMap('open');     // 开阔
pvpMap.generatePVPMap('fortress'); // 堡垒
pvpMap.generatePVPMap('corridors');// 走廊
```

---

## 📦 部署到生产环境

### 使用 PM2（推荐）
```bash
# 安装 PM2
npm install -g pm2

# 启动
pm2 start server.js --name tankwar

# 保存配置
pm2 save

# 开机自启
pm2 startup
```

### 使用 Docker
```bash
# 构建镜像
docker build -t tankwar .

# 运行容器
docker run -d -p 3000:3000 tankwar
```

### 配置 Nginx
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## 📚 相关文档

- **测试指南**: [TEST_GUIDE.md](TEST_GUIDE.md)
- **实现总结**: [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md)
- **完整README**: [README.md](README.md)

---

## 🎉 开始游戏！

一切就绪！现在运行：

```bash
./start.sh
```

然后享受你的霓虹坦克大战吧！🎮✨

---

## 💡 提示

- 单人模式可离线玩（直接打开HTML文件）
- 联机模式需要服务器运行
- 音效在首次交互后激活
- 道具每10秒刷新一次
- 护盾和加速有时间限制
- 多尝试不同的地图风格！

**祝游戏愉快！** 🎊
