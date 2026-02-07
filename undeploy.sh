#!/bin/bash

# Configuration
KEY_FILE="SSH.pem"
SERVER_USER="ubuntu"
SERVER_HOST="34.81.145.153"
REMOTE_DIR="/home/ubuntu/tankwar"


# Check if key file exists
if [ ! -f "$KEY_FILE" ]; then
    echo "❌ Error: Key file '$KEY_FILE' not found in current directory."
    exit 1
fi

# Set permissions for key file
chmod 400 "$KEY_FILE"

echo "🛑 Starting undeployment from $SERVER_HOST..."

ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no "$SERVER_USER@$SERVER_HOST" << EOF
    # Stop and delete PM2 process
    if command -v pm2 &> /dev/null; then
        if pm2 list | grep -q "tankwar"; then
            echo "Stopping and deleting PM2 process 'tankwar'..."
            pm2 stop tankwar
            pm2 delete tankwar
            pm2 save
        else
            echo "PM2 process 'tankwar' not found."
        fi
    else
        echo "PM2 not installed, skipping process cleanup."
    fi

    # Remove project directory
    if [ -d "$REMOTE_DIR" ]; then
        echo "Removing project directory $REMOTE_DIR..."
        rm -rf "$REMOTE_DIR"
    else
        echo "Project directory not found."
    fi
EOF

echo "✅ Undeployment complete!"
