function setupMobileControls(keysObject) {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const controls = document.getElementById('mobile-controls');
    
    if (!controls) return;

    // 如果是移动设备或者屏幕宽度小于768px，显示控件
    if (isMobile || window.innerWidth <= 768) {
        controls.classList.add('active');
        
        // 防止触摸时页面滚动
        document.body.addEventListener('touchmove', function(e) {
            if (e.target.closest('.mobile-controls') || e.target.tagName === 'CANVAS') {
                e.preventDefault();
            }
        }, { passive: false });
    }

    const buttons = document.querySelectorAll('.d-btn, .action-btn');
    
    buttons.forEach(btn => {
        const key = btn.getAttribute('data-key');
        
        const handleStart = (e) => {
            e.preventDefault();
            keysObject[key] = true;
            btn.classList.add('pressed');
            
            // 震动反馈
            if (navigator.vibrate) {
                navigator.vibrate(10);
            }
        };
        
        const handleEnd = (e) => {
            e.preventDefault();
            keysObject[key] = false;
            btn.classList.remove('pressed');
        };

        btn.addEventListener('touchstart', handleStart, { passive: false });
        btn.addEventListener('touchend', handleEnd, { passive: false });
        // 也支持鼠标点击，方便调试
        btn.addEventListener('mousedown', handleStart);
        btn.addEventListener('mouseup', handleEnd);
        btn.addEventListener('mouseleave', handleEnd);
    });
}