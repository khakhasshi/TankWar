class AStar {
    constructor(gridWidth, gridHeight, cellSize) {
        this.gridWidth = gridWidth;
        this.gridHeight = gridHeight;
        this.cellSize = cellSize;
        this.cols = Math.ceil(gridWidth / cellSize);
        this.rows = Math.ceil(gridHeight / cellSize);
    }

    // 将世界坐标转换为网格坐标
    worldToGrid(x, y) {
        return {
            c: Math.floor(x / this.cellSize),
            r: Math.floor(y / this.cellSize)
        };
    }

    // 将网格坐标转换为世界坐标（中心点）
    gridToWorld(c, r) {
        return {
            x: c * this.cellSize + this.cellSize / 2,
            y: r * this.cellSize + this.cellSize / 2
        };
    }

    // 构建网格地图，标记障碍物
    buildGrid(walls) {
        let grid = new Array(this.rows).fill(0).map(() => new Array(this.cols).fill(0));
        
        for (let wall of walls) {
            let start = this.worldToGrid(wall.x, wall.y);
            let end = this.worldToGrid(wall.x + wall.width - 1, wall.y + wall.height - 1);
            
            for (let r = start.r; r <= end.r; r++) {
                for (let c = start.c; c <= end.c; c++) {
                    if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
                        grid[r][c] = 1; // 1 表示障碍物
                    }
                }
            }
        }
        return grid;
    }

    findPath(startX, startY, endX, endY, walls) {
        let grid = this.buildGrid(walls);
        let startNode = this.worldToGrid(startX, startY);
        let endNode = this.worldToGrid(endX, endY);

        // 边界检查
        if (startNode.r < 0 || startNode.r >= this.rows || startNode.c < 0 || startNode.c >= this.cols ||
            endNode.r < 0 || endNode.r >= this.rows || endNode.c < 0 || endNode.c >= this.cols) {
            return null;
        }
        
        // 如果终点是障碍物，尝试找终点附近的空地
        if (grid[endNode.r][endNode.c] === 1) {
             // 简单处理：如果终点不可达，就不寻路了，或者可以搜索最近的可达点
             // 这里为了简化，直接返回null，让AI回退到随机移动
             return null;
        }

        let openSet = [];
        let closedSet = new Set();
        
        let start = { c: startNode.c, r: startNode.r, g: 0, h: 0, f: 0, parent: null };
        openSet.push(start);

        while (openSet.length > 0) {
            // 找到f值最小的节点
            let lowestIndex = 0;
            for (let i = 0; i < openSet.length; i++) {
                if (openSet[i].f < openSet[lowestIndex].f) {
                    lowestIndex = i;
                }
            }
            
            let current = openSet[lowestIndex];
            
            // 到达终点
            if (current.c === endNode.c && current.r === endNode.r) {
                let path = [];
                let temp = current;
                while (temp.parent) {
                    path.push(temp);
                    temp = temp.parent;
                }
                return path.reverse(); // 返回从起点到终点的路径（不含起点）
            }

            // 移出openSet，加入closedSet
            openSet.splice(lowestIndex, 1);
            closedSet.add(`${current.c},${current.r}`);

            // 检查邻居
            let neighbors = [
                { c: current.c, r: current.r - 1 }, // 上
                { c: current.c + 1, r: current.r }, // 右
                { c: current.c, r: current.r + 1 }, // 下
                { c: current.c - 1, r: current.r }  // 左
            ];

            for (let neighbor of neighbors) {
                // 越界检查
                if (neighbor.c < 0 || neighbor.c >= this.cols || neighbor.r < 0 || neighbor.r >= this.rows) continue;
                
                // 障碍物检查
                if (grid[neighbor.r][neighbor.c] === 1) continue;
                
                // 已在closedSet中
                if (closedSet.has(`${neighbor.c},${neighbor.r}`)) continue;

                let gScore = current.g + 1;
                let gScoreIsBest = false;
                
                // 检查是否在openSet中
                let existingNeighbor = openSet.find(n => n.c === neighbor.c && n.r === neighbor.r);
                
                if (!existingNeighbor) {
                    gScoreIsBest = true;
                    neighbor.h = Math.abs(neighbor.c - endNode.c) + Math.abs(neighbor.r - endNode.r);
                    neighbor.parent = current;
                    openSet.push(neighbor);
                } else if (gScore < existingNeighbor.g) {
                    gScoreIsBest = true;
                    neighbor = existingNeighbor; // 引用已存在的节点
                }

                if (gScoreIsBest) {
                    neighbor.parent = current;
                    neighbor.g = gScore;
                    neighbor.f = neighbor.g + neighbor.h;
                }
            }
        }

        return null; // 没找到路径
    }
}
