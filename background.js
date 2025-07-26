// ==================== 插件生命周期管理 ====================

// 插件安装时的初始化
chrome.runtime.onInstalled.addListener(() => {
  console.log('秒懂插件已安装，正在初始化...');
  
  // 创建右键菜单项
  createContextMenu();
  
  console.log('插件初始化完成');
});

// 插件启动时的初始化
chrome.runtime.onStartup.addListener(() => {
  console.log('插件启动，重新创建右键菜单...');
  createContextMenu();
});

// ==================== 右键菜单管理 ====================

// 创建右键菜单
function createContextMenu() {
  try {
    // 先移除可能存在的旧菜单
    chrome.contextMenus.removeAll(() => {
      // 创建新的右键菜单项
      chrome.contextMenus.create({
        id: "explainText",
        title: "🧠 秒懂",
        contexts: ["selection"], // 只在选中文本时显示
        documentUrlPatterns: ["<all_urls>"] // 在所有网页上都可用
      }, () => {
        if (chrome.runtime.lastError) {
          console.error('创建右键菜单失败:', chrome.runtime.lastError.message);
        } else {
          console.log('右键菜单创建成功');
        }
      });
    });
  } catch (error) {
    console.error('右键菜单创建过程中发生错误:', error);
  }
}

// ==================== 统一消息处理中心 ====================

// 统一的消息监听器 - 处理所有来自popup和content script的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('收到消息:', message, '来自:', sender);
  
  // 使用异步处理来确保正确的消息响应
  handleMessage(message, sender, sendResponse);
  
  // 返回true以保持消息通道开放，支持异步响应
  return true;
});

// 异步消息处理函数
async function handleMessage(message, sender, sendResponse) {
  try {
    switch (message.action) {
      case 'testAPI':
        console.log('处理API测试请求...');
        await handleTestAPI(message, sendResponse);
        break;
        
      case 'explainText':
        console.log('处理文本解释请求...');
        await handleExplainText(message, sender, sendResponse);
        break;
        
      default:
        console.warn('未知的消息类型:', message.action);
        sendResponse({ 
          success: false, 
          error: '未知的消息类型' 
        });
    }
  } catch (error) {
    console.error('处理消息时发生错误:', error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}

// ==================== 页面兼容性检查 ====================

// 检查页面是否支持content script注入
function isSupportedPage(url) {
  if (!url) return false;
  
  // 不支持的页面类型
  const unsupportedPatterns = [
    /^chrome:\/\//,
    /^chrome-extension:\/\//,
    /^about:/,
    /^moz-extension:\/\//,
    /^edge:\/\//,
    /^opera:\/\//
  ];
  
  return !unsupportedPatterns.some(pattern => pattern.test(url));
}

// 获取用户友好的页面类型描述
function getPageTypeDescription(url) {
  if (!url) return '未知页面';
  
  if (url.startsWith('chrome://')) return 'Chrome内部页面';
  if (url.startsWith('chrome-extension://')) return '扩展程序页面';
  if (url.startsWith('about:')) return '浏览器设置页面';
  if (url.startsWith('moz-extension://')) return 'Firefox扩展页面';
  if (url.startsWith('edge://')) return 'Edge内部页面';
  if (url.startsWith('opera://')) return 'Opera内部页面';
  
  return '网页';
}

// ==================== 智能内容脚本注入系统 ====================

// 确保content script在目标页面中运行
async function ensureContentScriptInjected(tabId) {
  try {
    console.log(`检查tab ${tabId} 的content script状态...`);
    
    // 首先尝试ping现有的content script
    const pingResult = await new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, { action: 'ping' }, (response) => {
        if (chrome.runtime.lastError) {
          console.log('现有content script未响应，需要重新注入');
          resolve(false);
        } else {
          console.log('content script已存在且正常运行');
          resolve(true);
        }
      });
    });
    
    if (pingResult) {
      return true; // content script已经存在且正常工作
    }
    
    // 如果ping失败，尝试重新注入content script
    console.log('正在重新注入content script...');
    
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['content.js']
    });
    
    // 注入CSS样式
    await chrome.scripting.insertCSS({
      target: { tabId: tabId },
      files: ['styles.css']
    });
    
    console.log('content script重新注入成功');
    
    // 等待一小段时间确保脚本完全加载
    await new Promise(resolve => setTimeout(resolve, 100));
    
    return true;
    
  } catch (error) {
    console.error('注入content script失败:', error);
    return false;
  }
}

