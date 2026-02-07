# 🚀 部署指南

## 自动部署

本项目包含一个自动部署脚本 `deploy.sh`，可以将游戏部署到 AWS EC2 服务器。

### 前置要求

1. **密钥文件**: 确保 `AWSHKG.pem` 文件位于项目根目录。
2. **AWS 安全组**: 确保 EC2 实例的安全组已开放 **4399** 端口 (TCP)。

### 部署步骤

1. 打开终端。
2. 运行部署脚本：
   ```bash
   ./deploy.sh
   ```

### 脚本功能

该脚本会自动执行以下操作：
1. 检查密钥文件权限。
2. 连接服务器并安装必要的环境 (Node.js, PM2)。
3. 打包并上传项目文件。
4. 在服务器上安装依赖。
5. 使用 PM2 启动或重启服务 (端口 4399)。

### 手动管理服务

如果需要手动管理服务器上的应用：

1. SSH 登录:
   ```bash
   ssh -i "AWSHKG.pem" ubuntu@ec2-43-199-62-23.ap-east-1.compute.amazonaws.com
   ```

2. PM2 命令:
   - 查看状态: `pm2 status`
   - 查看日志: `pm2 logs tankwar`
   - 重启服务: `pm2 restart tankwar`
   - 停止服务: `pm2 stop tankwar`

## 访问游戏

部署成功后，可以通过以下地址访问：
http://ec2-43-199-62-23.ap-east-1.compute.amazonaws.com:4399
