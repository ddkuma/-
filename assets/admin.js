let currentCompetitor = null;
let pollingInterval = null;

// 清屏功能
async function clearDisplay() {
    if (!confirm('确定要清屏吗？这将清除数据大屏上的选手信息和评分数据。')) {
        return;
    }
    
    try {
        // 使用complete_scoring.php的清屏功能
        const response = await fetch('../api/complete_scoring.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ action: 'clear' })
        });
        
        const result = await response.json();
        
        if (result.success) {
            alert(`清屏成功！${result.message}`);
            
            // 清屏成功后刷新页面状态
            refreshRealTimeScores();
            updateJudgeStatus();
        } else {
            alert(`清屏失败：${result.message}`);
        }
    } catch (error) {
        console.error('清屏请求失败:', error);
        alert('清屏请求失败，请检查网络连接。');
    }
}

// 导出CSV功能
function exportScoresToCSV() {
    // 禁用按钮防止重复点击
    const exportBtn = document.querySelector('.export-csv-btn');
    const originalText = exportBtn.innerHTML;
    exportBtn.innerHTML = '⏳ 导出中...';
    exportBtn.disabled = true;
    
    // 创建隐藏的form来下载CSV
    const form = document.createElement('form');
    form.method = 'GET';
    form.action = '../api/push_competitor.php';
    form.style.display = 'none';
    
    // 添加隐藏输入字段
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'csv_export';
    input.value = '1';
    form.appendChild(input);
    
    // 添加到页面并提交
    document.body.appendChild(form);
    form.submit();
    
    // 清理
    setTimeout(() => {
        document.body.removeChild(form);
        
        // 恢复按钮状态
        exportBtn.innerHTML = originalText;
        exportBtn.disabled = false;
        
        alert('✅ CSV导出完成！\n导出时间: ' + new Date().toLocaleString());
    }, 1000);
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    testApiConnection();
    updateJudgeStatus();
    loadCompetitors();
    
    // 启动选手打分实时显示
    refreshRealTimeScores();
    startRealTimeRefresh();
    
    // 提高评委状态更新频率，实现近实时同步
    setInterval(updateJudgeStatus, 2000); // 改为每2秒更新一次
});

// 测试API连接
function testApiConnection() {
    console.log('开始测试API连接...');
    
    fetch('../api/get_scores.php?completed=1')
    .then(response => {
        console.log('API连接测试响应状态:', response.status, response.statusText);
        return response.json();
    })
    .then(data => {
        console.log('API连接测试响应数据:', data);
        if (data.success) {
            console.log('✅ API连接正常');
        } else {
            console.warn('⚠️ API返回错误:', data.message);
        }
    })
    .catch(error => {
        console.error('❌ API连接失败:', error);
        // 在页面上显示API连接失败提示
        const scoreDisplay = document.getElementById('score-display');
        if (scoreDisplay && scoreDisplay.innerHTML.includes('暂无评分数据')) {
            scoreDisplay.innerHTML = `
                <div class="api-warning">
                    <h4>⚠️ API连接测试失败</h4>
                    <p>无法连接到评分服务器，请检查网络连接和服务器状态</p>
                    <p>错误信息: ${error.message}</p>
                    <button onclick="testApiConnection()" class="retry-btn">重新测试</button>
                </div>
            `;
        }
    });
}

// 推送选手
function pushCompetitor(competitorNumber) {
    // 如果没有提供选手编号，尝试从输入框获取
    if (!competitorNumber) {
        const competitorInput = document.getElementById('competitor-input');
        competitorNumber = competitorInput.value.trim();
        
        if (!competitorNumber) {
            alert('请输入选手编号');
            return;
        }
    }
    
    // 处理选手编号，根据格式判断赛道
    // 3位数字格式(如001)视为就业赛道，2位数字格式(如01)视为成长赛道
    // 这里保持原样，因为数据库中存储的就是完整编号，我们直接使用输入的编号进行查询
    
    fetch('../api/push_competitor.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            competitor_number: competitorNumber
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert(data.message);
            // 只有从输入框获取编号时才清空输入框
            const competitorInput = document.getElementById('competitor-input');
            if (competitorInput && !arguments.length) {
                competitorInput.value = '';
            }
            loadCurrentCompetitor();
            loadCompetitors();
        } else {
            alert('推送失败: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('推送失败，请检查网络连接');
    });
}

// 完成评分
function completeScoring(competitorNumber) {
    // 如果没有提供选手编号，尝试使用当前选手
    if (!competitorNumber && !currentCompetitor) {
        alert('当前没有正在评分的选手');
        return;
    }
    
    // 确定要结束评分的选手编号
    const targetNumber = competitorNumber || currentCompetitor.competitor_number;
    
    if (confirm(`确认完成选手 ${targetNumber} 的评分？`)) {
        // 将指定选手状态设置为已完成
        fetch('../api/complete_scoring.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                competitor_number: targetNumber
            })
        })
        .then(response => response.json())
        .then(data => {
            alert(`选手 ${targetNumber} 评分已完成`);
            loadCurrentCompetitor();
            refreshRealTimeScores();
            loadCompetitors();
        })
        .catch(error => {
            console.error('Error:', error);
            alert('操作失败，请检查网络连接');
        });
    }
}

