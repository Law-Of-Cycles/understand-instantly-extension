// ==================== Content Script 初始化 ====================

console.log('秒懂 Content Script 已加载到页面:', window.location.href);

// 确保脚本只初始化一次
if (!window.miaodongInitialized) {
  window.miaodongInitialized = true;
  console.log('初始化秒懂功能...');
  
  // 设置消息监听器
  setupMessageListener();
  
  console.log('秒懂功能初始化完成');
}

// ==================== 消息监听器设置 ====================

// 设置来自background script的消息监听器
function setupMessageListener() {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('Content script收到消息:', message);
    
    try {
      switch (message.action) {
        case "ping":
          // 响应background script的健康检查
          console.log('响应ping请求');
          sendResponse({ success: true, status: 'alive' });
          break;
          
        case "showExplanation":
          handleShowExplanation(message);
          sendResponse({ success: true });
          break;
          
        case "showError":
          handleShowError(message);
          sendResponse({ success: true });
          break;
          
        case "quickExplain":
          handleQuickExplain();
          sendResponse({ success: true });
          break;
          
        default:
          console.warn('未知的消息类型:', message.action);
          sendResponse({ success: false, error: '未知的消息类型' });
      }
    } catch (error) {
      console.error('处理消息时发生错误:', error);
      sendResponse({ success: false, error: error.message });
    }
    
    // 返回true以保持消息通道开放
    return true;
  });
  
  console.log('消息监听器设置完成');
}

// ==================== 解释结果显示处理 ====================

// 处理显示解释结果的请求
function handleShowExplanation(message) {
  const { text, explanation } = message;
  console.log(`显示解释: "${text}" -> "${explanation.substring(0, 50)}..."`);
  
  if (!text || !explanation) {
    console.error('缺少必要的解释数据');
    return;
  }
  
  showExplanationTooltip(text, explanation);
}

// 处理显示错误信息的请求
function handleShowError(message) {
  const { message: errorMessage } = message;
  console.log('显示错误信息:', errorMessage);
  
  if (!errorMessage) {
    console.error('缺少错误信息');
    return;
  }
  
  showErrorTooltip(errorMessage);
}

// 处理快速解释请求（来自快捷键或其他触发方式）
function handleQuickExplain() {
  const selectedText = window.getSelection().toString().trim();
  console.log('快速解释请求，选中文本:', selectedText);
  
  if (!selectedText) {
    showErrorTooltip("请先选中要解释的文本");
    return;
  }
  
  // 发送解释请求到background script
  chrome.runtime.sendMessage({
    action: "explainText",
    text: selectedText
  }, (response) => {
    if (chrome.runtime.lastError) {
      console.error('发送解释请求失败:', chrome.runtime.lastError);
      showErrorTooltip("发送请求失败，请重试");
    } else if (response && response.success) {
      showExplanationTooltip(selectedText, response.explanation);
    } else {
      showErrorTooltip(response ? response.error : "解释请求失败");
    }
  });
}

// ==================== 提示框显示核心功能 ====================

// 创建并显示解释提示框
function showExplanationTooltip(originalText, explanation) {
  console.log('准备显示解释提示框...');
  
  // 移除可能存在的旧提示框
  removeExistingTooltip();
  
  // 获取用户选择文本的位置
  const selection = window.getSelection();
  if (selection.rangeCount === 0) {
    console.warn('没有选中的文本范围，使用鼠标位置');
    // 如果没有选中范围，使用页面中心位置
    showTooltipAtPosition(originalText, explanation, {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      width: 0,
      height: 0
    });
    return;
  }
  
  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  console.log('选中文本位置:', rect);
  
  showTooltipAtPosition(originalText, explanation, rect);
}