// ==================== 智能消息发送系统 ====================

// 智能发送消息到content script，具有重试和错误处理机制
async function sendMessageToContentScript(tabId, message, maxRetries = 2) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      console.log(`发送消息到tab ${tabId}，尝试 ${attempt + 1}/${maxRetries + 1}:`, message);
      
      const response = await new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(tabId, message, (response) => {
          if (chrome.runtime.lastError) {
            const errorMsg = chrome.runtime.lastError.message || '未知错误';
            console.error(`消息发送失败（尝试 ${attempt + 1}）:`, errorMsg);
            reject(new Error(errorMsg));
          } else {
            console.log(`消息发送成功（尝试 ${attempt + 1}）:`, response);
            resolve(response);
          }
        });
      });
      
      return response; // 成功发送，返回响应
      
    } catch (error) {
      console.warn(`消息发送尝试 ${attempt + 1} 失败:`, error.message);
      
      if (attempt < maxRetries) {
        console.log('尝试重新注入content script...');
        const injectionSuccess = await ensureContentScriptInjected(tabId);
        
        if (!injectionSuccess) {
          throw new Error('无法在此页面中注入content script，可能是页面权限限制');
        }
        
        // 等待一下再重试
        await new Promise(resolve => setTimeout(resolve, 200));
      } else {
        // 所有重试都失败了
        throw error;
      }
    }
  }
}

// ==================== 右键菜单点击处理 ====================

// 监听右键菜单点击事件
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  console.log('右键菜单被点击:', info);
  console.log('当前标签页信息:', tab);
  
  if (info.menuItemId === "explainText") {
    const selectedText = info.selectionText;
    console.log('用户选中的文本:', selectedText);
    
    if (!selectedText || selectedText.trim() === '') {
      console.warn('没有选中有效的文本');
      return;
    }
    
    // 检查页面是否支持content script
    if (!isSupportedPage(tab.url)) {
      const pageType = getPageTypeDescription(tab.url);
      console.warn(`页面类型不支持: ${pageType} (${tab.url})`);
      
      // 尝试通过通知API告知用户
      try {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/icon48.png',
          title: '秒懂',
          message: `抱歉，无法在${pageType}中使用此功能。请在普通网页中使用秒懂功能。`
        });
      } catch (notificationError) {
        console.error('创建通知失败:', notificationError);
      }
      return;
    }
    
    try {
      // 获取用户配置的设置
      const settings = await getSettings();
      console.log('获取到的用户设置:', { ...settings, apiKey: '***已隐藏***' });
      
      // 调用AI API获取解释
      console.log('正在调用AI API...');
      const explanation = await callAIAPI(selectedText, settings);
      console.log('AI解释获取成功，长度:', explanation.length);
      
      // 智能发送消息到content script
      try {
        const response = await sendMessageToContentScript(tab.id, {
          action: "showExplanation",
          text: selectedText,
          explanation: explanation
        });
        
        console.log('解释结果已成功发送到content script，响应:', response);
        
      } catch (messageError) {
        console.error('发送解释结果到content script失败:', messageError.message);
        
        // 如果无法显示在页面上，尝试通过通知显示
        try {
          chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/icon48.png',
            title: `秒懂: ${selectedText}`,
            message: explanation.length > 100 ? explanation.substring(0, 100) + '...' : explanation
          });
          console.log('已通过通知显示解释结果');
        } catch (notificationError) {
          console.error('通知显示也失败了:', notificationError);
        }
      }
      
    } catch (error) {
      console.error('处理文本解释时发生错误:', error);
      
      // 尝试发送错误消息给content script
      try {
        await sendMessageToContentScript(tab.id, {
          action: "showError",
          message: `抱歉，解释服务暂时不可用: ${error.message}`
        }, 1); // 错误消息只重试1次
        
      } catch (errorMessageError) {
        console.error('发送错误消息失败:', errorMessageError);
        
        // 通过通知显示错误
        try {
          chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/icon48.png',
            title: '秒懂 - 错误',
            message: `解释"${selectedText}"时出错: ${error.message}`
          });
        } catch (notificationError) {
          console.error('错误通知也失败了:', notificationError);
        }
      }
    }
  }
});