// 加载当前选手
function loadCurrentCompetitor() {
    fetch('../api/get_current_competitor.php')
    .then(response => response.json())
    .then(data => {
        const competitorDisplay = document.getElementById('competitor-display');
        
        if (data.success) {
            currentCompetitor = data.competitor;
            competitorDisplay.textContent = data.competitor.competitor_number;
            competitorDisplay.className = 'competitor-display active';
        } else {
            currentCompetitor = null;
            competitorDisplay.textContent = '暂无选手';
            competitorDisplay.className = 'competitor-display';
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

// 存储上一次的实时评分数据，用于比较变化
let previousRealTimeScoresData = null;
let realTimeRefreshInProgress = false;
let realTimeInterval = null;

// 选手打分实时显示
function refreshRealTimeScores() {
    // 避免并发刷新
    if (realTimeRefreshInProgress) return;
    realTimeRefreshInProgress = true;
    
    console.log('开始刷新实时打分情况...');
    const scoreDisplay = document.getElementById('score-display');
    
    // 只在首次加载时显示加载状态
    const isFirstLoad = !previousRealTimeScoresData;
    if (isFirstLoad) {
        scoreDisplay.innerHTML = '<div class="loading">🔄 正在获取实时打分情况...</div>';
    }
    
    // 获取当前正在评分的选手
    fetch('../api/get_current_competitor.php')
    .then(response => response.json())
    .then(data => {
        if (!data.success) {
            // 没有正在评分的选手
            scoreDisplay.innerHTML = `
                <div class="no-scoring">
                    <h4>📝 当前没有正在评分的选手</h4>
                    <p>请先推送选手开始评分</p>
                    <div class="actions">
                        <button onclick="loadCompetitors()" class="btn-primary">查看所有选手</button>
                        <button onclick="refreshRealTimeScores()" class="btn-secondary">🔄 刷新</button>
                    </div>
                </div>
            `;
            realTimeRefreshInProgress = false;
            return;
        }
        
        const competitor = data.competitor;
        
        // 获取该选手的所有评委打分情况
        fetch(`../api/get_scores.php?competitor_id=${competitor.id}`)
        .then(response => response.json())
        .then(scoreData => {
            // 获取所有评委状态
            return fetch('../api/get_judge_status.php')
                .then(response => response.json())
                .then(judgeData => {
                    return { scoreData, judgeData };
                });
        })
        .then(({ scoreData, judgeData }) => {
            // 比较数据是否变化
            const dataChanged = !previousRealTimeScoresData || 
                               JSON.stringify({ scoreData, judgeData }) !== JSON.stringify(previousRealTimeScoresData);
            
            // 如果数据没有变化且不是首次加载，直接结束
            if (!dataChanged && previousRealTimeScoresData) {
                console.log('实时评分数据没有变化，跳过更新');
                realTimeRefreshInProgress = false;
                return;
            }
            
            // 更新存储的上一次数据
            previousRealTimeScoresData = { scoreData, judgeData };
            
            // 创建临时容器，减少DOM重绘
            const tempContainer = document.createElement('div');
            
            let html = `
                <div class="score-section">
                    <h4>📊 选手打分实时显示</h4>
                    <div class="current-scoring-competitor">
                        <div class="competitor-card">
                            <div class="competitor-header">
                                <h5>🎯 选手 ${competitor.competitor_number}</h5>
                                <span class="scoring-status">正在评分中...</span>
                            </div>
            `;
            
            // 渲染评委打分状态
            const statusHtml = renderJudgeScoringStatus(competitor, scoreData, judgeData);
            html += `<div class="judge-scoring-status">${statusHtml}</div>`;
            
            html += `
                            <div class="competitor-actions">
                                <button onclick="viewDetailedScores(${competitor.id}, '${competitor.competitor_number}')" class="detail-button">
                                    查看详细评分
                                </button>
                                <span class="scoring-time">开始时间: ${new Date(competitor.created_at).toLocaleTimeString()}</span>
                            </div>
                        </div>
                    </div>
                    <div class="score-actions">
                        <button onclick="refreshRealTimeScores()" class="btn-secondary">🔄 刷新</button>
                    </div>
                </div>
            `;
            
            // 使用临时容器一次性更新DOM
            tempContainer.innerHTML = html;
            scoreDisplay.innerHTML = '';
            scoreDisplay.appendChild(tempContainer.firstElementChild);
            
            // 标记刷新完成
            realTimeRefreshInProgress = false;
        })
        .catch(error => {
            console.error('获取数据错误:', error);
            scoreDisplay.innerHTML = `
                <div class="error-message">
                    <h4>❌ 获取实时评分数据失败</h4>
                    <p>网络错误: ${error.message}</p>
                    <p>请检查网络连接和服务器状态</p>
                    <button onclick="refreshRealTimeScores()" class="retry-btn">重试</button>
                </div>
            `;
            realTimeRefreshInProgress = false;
        });
    })
    .catch(error => {
        console.error('获取当前选手错误:', error);
        scoreDisplay.innerHTML = `
            <div class="error-message">
                <h4>❌ 获取当前选手失败</h4>
                <p>网络错误: ${error.message}</p>
                <p>请检查网络连接和服务器状态</p>
                <button onclick="refreshRealTimeScores()" class="retry-btn">重试</button>
            </div>
        `;
        realTimeRefreshInProgress = false;
    });
}

// 渲染评委打分状态
function renderJudgeScoringStatus(competitor, scoreData, judgeData) {
    const scoredScores = {};
    
    if (scoreData.success && scoreData.scores) {
        scoreData.scores.forEach(s => {
            scoredScores[s.judge_name] = s.score;
        });
    }
    
    let statusHtml = '<div class="judge-list">';
    
    if (judgeData.success && judgeData.judges) {
        judgeData.judges.forEach(judge => {
            const hasScored = scoredScores.hasOwnProperty(judge.judge_name);
            const score = hasScored ? scoredScores[judge.judge_name] : null;
            const status = judge.status === 'online' ? '在线' : '离线';
            const statusClass = hasScored ? 'scored' : (judge.status === 'online' ? 'online' : 'offline');
            const statusIcon = hasScored ? '✅' : (judge.status === 'online' ? '🔴' : '⚫');
            
            statusHtml += `
                <div class="judge-item ${statusClass}">
                    <div class="judge-info">
                        <span class="judge-name">${judge.judge_name}</span>
                        <span class="judge-status">${statusIcon} ${status}</span>
                    </div>
                    <div class="judge-score">
                        ${hasScored ? `<span class="score-value">${score}分</span>` : `<span class="no-score">未打分</span>`}
                    </div>
                </div>
            `;
        });
    }
    
    statusHtml += '</div>';
    
    // 统计信息
    const scoredCount = Object.keys(scoredScores).length;
    const totalCount = judgeData.success && judgeData.judges ? judgeData.judges.length : 0;
    const progress = totalCount > 0 ? Math.round((scoredCount / totalCount) * 100) : 0;
    
    statusHtml += `
        <div class="scoring-progress">
            <div class="progress-info">
                <span>评分进度: ${scoredCount}/${totalCount} (${progress}%)</span>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${progress}%;"></div>
                </div>
            </div>
        </div>
    `;
    
    return statusHtml;
}

// 启动实时刷新
function startRealTimeRefresh() {
    if (realTimeInterval) {
        clearInterval(realTimeInterval);
    }
    
    // 每3秒自动刷新一次
    realTimeInterval = setInterval(() => {
        refreshRealTimeScores();
    }, 3000);
}

// 停止实时刷新
function stopRealTimeRefresh() {
    if (realTimeInterval) {
        clearInterval(realTimeInterval);
        realTimeInterval = null;
    }
}

// 显示所有已完成选手的评分功能已移除

// 加载选手列表
function loadCompetitors() {
    fetch('../api/get_competitors.php')
    .then(response => response.json())
    .then(data => {
        const competitorList = document.getElementById('competitor-list');
        
        if (data.success && data.competitors.length > 0) {
            // 统计各状态选手数量
            const stats = {
                total: data.competitors.length,
                waiting: data.competitors.filter(c => c.status === 'waiting').length,
                scoring: data.competitors.filter(c => c.status === 'scoring').length,
                completed: data.competitors.filter(c => c.status === 'completed').length
            };
            
            let html = `
                <div class="competitor-stats-summary">
                    <h4>📊 选手统计</h4>
                    <div class="stats-grid">
                        <div class="stat-card">
                            <span class="stat-label">总计</span>
                            <span class="stat-value">${stats.total}</span>
                            <span class="stat-unit">位选手</span>
                        </div>
                        <div class="stat-card waiting">
                            <span class="stat-icon">⏳</span>
                            <span class="stat-label">等待中</span>
                            <span class="stat-value">${stats.waiting}</span>
                        </div>
                        <div class="stat-card scoring">
                            <span class="stat-icon">🔄</span>
                            <span class="stat-label">评分中</span>
                            <span class="stat-value">${stats.scoring}</span>
                        </div>
                        <div class="stat-card completed">
                            <span class="stat-icon">✅</span>
                            <span class="stat-label">已完成</span>
                            <span class="stat-value">${stats.completed}</span>
                        </div>
                    </div>
                </div>
                <div class="competitor-list-items">
            `;
            
            // 按状态排序：scoring > waiting > completed
            const sortedCompetitors = [...data.competitors].sort((a, b) => {
                const order = { 'scoring': 1, 'waiting': 2, 'completed': 3 };
                return order[a.status] - order[b.status];
            });
            
            sortedCompetitors.forEach(comp => {
                const statusClass = comp.status === 'scoring' ? 'scoring' : 
                                  comp.status === 'completed' ? 'completed' : 'waiting';
                const statusIcon = comp.status === 'scoring' ? '🔄' : 
                                 comp.status === 'completed' ? '✅' : '⏳';
                
                html += `<div class="competitor-item ${statusClass}" data-competitor-id="${comp.id}" data-competitor-number="${comp.competitor_number}" data-status="${comp.status}">
                    <div class="competitor-basic">
                        <span class="competitor-number">选手 ${comp.competitor_number}</span>
                        <span class="status">${statusIcon} ${getStatusText(comp.status)}</span>
                    </div>
                    <div class="competitor-meta">
                        <span class="create-time">创建时间: ${new Date(comp.created_at).toLocaleString()}</span>
                        ${comp.status !== 'waiting' ? `<span class="update-time">更新时间: ${new Date(comp.updated_at).toLocaleString()}</span>` : ''}
                    </div>
                    <div class="competitor-actions">
                        ${comp.status === 'waiting' ? '<span class="action-hint">点击推送</span>' : ''}
                        ${comp.status === 'scoring' ? '<span class="action-hint">点击结束评分</span>' : ''}
                        ${comp.status === 'completed' ? '<span class="action-hint">点击查看详情</span>' : ''}
                    </div>
                </div>`;
            });
            
            html += '</div>';
            
            // 如果有正在评分的选手，显示提示
            if (stats.scoring > 0) {
                html += `
                    <div class="scoring-notice">
                        <h4>🔄 当前评分状态</h4>
                        <p>有 ${stats.scoring} 位选手正在评分中，请等待所有评委完成打分</p>
                    </div>
                `;
            }
            
            competitorList.innerHTML = html;
            
            // 添加选手卡片点击事件
            document.querySelectorAll('.competitor-item').forEach(item => {
                item.addEventListener('click', function() {
                    const competitorNumber = this.dataset.competitorNumber;
                    const currentStatus = this.dataset.status;
                    
                    if (currentStatus === 'waiting') {
                        // 推送选手
                        if (confirm(`确认推送选手 ${competitorNumber} 到评委端吗？`)) {
                            pushCompetitor(competitorNumber);
                        }
                    } else if (currentStatus === 'scoring') {
                        // 结束评分
                        if (confirm(`确认结束选手 ${competitorNumber} 的评分吗？`)) {
                            completeScoring(competitorNumber);
                        }
                    } else if (currentStatus === 'completed') {
                        // 查看详情（可以扩展为显示评分详情）
                        alert(`选手 ${competitorNumber} 已完成评分。\n点击确定刷新页面查看最新评分结果。`);
                        refreshRealTimeScores();
                    }
                });
            });
        } else {
            competitorList.innerHTML = '<div class="no-data">暂无选手数据</div>';
        }
    })
    .catch(error => {
        console.error('Error:', error);
        document.getElementById('competitor-list').innerHTML = `
            <div class="error-message">
                <h4>❌ 加载失败</h4>
                <p>网络错误: ${error.message}</p>
                <button onclick="loadCompetitors()" class="retry-btn">重试</button>
            </div>
        `;
    });
}

// 获取状态文本
function getStatusText(status) {
    const statusMap = {
        'waiting': '等待中',
        'scoring': '评分中',
        'completed': '已完成'
    };
    return statusMap[status] || status;
}

// 存储上一次的评委状态，用于检测变化
let previousJudgeStatus = null;
let judgeStatusUpdateInProgress = false;

// 格式化时间差显示
function formatTimeDiff(seconds) {
    if (seconds < 60) {
        return `${seconds}秒前`;
    } else if (seconds < 3600) {
        return `${Math.floor(seconds / 60)}分钟前`;
    } else {
        return `${Math.floor(seconds / 3600)}小时前`;
    }
}

// 更新评委状态
function updateJudgeStatus() {
    // 避免并发更新
    if (judgeStatusUpdateInProgress) return;
    judgeStatusUpdateInProgress = true;
    
    fetch('../api/get_judge_status.php')
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            let onlineCount = 0;
            let totalCount = data.judges.length;
            
            // 如果是首次更新，初始化状态
            if (!previousJudgeStatus) {
                previousJudgeStatus = {};
                data.judges.forEach(judge => {
                    previousJudgeStatus[judge.judge_name] = judge.status;
                });
            }
            
            data.judges.forEach(judge => {
                const statusElement = document.querySelector(`[data-judge="${judge.judge_name}"]`);
                if (statusElement) {
                    // 根据不活动时间确定更精确的状态级别
                    let displayStatus = judge.status;
                    let statusText = judge.status === 'online' ? '在线' : '离线';
                    let statusIcon = judge.status === 'online' ? '🟢' : '🔴';
                    let statusClass = judge.status;
                    
                    // 即使数据库状态是online，也要根据不活动时间显示更精确的状态
                    if (judge.status === 'online') {
                        if (judge.inactive_seconds > 5) {
                            // 离开状态
                            displayStatus = 'away';
                            statusText = '离开';
                            statusIcon = '🟠';
                            statusClass = 'away';
                        } else {
                            onlineCount++;
                        }
                    }
                    
                    // 检查状态是否变化（使用显示状态进行比较）
                    const statusChanged = previousJudgeStatus[judge.judge_name] !== displayStatus;
                    
                    // 获取格式化的不活动时间文本
                    const inactiveText = judge.inactive_text || formatTimeDiff(judge.inactive_seconds || 0);
                    
                    // 使用新的状态显示格式，包含状态点和最后活动时间
                    statusElement.innerHTML = `
                        <span class="judge-status-dot ${statusClass}"></span>
                        <span class="judge-name">${judge.judge_name}</span>
                        <span class="judge-status">${statusIcon} ${statusText}</span>
                        <span class="judge-status-time">${inactiveText}</span>
                    `;
                    
                    // 移除旧类名并添加新类名
                    statusElement.classList.remove('online', 'offline', 'away');
                    statusElement.classList.add(statusClass);
                    statusElement.classList.add('judge-status-item');
                    
                    // 添加悬停效果，显示更多信息
                    statusElement.title = `最后活动时间: ${judge.last_active_readable || '未知'}\n不活动时间: ${judge.inactive_seconds || 0}秒`;
                    
                    // 如果状态变化，添加动画效果
                    if (statusChanged) {
                        statusElement.classList.add('status-changed');
                        setTimeout(() => {
                            statusElement.classList.remove('status-changed');
                        }, 1000);
                    }
                    
                    // 更新存储的状态
                    previousJudgeStatus[judge.judge_name] = displayStatus;
                }
            });
            
            // 更新评委在线统计信息
            updateJudgeStatusSummary(onlineCount, totalCount);
        }
    })
    .catch(error => {
        console.error('更新评委状态失败:', error);
        // 显示错误状态
        const judgeElements = document.querySelectorAll('[data-judge]');
        judgeElements.forEach(element => {
            element.innerHTML = `
                <span class="judge-status-dot offline"></span>
                <span class="judge-name">${element.dataset.judge}</span>
                <span class="judge-status">🔴 未知</span>
                <span class="judge-status-time">连接失败</span>
            `;
            element.classList.remove('online', 'offline', 'away');
            element.classList.add('offline', 'judge-status-item');
        });
    })
    .finally(() => {
        // 标记更新完成
        judgeStatusUpdateInProgress = false;
    });
}

// 更新评委状态摘要信息
function updateJudgeStatusSummary(onlineCount, totalCount) {
    const statusHeader = document.querySelector('#judge-status h3');
    if (statusHeader) {
        statusHeader.textContent = `评委在线状态 (${onlineCount}/${totalCount} 在线)`;
    }
    
    // 如果有统计区域，更新统计信息
    const judgeStatsElement = document.querySelector('.judge-status-summary');
    if (judgeStatsElement) {
        judgeStatsElement.textContent = `在线: ${onlineCount} | 离线: ${totalCount - onlineCount}`;
    }
}

// 加载已完成选手的评分
function loadCompletedScores() {
    console.log('开始加载已完成选手评分...');
    const completedScoresList = document.getElementById('completed-scores-list');
    completedScoresList.innerHTML = '<div class="loading">🔄 正在加载已完成选手评分...</div>';
    
    // 获取已完成评分的选手列表
    fetch('../api/get_scores.php?completed=1')
    .then(response => {
        console.log('loadCompletedScores API响应状态:', response.status, response.statusText);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
    })
    .then(data => {
        console.log('loadCompletedScores 获取响应:', data);
        
        if (!data.success) {
            console.error('API返回错误:', data.message);
            completedScoresList.innerHTML = `
                <div class="error-message">
                    <h4>❌ 获取数据失败</h4>
                    <p>错误信息: ${data.message}</p>
                    <p>请检查网络连接和服务器状态</p>
                    <button onclick="loadCompletedScores()" class="retry-btn">重试</button>
                </div>
            `;
            return;
        }
        
        if (!data.completed_competitors || data.completed_competitors.length === 0) {
            completedScoresList.innerHTML = `
                <div class="no-data">
                    <h4>📝 暂无已完成的选手评分</h4>
                    <p>请先推送选手并让评委完成打分</p>
                    <div class="actions">
                        <button onclick="loadCompetitors()" class="btn-primary">查看所有选手</button>
                        <button onclick="loadCompletedScores()" class="btn-secondary">🔄 刷新</button>
                    </div>
                </div>
            `;
            return;
        }
        
        console.log(`找到 ${data.completed_competitors.length} 个已完成评分的选手`);
        
        let html = '';
        data.completed_competitors.forEach((competitor, index) => {
            const finalScore = competitor.average_score !== null ? parseFloat(competitor.average_score).toFixed(2) : 'N/A';
            const maxScore = competitor.max_score !== null ? parseFloat(competitor.max_score).toFixed(2) : 'N/A';
            const minScore = competitor.min_score !== null ? parseFloat(competitor.min_score).toFixed(2) : 'N/A';
            
            html += `
                <div class="competitor-score-item" data-competitor="${competitor.id}">
                    <div class="competitor-header">
                        <h3>选手 ${competitor.competitor_number}</h3>
                        <span class="score-count">${competitor.score_count}位评委</span>
                    </div>
                    <div class="score-summary">
                        <div class="score-item">
                            <span class="label">最终得分:</span>
                            <span class="value">${competitor.average_score !== null ? parseFloat(competitor.average_score).toFixed(2) : 'N/A'}分</span>
                        </div>
                        <div class="score-item">
                            <span class="label">最高分:</span>
                            <span class="value">${competitor.max_score !== null ? parseFloat(competitor.max_score).toFixed(2) : 'N/A'}分</span>
                        </div>
                        <div class="score-item">
                            <span class="label">最低分:</span>
                            <span class="value">${competitor.min_score !== null ? parseFloat(competitor.min_score).toFixed(2) : 'N/A'}分</span>
                        </div>
                    </div>
                    <div class="competitor-actions">
                        <button onclick="viewDetailedScores(${competitor.id}, '${competitor.competitor_number}')" class="detail-button">
                            查看详细评分
                        </button>
                    </div>
                </div>
            `;
        });
        
        html += `
            <div class="completed-scores-footer">
                <div class="stats-summary">
                    <p>共 ${data.completed_competitors.length} 位选手已完成评分</p>
                </div>
                <div class="actions">
                    <button onclick="loadCompletedScores()" class="btn-secondary">🔄 刷新</button>
                </div>
            </div>
        `;
        
        completedScoresList.innerHTML = html;
    })
    .catch(error => {
        console.error('loadCompletedScores获取错误:', error);
        completedScoresList.innerHTML = `
            <div class="error-message">
                <h4>❌ 加载失败</h4>
                <p>网络错误: ${error.message}</p>
                <p>请检查网络连接和服务器状态</p>
                <div class="debug-info">
                    <details>
                        <summary>调试信息</summary>
                        <p>尝试访问: ../api/get_scores.php?completed=1</p>
                        <p>错误类型: ${error.name}</p>
                        <p>错误消息: ${error.message}</p>
                    </details>
                </div>
                <button onclick="loadCompletedScores()" class="retry-btn">重试</button>
            </div>
        `;
    });
}




// 关闭详细评分模态框
function closeDetailedScoresModal() {
    const modal = document.getElementById('detailed-scores-modal');
    if (modal) {
        modal.remove();
    }
}

// 查看详细评分
function viewDetailedScores(competitorId, competitorNumber) {
    fetch(`../api/get_scores.php?competitor_id=${competitorId}`)
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showDetailedScoresModal(data, competitorNumber);
        } else {
            alert('获取详细评分失败: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('获取详细评分失败，请检查网络连接');
    });
}