// 在指定位置显示提示框
function showTooltipAtPosition(originalText, explanation, rect) {
  // 创建提示框容器
  const tooltip = document.createElement('div');
  tooltip.className = 'miaodong-tooltip';
  tooltip.innerHTML = `
    <div class="miaodong-header">
      <span class="miaodong-icon">🧠</span>
      <span class="miaodong-title">秒懂</span>
      <button class="miaodong-close" data-action="close">×</button>
    </div>
    <div class="miaodong-content">
      <div class="miaodong-word">"${escapeHtml(originalText)}"</div>
      <div class="miaodong-explanation">${escapeHtml(explanation)}</div>
    </div>
    <div class="miaodong-footer">
      <small>由AI智能解释提供</small>
    </div>
  `;
  
  // 计算提示框位置，确保不会超出屏幕边界
  const tooltipPosition = calculateTooltipPosition(rect);
  
  // 设置提示框样式和位置
  Object.assign(tooltip.style, {
    position: 'fixed',
    left: tooltipPosition.x + 'px',
    top: tooltipPosition.y + 'px',
    zIndex: '2147483647' // 确保提示框显示在最顶层
  });
  
  // 根据位置添加箭头方向类
  if (tooltipPosition.isAbove) {
    tooltip.classList.add('miaodong-above');
  }
  
  // 添加到页面
  document.body.appendChild(tooltip);
  console.log('提示框已添加到页面');
  
  // 设置事件监听器
  setupTooltipEventListeners(tooltip);
  
  // 添加淡入动画
  setTimeout(() => {
    tooltip.classList.add('miaodong-visible');
    console.log('提示框淡入动画已启动');
  }, 10);
  
  // 5秒后自动消失（用户也可以手动关闭）
  const autoHideTimer = setTimeout(() => {
    hideTooltip(tooltip);
  }, 5000);
  
  // 将定时器ID存储到tooltip元素上，以便需要时清除
  tooltip._autoHideTimer = autoHideTimer;
}

// 设置提示框的事件监听器
function setupTooltipEventListeners(tooltip) {
  // 关闭按钮点击事件
  const closeButton = tooltip.querySelector('.miaodong-close');
  if (closeButton) {
    closeButton.addEventListener('click', (e) => {
      e.stopPropagation();
      hideTooltip(tooltip);
    });
  }
  
  // 点击提示框外部区域时关闭
  const handleOutsideClick = (event) => {
    if (!tooltip.contains(event.target)) {
      hideTooltip(tooltip);
      document.removeEventListener('click', handleOutsideClick);
    }
  };
  
  // 延迟添加outside click监听器，避免立即触发
  setTimeout(() => {
    document.addEventListener('click', handleOutsideClick);
  }, 100);
  
  // 将事件处理器存储到tooltip上，以便后续清理
  tooltip._outsideClickHandler = handleOutsideClick;
}

// 隐藏提示框
function hideTooltip(tooltip) {
  if (!tooltip || !tooltip.parentNode) return;
  
  console.log('开始隐藏提示框');
  
  // 清除自动隐藏定时器
  if (tooltip._autoHideTimer) {
    clearTimeout(tooltip._autoHideTimer);
  }
  
  // 移除outside click事件监听器
  if (tooltip._outsideClickHandler) {
    document.removeEventListener('click', tooltip._outsideClickHandler);
  }
  
  // 启动淡出动画
  tooltip.classList.remove('miaodong-visible');
  
  // 等待动画完成后移除元素
  setTimeout(() => {
    if (tooltip.parentNode) {
      tooltip.remove();
      console.log('提示框已从页面移除');
    }
  }, 300);
}

