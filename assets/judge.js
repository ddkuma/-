let currentJudge = null;
let currentCompetitor = null;
let selectedScore = null;
let pollingInterval = null;
let heartbeatInterval = null;
const HEARTBEAT_INTERVAL_MS = 5000; // 5秒发送一次心跳

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    checkCurrentCompetitor();
    
    // 每3秒检查一次当前选手
    setInterval(checkCurrentCompetitor, 3000);
    
    // 为虚拟键盘添加事件监听器
    initializeVirtualKeyboard();
    
    // 监听页面关闭或刷新事件，发送登出请求
    window.addEventListener('beforeunload', function() {
        if (currentJudge) {
            sendLogoutRequest();
        }
    });
});

// 初始化虚拟键盘事件监听
function initializeVirtualKeyboard() {
    console.log('Initializing virtual keyboard events...');
    
    // 先移除所有数字和小数点按钮的事件监听器，防止重复绑定
    const keyButtons = document.querySelectorAll('.key-btn[data-digit]');
    keyButtons.forEach(btn => {
        const digit = btn.getAttribute('data-digit');
        console.log('Setting up button:', digit);
        
        // 克隆按钮并替换以移除所有事件监听器
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        
        // 移除可能存在的onclick事件
        newBtn.removeAttribute('onclick');
        
        // 添加新的点击事件监听器
        newBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            console.log('Button clicked:', digit);
            addDigit(digit);
        });
        
        // 添加触摸事件监听器（移动设备）
        newBtn.addEventListener('touchstart', function(e) {
            e.preventDefault();
            console.log('Button touched:', digit);
            addDigit(digit);
        });
    });
}

// 评委登录
function loginJudge(judgeName) {
    fetch('../api/judge_login.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            judge_name: judgeName
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            currentJudge = data.judge;
            showJudgeWelcome();
            checkCurrentCompetitor();
            
            // 启动心跳机制
            startHeartbeat();
            
            console.log('评委登录成功，心跳机制已启动');
        } else {
            alert('登录失败: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('登录失败，请检查网络连接');
    });
}

// 显示评委欢迎界面
function showJudgeWelcome() {
    document.getElementById('judge-login-section').style.display = 'none';
    document.getElementById('judge-welcome').style.display = 'block';
    document.getElementById('judge-name').textContent = currentJudge.judge_name;
    document.getElementById('scoring-section').style.display = 'block';
    document.getElementById('waiting-section').style.display = 'none';
}

// 评委登出
function logoutJudge() {
    if (confirm('确认切换评委？')) {
        // 发送登出请求
        sendLogoutRequest();
        
        // 停止心跳
        stopHeartbeat();
        
        // 重置状态
        currentJudge = null;
        currentCompetitor = null;
        selectedScore = null;
        
        document.getElementById('judge-login-section').style.display = 'block';
        document.getElementById('judge-welcome').style.display = 'none';
        document.getElementById('scoring-section').style.display = 'none';
        document.getElementById('waiting-section').style.display = 'block';
        
        document.getElementById('competitor-number').textContent = '等待推送...';
        document.getElementById('selected-score').textContent = '-';
        clearScore();
    }
}

// 启动心跳机制
function startHeartbeat() {
    // 先停止现有的心跳
    stopHeartbeat();
    
    // 立即发送一次心跳
    sendHeartbeat();
    
    // 设置定时器定期发送心跳
    heartbeatInterval = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);
    console.log('心跳机制已启动，间隔：' + HEARTBEAT_INTERVAL_MS + 'ms');
}

// 停止心跳机制
function stopHeartbeat() {
    if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
        console.log('心跳机制已停止');
    }
}

// 发送心跳包
function sendHeartbeat() {
    if (!currentJudge) return;
    
    fetch('../api/judge_login.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            judge_name: currentJudge.judge_name,
            heartbeat: true
        })
    })
    .then(response => response.json())
    .then(data => {
        if (!data.success) {
            console.warn('心跳更新失败:', data.message);
            // 可以在这里添加重试逻辑或提示用户
        }
        
        // 更新连接状态显示
        updateConnectionStatus(true);
    })
    .catch(error => {
        console.error('心跳发送失败:', error);
        updateConnectionStatus(false);
    });
}

// 发送登出请求
function sendLogoutRequest() {
    if (!currentJudge) return;
    
    fetch('../api/judge_login.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            judge_name: currentJudge.judge_name,
            logout: true
        })
    })
    .then(response => response.json())
    .then(data => {
        console.log('登出请求结果:', data);
    })
    .catch(error => {
        console.error('登出请求失败:', error);
    });
}

// 更新连接状态显示
function updateConnectionStatus(isConnected) {
    const connectionStatusElement = document.getElementById('connection-status');
    if (!connectionStatusElement) return;
    
    if (isConnected) {
        connectionStatusElement.textContent = '连接状态: 正常';
        connectionStatusElement.className = 'connection-status connected';
    } else {
        connectionStatusElement.textContent = '连接状态: 异常';
        connectionStatusElement.className = 'connection-status disconnected';
    }
}

// 防抖机制
let isProcessingInput = false;