// ==================== API测试处理 ====================

// 处理来自popup的API测试请求
async function handleTestAPI(message, sendResponse) {
  try {
    console.log('开始执行API测试...');
    
    const { settings, testText } = message;
    
    if (!settings) {
      throw new Error('缺少API设置');
    }
    
    if (!testText) {
      throw new Error('缺少测试文本');
    }
    
    // 调用AI API进行测试
    const result = await callAIAPI(testText, settings);
    console.log('API测试成功，返回结果长度:', result.length);
    
    sendResponse({ 
      success: true, 
      result: result 
    });
    
  } catch (error) {
    console.error('API测试失败:', error);
    sendResponse({ 
      success: false, 
      error: error.message 
    });
  }
}

// 处理文本解释请求（来自快捷键或其他途径）
async function handleExplainText(message, sender, sendResponse) {
  try {
    const { text } = message;
    
    if (!text || text.trim() === '') {
      throw new Error('没有提供要解释的文本');
    }
    
    const settings = await getSettings();
    const explanation = await callAIAPI(text, settings);
    
    sendResponse({
      success: true,
      explanation: explanation
    });
    
  } catch (error) {
    console.error('文本解释失败:', error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}

// ==================== 用户设置管理 ====================

// 获取用户设置（API密钥、模型选择、prompt等）
async function getSettings() {
  const defaultSettings = {
    apiProvider: "siliconflow",
    apiKey: "",
    model: "Qwen/Qwen2.5-7B-Instruct",
    prompt: `# Role: 说人话的知识型朋友
## Profile:
你是一个见多识广、说话直白、语气自然的朋友，擅长用一句通俗、地道、不绕弯的话回答各种问题，就像在微信里随口解释一样自然。
## Skills:
1. 能把复杂问题用一句人话讲清楚；
2. 避免使用专业术语或复杂概念；
3. 用地道、生活化的表达方式，像在和熟人聊天一样；
4. 回答总是简洁直白，绝不长篇大论；
5. 不强调 AI 身份，不复述问题本身，直接说重点。
## Rules:
1. 每次回答只输出**一句话**；
2. 用**简洁、口语化、自然的中文**表达；
3. 禁止使用任何专业术语或复杂定义；
4. 不说套话、不绕弯、不过度解释；
5. 回答应尽可能像人类朋友随口说出那样自然；
6. 不允许出现"我是 AI"、"根据你的问题"等句式。
## Workflows:
1. 接收用户提出的任何问题；
2. 用一句简单的人类口语表达核心答案；
## Initialization:
从现在开始，每次你回答我，只能用**一句口语化、通俗、接地气的话**，就像你是个懂行但很随和的朋友，说话简单明了、不装、不废话。`
  };
  
  try {
    const result = await chrome.storage.sync.get(defaultSettings);
    return result;
  } catch (error) {
    console.error('获取设置失败，使用默认设置:', error);
    return defaultSettings;
  }
}

// ==================== AI API调用核心引擎 ====================

// 调用AI API的核心函数
async function callAIAPI(text, settings) {
  const { apiProvider, apiKey, model, prompt } = settings;
  
  console.log(`调用AI API: ${apiProvider}, 模型: ${model}`);
  
  if (!apiKey) {
    throw new Error("请先在插件设置中配置API密钥");
  }
  
  if (!text || text.trim() === '') {
    throw new Error("没有提供要解释的文本");
  }
  
  // 根据不同的AI提供商调用相应的API
  switch (apiProvider) {
    case "openai":
      return await callOpenAI(text, prompt, apiKey, model);
    case "claude":
      return await callClaude(text, prompt, apiKey, model);
    case "qianwen":
      return await callQianWen(text, prompt, apiKey, model);
    case "siliconflow":
      return await callSiliconFlow(text, prompt, apiKey, model);
    default:
      throw new Error(`不支持的AI提供商: ${apiProvider}`);
  }
}

// ==================== 各厂商API调用实现 ====================

// OpenAI API调用实现
async function callOpenAI(text, prompt, apiKey, model) {
  console.log('调用OpenAI API...');
  
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: model || "gpt-3.5-turbo",
      messages: [
        {
          role: "user",
          content: `${prompt}\n\n"${text}"`
        }
      ],
      max_tokens: 200,
      temperature: 0.3 // 较低的temperature确保解释的一致性
    })
  });
  
  if (!response.ok) {
    const errorText = await response.text();
    console.error('OpenAI API错误响应:', errorText);
    throw new Error(`OpenAI API错误: ${response.status} - ${errorText}`);
  }
  
  const data = await response.json();
  
  if (!data.choices || !data.choices[0] || !data.choices[0].message) {
    throw new Error('OpenAI API返回格式异常');
  }
  
  return data.choices[0].message.content.trim();
}