// 显示详细评分模态框
function showDetailedScoresModal(data, competitorNumber) {
    // 关闭之前的模态框
    closeDetailedScoresModal();
    
    const modalHtml = `
        <div id="detailed-scores-modal" class="modal">
            <div class="modal-content">
                <div class="modal-header">
                    <h3>选手 ${competitorNumber} - 详细评分</h3>
                    <button onclick="closeDetailedScoresModal()" class="close-btn">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="score-summary">
                        <h4>评分摘要</h4>
                        <div class="summary-stats">
                            <div class="stat-item">
                                <span class="stat-label">评委数量:</span>
                                <span class="stat-value">${data.scores.length}人</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-label">最终得分:</span>
                                <span class="stat-value">${data.average_score !== null ? parseFloat(data.average_score).toFixed(2) : 'N/A'}分</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-label">最高分:</span>
                                <span class="stat-value">${data.max_score !== null ? parseFloat(data.max_score).toFixed(2) : 'N/A'}分</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-label">最低分:</span>
                                <span class="stat-value">${data.min_score !== null ? parseFloat(data.min_score).toFixed(2) : 'N/A'}分</span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="scores-list">
                        <h4>评委评分详情</h4>
                        ${data.scores.map((score, index) => `
                            <div class="score-item">
                                <div class="judge-info">
                                    <span class="judge-name">${score.judge_name}</span>
                                    <span class="score-value">${score.score}分</span>
                                </div>
                                <div class="rank-info">第${index + 1}名</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                <div class="modal-footer">
                    <button onclick="exportDetailedScores(${data.competitor_id})" class="btn-secondary">导出详细报告</button>
                    <button onclick="closeDetailedScoresModal()" class="btn-primary">关闭</button>
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

// 加载评委活动分析
function loadJudgeActivityAnalysis() {
    // 获取评委统计信息
    fetch('../api/get_scores.php?statistics=1')
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            displayJudgeActivity(data.judge_stats);
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

// 显示评委活动
function displayJudgeActivity(judgeStats) {
    const judgeActivity = document.getElementById('judge-activity');
    
    let html = '<div class="judge-activity-grid">';
    judgeStats.forEach(judge => {
        const activityLevel = judge.score_count > 0 ? 
            (judge.score_count >= 10 ? 'high' : 
             judge.score_count >= 5 ? 'medium' : 'low') : 'none';
        
        html += `
            <div class="judge-activity-item ${activityLevel}">
                <div class="judge-name">${judge.judge_name}</div>
                <div class="activity-stats">
                    <span>评分次数: ${judge.score_count}</span>
                </div>
                <div class="activity-bar">
                    <div class="activity-fill" style="width: ${Math.min(judge.score_count * 10, 100)}%;"></div>
                </div>
            </div>
        `;
    });
    html += '</div>';
    
    judgeActivity.innerHTML = html;
}

// 导出统计报告
function exportStatistics() {
    // 使用现有API导出功能
    fetch('../api/push_competitor.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'export=scores'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            downloadExportFile(data.export_data);
        } else {
            alert('导出失败: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('导出失败，请检查网络连接');
    });
}

// 下载导出文件
function downloadExportFile(exportData) {
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `评分统计报告_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    URL.revokeObjectURL(url);
}

// 导出详细评分报告
function exportDetailedScores(competitorId) {
    fetch(`../api/get_scores.php?competitor_id=${competitorId}`)
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            const exportData = {
                competitor_number: data.competitor_number,
                export_time: new Date().toISOString(),
                scores: data.scores,
                statistics: {
                    adjusted_average: data.average_score,
                    all_scores: data.all_scores
                }
            };
            
            const dataStr = JSON.stringify(exportData, null, 2);
            const dataBlob = new Blob([dataStr], {type: 'application/json'});
            const url = URL.createObjectURL(dataBlob);
            
            const link = document.createElement('a');
            link.href = url;
            link.download = `选手${data.competitor_number}_详细评分报告_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            URL.revokeObjectURL(url);
        }
    });
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    updateJudgeStatus();
    loadCurrentCompetitor();
    loadCompetitors();
    
    // 每5秒更新一次评委状态
    setInterval(updateJudgeStatus, 5000);
});