// 添加数字到输入框
function addDigit(digit) {
    // 防止重复触发
    if (isProcessingInput) {
        console.log('Input processing in progress, ignoring:', digit);
        return;
    }
    
    isProcessingInput = true;
    console.log('addDigit called with:', digit); // 调试信息
    
    const scoreInput = document.getElementById('score-input');
    const currentValue = scoreInput.value;
    
    // 直接添加按钮点击效果（不需要遍历所有按钮）
    let targetButton = null;
    if (digit === '.') {
        targetButton = document.querySelector('.key-btn.special[data-digit="."]');
    } else {
        targetButton = document.querySelector('.key-btn[data-digit="' + digit + '"]');
    }
    
    if (targetButton) {
        targetButton.classList.add('pressed');
        setTimeout(() => targetButton.classList.remove('pressed'), 150);
    }
    
    if (digit === '.') {
        // 如果已经有点号，不再添加
        if (currentValue.includes('.')) {
            isProcessingInput = false;
            return;
        }
        // 如果输入框为空，先添加0
        if (currentValue === '') {
            scoreInput.value = '0.';
            updateSelectedScore('0.');
        }
        // 如果已经有两位小数，不允许再添加点号
        else if (currentValue.split('.')[1] && currentValue.split('.')[1].length >= 2) {
            isProcessingInput = false;
            return;
        }
        else {
            scoreInput.value = currentValue + '.';
            updateSelectedScore(scoreInput.value);
        }
    } else {
        // 添加数字
        if (currentValue === '0') {
            // 如果当前是0，替换为新数字
            scoreInput.value = digit;
        } else {
            // 检查是否超过最大长度
            if (currentValue.length >= 6) {
                isProcessingInput = false;
                return;
            }
            
            // 如果有点号，检查小数位数
            if (currentValue.includes('.')) {
                const parts = currentValue.split('.');
                if (parts[1] && parts[1].length >= 2) {
                    isProcessingInput = false;
                    return; // 小数位已达两位
                }
            }
            
            scoreInput.value = currentValue + digit;
        }
        updateSelectedScore(scoreInput.value);
    }
    
    validateAndUpdateSubmitButton();
    
    // 添加输入框闪烁效果
    scoreInput.style.transform = 'scale(1.05)';
    setTimeout(() => {
        scoreInput.style.transform = 'scale(1)';
    }, 100);
    
    // 重置处理标志
    setTimeout(() => {
        isProcessingInput = false;
    }, 50);
}

// 更新选中的分数
function updateSelectedScore(scoreString) {
    if (scoreString === '' || scoreString === '-' || scoreString === '0.') {
        selectedScore = null;
        document.getElementById('selected-score').textContent = '-';
    } else {
        selectedScore = parseFloat(scoreString);
        document.getElementById('selected-score').textContent = scoreString;
    }
}

// 清除分数输入
function clearScore() {
    console.log('clearScore called'); // 调试信息
    
    const scoreInput = document.getElementById('score-input');
    scoreInput.value = '';
    selectedScore = null;
    document.getElementById('selected-score').textContent = '-';
    document.getElementById('submit-btn').disabled = true;
    
    // 只处理清除按钮一次
    const clearBtn = document.querySelector('.key-btn.special.danger');
    if (clearBtn) {
        clearBtn.classList.add('pressed');
        setTimeout(() => clearBtn.classList.remove('pressed'), 200);
    }
}

// 验证分数并更新提交按钮状态
function validateAndUpdateSubmitButton() {
    const submitBtn = document.getElementById('submit-btn');
    const scoreInput = document.getElementById('score-input');
    const scoreValue = scoreInput.value;
    
    if (scoreValue === '') {
        submitBtn.disabled = true;
        return;
    }
    
    const score = parseFloat(scoreValue);
    
    // 验证分数范围
    if (isNaN(score) || score < 0 || score > 100) {
        submitBtn.disabled = true;
        scoreInput.style.borderColor = '#ff4444';
    } else {
        submitBtn.disabled = false;
        scoreInput.style.borderColor = '#ddd';
    }
}

// 提交分数
function submitScore() {
    if (!currentJudge) {
        alert('请先登录');
        return;
    }
    
    if (!currentCompetitor) {
        alert('当前没有正在评分的选手');
        return;
    }
    
    const scoreInput = document.getElementById('score-input');
    const scoreValue = scoreInput.value;
    
    if (scoreValue === '' || scoreValue === '0.' || scoreValue === '-') {
        alert('请输入有效分数');
        return;
    }
    
    const score = parseFloat(scoreValue);
    if (isNaN(score) || score < 0 || score > 100) {
        alert('请输入0-100之间的有效分数');
        return;
    }
    
    // 保留两位小数
    const formattedScore = Math.round(score * 100) / 100;
    
    fetch('../api/submit_score.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            competitor_id: currentCompetitor.id,
            judge_id: currentJudge.id,
            score: formattedScore
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert('分数提交成功: ' + formattedScore + '分');
            clearScore();
        } else {
            alert('提交失败: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('提交失败，请检查网络连接');
    });
}

// 检查当前选手
function checkCurrentCompetitor() {
    if (!currentJudge) return;
    
    fetch('../api/get_current_competitor.php')
    .then(response => response.json())
    .then(data => {
        const competitorNumberElement = document.getElementById('competitor-number');
        
        if (data.success) {
            // 检查是否是新的选手
            const isNewCompetitor = !currentCompetitor || 
                currentCompetitor.id !== data.competitor.id;
            
            currentCompetitor = data.competitor;
            competitorNumberElement.textContent = data.competitor.competitor_number;
            competitorNumberElement.className = 'competitor-number active';
            
            // 如果是新的选手，清除之前的分数选择
            if (isNewCompetitor) {
                clearScore();
                // 重新初始化虚拟键盘
                console.log('Re-initializing virtual keyboard...');
                setTimeout(initializeVirtualKeyboard, 100);
            }
        } else {
            currentCompetitor = null;
            competitorNumberElement.textContent = '等待推送...';
            competitorNumberElement.className = 'competitor-number';
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}