// 显示错误提示
function showErrorTooltip(errorMessage) {
  console.log('显示错误提示:', errorMessage);
  
  removeExistingTooltip();
  
  const selection = window.getSelection();
  let rect = { x: window.innerWidth / 2, y: window.innerHeight / 2, width: 0, height: 0 };
  
  if (selection.rangeCount > 0) {
    const range = selection.getRangeAt(0);
    rect = range.getBoundingClientRect();
  }
  
  const tooltip = document.createElement('div');
  tooltip.className = 'miaodong-tooltip miaodong-error';
  tooltip.innerHTML = `
    <div class="miaodong-header">
      <span class="miaodong-icon">⚠️</span>
      <span class="miaodong-title">秒懂</span>
      <button class="miaodong-close" data-action="close">×</button>
    </div>
    <div class="miaodong-content">
      <div class="miaodong-explanation">${escapeHtml(errorMessage)}</div>
    </div>
  `;
  
  const tooltipPosition = calculateTooltipPosition(rect);
  
  Object.assign(tooltip.style, {
    position: 'fixed',
    left: tooltipPosition.x + 'px',
    top: tooltipPosition.y + 'px',
    zIndex: '2147483647'
  });
  
  if (tooltipPosition.isAbove) {
    tooltip.classList.add('miaodong-above');
  }
  
  document.body.appendChild(tooltip);
  
  // 设置关闭按钮事件
  const closeButton = tooltip.querySelector('.miaodong-close');
  if (closeButton) {
    closeButton.addEventListener('click', () => hideTooltip(tooltip));
  }
  
  setTimeout(() => {
    tooltip.classList.add('miaodong-visible');
  }, 10);
  
  // 错误提示3秒后自动消失
  setTimeout(() => {
    hideTooltip(tooltip);
  }, 3000);
}

// ==================== 工具函数 ====================

// 计算提示框的最佳显示位置
function calculateTooltipPosition(selectionRect) {
  const tooltipWidth = 320; // 预估提示框宽度
  const tooltipHeight = 150; // 预估提示框高度
  const margin = 10; // 与选中文本的间距
  
  let x = selectionRect.left + (selectionRect.width / 2) - (tooltipWidth / 2);
  let y = selectionRect.bottom + margin;
  let isAbove = false;
  
  // 确保提示框不会超出屏幕右边界
  if (x + tooltipWidth > window.innerWidth) {
    x = window.innerWidth - tooltipWidth - margin;
  }
  
  // 确保提示框不会超出屏幕左边界
  if (x < margin) {
    x = margin;
  }
  
  // 如果下方空间不足，显示在选中文本上方
  if (y + tooltipHeight > window.innerHeight) {
    y = selectionRect.top - tooltipHeight - margin;
    isAbove = true;
    
    // 如果上方空间也不足，显示在屏幕中央
    if (y < 0) {
      y = (window.innerHeight - tooltipHeight) / 2;
      isAbove = false;
    }
  }
  
  return { x, y, isAbove };
}

// 移除已存在的提示框
function removeExistingTooltip() {
  const existingTooltips = document.querySelectorAll('.miaodong-tooltip');
  existingTooltips.forEach(tooltip => {
    hideTooltip(tooltip);
  });
  
  if (existingTooltips.length > 0) {
    console.log(`移除了 ${existingTooltips.length} 个现有提示框`);
  }
}

// HTML转义函数，防止XSS攻击
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ==================== 键盘快捷键支持 ====================

// 处理键盘快捷键（可选功能）
document.addEventListener('keydown', (event) => {
  // 按Esc键关闭所有提示框
  if (event.key === 'Escape') {
    removeExistingTooltip();
    return;
  }
  
  // Ctrl+Shift+E 快速解释选中文本（可选的快捷键功能）
  if (event.ctrlKey && event.shiftKey && event.key === 'E') {
    event.preventDefault();
    const selectedText = window.getSelection().toString().trim();
    
    if (selectedText) {
      console.log('通过快捷键触发解释:', selectedText);
      handleQuickExplain();
    } else {
      showErrorTooltip("请先选中要解释的文本");
    }
  }
});

// ==================== 页面可见性变化处理 ====================

// 当页面变为不可见时清除所有提示框
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    console.log('页面变为不可见，清除所有提示框');
    removeExistingTooltip();
  }
});

// ==================== 错误处理 ====================

// 监听全局错误
window.addEventListener('error', (event) => {
  if (event.filename && event.filename.includes('content.js')) {
    console.error('Content script发生错误:', event.error);
  }
});

// 监听未处理的Promise错误
window.addEventListener('unhandledrejection', (event) => {
  console.error('Content script未处理的Promise错误:', event.reason);
});

console.log('秒懂 Content Script 完全加载完成，所有功能已就绪');