// ==================== 评分统计分析模块 ====================

let statisticsViewMode = 'table'; // 'table' 或 'chart'

// 加载评分统计分析
function loadScoreStatistics() {
    // 使用现有的API获取统计信息
    fetch('../api/get_scores.php?completed=1')
    .then(response => response.json())
    .then(data => {
        const statisticsContent = document.getElementById('statistics-content');
        
        if (data.success && data.completed_competitors.length > 0) {
            // 更新概览信息
            updateStatisticsOverview(data.completed_competitors);
            
            // 显示详细统计
            displayStatisticsDetails(data.completed_competitors);
            
            // 加载评委活动分析
            loadJudgeActivityAnalysis();
        } else {
            statisticsContent.innerHTML = '<div class="no-data">暂无已完成的评分数据</div>';
            updateStatisticsOverview([]);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        document.getElementById('statistics-content').innerHTML = '<div class="no-data">加载统计失败</div>';
    });
}

// 更新统计概览
function updateStatisticsOverview(completedCompetitors) {
    const totalCompleted = completedCompetitors.length;
    let totalScores = 0;
    let totalAverage = 0;
    let highestScore = 0;
    let lowestScore = 100;
    
    completedCompetitors.forEach(comp => {
        totalScores += comp.score_count;
        if (comp.average_score !== null) {
            totalAverage += parseFloat(comp.average_score);
        }
        if (comp.max_score > highestScore) {
            highestScore = parseFloat(comp.max_score);
        }
        if (comp.min_score < lowestScore) {
            lowestScore = parseFloat(comp.min_score);
        }
    });
    
    const overallAverage = totalCompleted > 0 ? (totalAverage / totalCompleted).toFixed(2) : 0;
    
    document.getElementById('total-completed').textContent = totalCompleted;
    document.getElementById('total-scores').textContent = totalScores;
    document.getElementById('overall-average').textContent = overallAverage;
    document.getElementById('highest-score').textContent = highestScore.toFixed(2);
    document.getElementById('lowest-score').textContent = lowestScore.toFixed(2);
}

// 显示统计详情
function displayStatisticsDetails(competitors) {
    const statisticsContent = document.getElementById('statistics-content');
    
    let html = '';
    if (statisticsViewMode === 'table') {
        html = `
            <div class="statistics-table">
                <table class="stats-table">
                    <thead>
                        <tr>
                            <th>选手编号</th>
                            <th>评委数量</th>
                            <th>平均分</th>
                            <th>最高分</th>
                            <th>最低分</th>
                            <th>标准差</th>
                            <th>一致性</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        competitors.forEach(comp => {
            // 计算标准差和一致性
            const stddev = calculateStdDev(comp);
            const consistency = getConsistencyLevel(stddev);
            
            html += `
                <tr>
                    <td>${comp.competitor_number}</td>
                    <td>${comp.score_count}</td>
                    <td>${comp.average_score !== null ? parseFloat(comp.average_score).toFixed(2) : 'N/A'}</td>
                    <td>${comp.max_score !== null ? parseFloat(comp.max_score).toFixed(2) : 'N/A'}</td>
                    <td>${comp.min_score !== null ? parseFloat(comp.min_score).toFixed(2) : 'N/A'}</td>
                    <td>${stddev !== null ? parseFloat(stddev).toFixed(2) : 'N/A'}</td>
                    <td><span class="consistency-${consistency.level}">${consistency.text}</span></td>
                    <td>
                        <button onclick="viewDetailedScores(${comp.id}, '${comp.competitor_number}')" class="detail-btn">
                            查看详情
                        </button>
                    </td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    } else {
        // 图表视图模式
        html = `
            <div class="statistics-charts">
                <div class="chart-container">
                    <h4>选手得分分布图</h4>
                    <canvas id="scoreDistributionChart" width="400" height="200"></canvas>
                </div>
                <div class="chart-container">
                    <h4>评委评分统计</h4>
                    <canvas id="judgeScoreChart" width="400" height="200"></canvas>
                </div>
            </div>
        `;
    }
    
    statisticsContent.innerHTML = html;
    
    // 如果是图表模式，绘制图表
    if (statisticsViewMode === 'chart') {
        setTimeout(() => {
            drawScoreDistributionChart(competitors);
            drawJudgeScoreChart();
        }, 100);
    }
}

// 计算标准差
function calculateStdDev(competitor) {
    // 这里需要获取该选手的所有原始分数来计算标准差
    // 暂时返回估算值
    if (competitor.score_count >= 3 && competitor.average_score !== null) {
        const scoreRange = parseFloat(competitor.max_score) - parseFloat(competitor.min_score);
        return scoreRange * 0.3; // 简化的标准差估算
    }
    return null;
}

// 获取一致性等级
function getConsistencyLevel(stddev) {
    if (stddev === null) return { level: 'unknown', text: '未知' };
    if (stddev <= 2) return { level: 'high', text: '非常一致' };
    if (stddev <= 5) return { level: 'medium', text: '比较一致' };
    if (stddev <= 8) return { level: 'low', text: '一般' };
    return { level: 'poor', text: '分歧较大' };
}

// 切换统计视图
function toggleStatisticsView() {
    statisticsViewMode = statisticsViewMode === 'table' ? 'chart' : 'table';
    loadScoreStatistics(); // 重新加载以更新视图
}



// 加载评委活动分析
function loadJudgeActivityAnalysis() {
    // 获取评委统计信息
    fetch('../api/get_scores.php?statistics=1')
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            displayJudgeActivity(data.judge_stats);
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

// 显示评委活动
function displayJudgeActivity(judgeStats) {
    const judgeActivity = document.getElementById('judge-activity');
    
    let html = '<div class="judge-activity-grid">';
    judgeStats.forEach(judge => {
        const activityLevel = judge.score_count > 0 ? 
            (judge.score_count >= 10 ? 'high' : 
             judge.score_count >= 5 ? 'medium' : 'low') : 'none';
        
        html += `
            <div class="judge-activity-item ${activityLevel}">
                <div class="judge-name">${judge.judge_name}</div>
                <div class="activity-stats">
                    <span>评分次数: ${judge.score_count}</span>
                </div>
                <div class="activity-bar">
                    <div class="activity-fill" style="width: ${Math.min(judge.score_count * 10, 100)}%;"></div>
                </div>
            </div>
        `;
    });
    html += '</div>';
    
    judgeActivity.innerHTML = html;
}

// 导出统计报告
function exportStatistics() {
    // 使用现有API导出功能
    fetch('../api/push_competitor.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'export=scores'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            downloadExportFile(data.export_data);
        } else {
            alert('导出失败: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('导出失败，请检查网络连接');
    });
}

// 下载导出文件
function downloadExportFile(exportData) {
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `评分统计报告_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    URL.revokeObjectURL(url);
}

// 导出详细评分报告
function exportDetailedScores(competitorId) {
    fetch(`../api/get_scores.php?competitor_id=${competitorId}`)
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            const exportData = {
                competitor_number: data.competitor_number,
                export_time: new Date().toISOString(),
                scores: data.scores,
                statistics: {
                    adjusted_average: data.average_score,
                    all_scores: data.all_scores
                }
            };
            
            const dataStr = JSON.stringify(exportData, null, 2);
            const dataBlob = new Blob([dataStr], {type: 'application/json'});
            const url = URL.createObjectURL(dataBlob);
            
            const link = document.createElement('a');
            link.href = url;
            link.download = `选手${data.competitor_number}_详细评分报告_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            URL.revokeObjectURL(url);
        }
    });
}

