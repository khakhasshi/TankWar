#!/bin/bash

# Configuration
KEY_FILE="SSH.pem"
SERVER_USER="ubuntu"
SERVER_HOST="34.81.145.153"
REMOTE_DIR="/home/ubuntu/tankwar"
PORT=7003

# Check if key file exists
if [ ! -f "$KEY_FILE" ]; then
    echo "❌ Error: Key file '$KEY_FILE' not found in current directory."
    echo "Please place the PEM file in the project root and try again."
    exit 1
fi

# Set permissions for key file
chmod 400 "$KEY_FILE"

echo "🚀 Starting deployment to $SERVER_HOST..."

# 1. Prepare Remote Server (Install Node.js if needed)
echo "📦 Preparing remote server..."
ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no "$SERVER_USER@$SERVER_HOST" << EOF
    # Update system
    sudo apt-get update
    
    # Install Node.js (v18) if not exists
    if ! command -v node &> /dev/null; then
        echo "Installing Node.js..."
        curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
        sudo apt-get install -y nodejs
    fi

    # Install PM2 globally
    if ! command -v pm2 &> /dev/null; then
        echo "Installing PM2..."
        sudo npm install -g pm2
    fi

    # Create project directory
    mkdir -p $REMOTE_DIR
EOF

# 2. Compress project files
echo "🗜️ Compressing project files..."
tar -czf project.tar.gz --exclude=node_modules --exclude=.git --exclude=*.pem --exclude=*.tar.gz .

# 3. Upload files
echo "📤 Uploading files..."
scp -i "$KEY_FILE" -o StrictHostKeyChecking=no project.tar.gz "$SERVER_USER@$SERVER_HOST:$REMOTE_DIR/"

# 4. Deploy and Restart
echo "🔄 Installing dependencies and restarting server..."
ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no "$SERVER_USER@$SERVER_HOST" << EOF
    cd $REMOTE_DIR
    tar -xzf project.tar.gz
    rm project.tar.gz
    
    # Install dependencies
    npm install --production
    
    # Start/Restart with PM2
    # Check if process exists
    if pm2 list | grep -q "tankwar"; then
        echo "Restarting existing process..."
        PORT=$PORT pm2 restart tankwar --update-env
    else
        echo "Starting new process..."
        PORT=$PORT pm2 start server.js --name "tankwar"
    fi
    
    # Save PM2 list
    pm2 save
EOF

# Cleanup local archive
rm project.tar.gz

echo "✅ Deployment complete!"
echo "🌍 Access your game at: http://$SERVER_HOST:$PORT"