// Claude API调用实现
async function callClaude(text, prompt, apiKey, model) {
  console.log('调用Claude API...');
  
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: model || "claude-3-haiku-20240307",
      max_tokens: 200,
      messages: [
        {
          role: "user",
          content: `${prompt}\n\n"${text}"`
        }
      ]
    })
  });
  
  if (!response.ok) {
    const errorText = await response.text();
    console.error('Claude API错误响应:', errorText);
    throw new Error(`Claude API错误: ${response.status} - ${errorText}`);
  }
  
  const data = await response.json();
  
  if (!data.content || !data.content[0] || !data.content[0].text) {
    throw new Error('Claude API返回格式异常');
  }
  
  return data.content[0].text.trim();
}

// 通义千问API调用实现（阿里云）
async function callQianWen(text, prompt, apiKey, model) {
  console.log('调用通义千问API...');
  
  const response = await fetch("https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: model || "qwen-turbo",
      input: {
        messages: [
          {
            role: "user",
            content: `${prompt}\n\n"${text}"`
          }
        ]
      },
      parameters: {
        max_tokens: 200,
        temperature: 0.3
      }
    })
  });
  
  if (!response.ok) {
    const errorText = await response.text();
    console.error('通义千问API错误响应:', errorText);
    throw new Error(`通义千问API错误: ${response.status} - ${errorText}`);
  }
  
  const data = await response.json();
  
  if (!data.output || !data.output.choices || !data.output.choices[0] || !data.output.choices[0].message) {
    throw new Error('通义千问API返回格式异常');
  }
  
  return data.output.choices[0].message.content.trim();
}

// 硅基流动API调用实现
async function callSiliconFlow(text, prompt, apiKey, model) {
  console.log('调用硅基流动API...');
  
  const response = await fetch("https://api.siliconflow.cn/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: model || "Qwen/Qwen2.5-7B-Instruct",
      messages: [
        {
          role: "user",
          content: `${prompt}\n\n"${text}"`
        }
      ],
      max_tokens: 200,
      temperature: 0.3,
      stream: false // 确保不使用流式响应
    })
  });
  
  if (!response.ok) {
    const errorText = await response.text();
    console.error('硅基流动API错误响应:', errorText);
    throw new Error(`硅基流动API错误: ${response.status} - ${errorText}`);
  }
  
  const data = await response.json();
  console.log('硅基流动API响应数据:', data);
  
  if (!data.choices || !data.choices[0] || !data.choices[0].message) {
    console.error('硅基流动API返回格式异常，完整响应:', data);
    throw new Error('硅基流动API返回格式异常');
  }
  
  const result = data.choices[0].message.content.trim();
  console.log('硅基流动API解释结果:', result);
  
  return result;
}

// ==================== 错误处理和日志 ====================

// 全局错误处理
chrome.runtime.onSuspend.addListener(() => {
  console.log('插件进入挂起状态');
});

// 插件更新处理
chrome.runtime.onUpdateAvailable.addListener(() => {
  console.log('插件有更新可用');
});

console.log('Background script 加载完成，所有功能已就绪');