// 绘制分数分布图表
function drawScoreDistributionChart(competitors) {
    const canvas = document.getElementById('scoreDistributionChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const scores = competitors.map(c => c.average_score).filter(s => s !== null);
    
    if (scores.length === 0) return;
    
    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 简化的柱状图
    const barWidth = canvas.width / scores.length;
    const maxScore = Math.max(...scores);
    const minScore = Math.min(...scores);
    
    scores.forEach((score, index) => {
        const barHeight = ((score - minScore) / (maxScore - minScore)) * (canvas.height - 40);
        const x = index * barWidth + 10;
        const y = canvas.height - barHeight - 20;
        
        ctx.fillStyle = `hsl(${120 + index * 30}, 70%, 50%)`;
        ctx.fillRect(x, y, barWidth - 5, barHeight);
        
        // 标签
        ctx.fillStyle = '#333';
        ctx.font = '10px Arial';
        ctx.fillText(score.toFixed(1), x, canvas.height - 5);
    });
}

// 绘制评委评分统计图表
function drawJudgeScoreChart() {
    const canvas = document.getElementById('judgeScoreChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 简化的饼图表示评委活跃度
    ctx.fillStyle = '#4CAF50';
    ctx.beginPath();
    ctx.arc(100, 100, 60, 0, 2 * Math.PI);
    ctx.fill();
    
    ctx.fillStyle = '#fff';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('评委', 100, 100);
    ctx.fillText('活跃度', 100, 115);
}