// 当popup页面加载完成时初始化所有功能
document.addEventListener('DOMContentLoaded', async () => {
  console.log('Popup DOM 加载完成，开始初始化...');
  
  try {
    // 加载已保存的设置
    await loadSettings();
    
    // 设置所有事件监听器
    setupEventListeners();
    
    console.log('Popup 初始化完成');
  } catch (error) {
    console.error('Popup 初始化失败:', error);
    showStatusMessage('初始化失败，请刷新页面重试', 'error');
  }
});

// 设置所有事件监听器
function setupEventListeners() {
  console.log('正在设置事件监听器...');
  
  // 表单提交事件
  const settingsForm = document.getElementById('settingsForm');
  if (settingsForm) {
    settingsForm.addEventListener('submit', handleFormSubmit);
    console.log('表单提交事件监听器已设置');
  }
  
  // API提供商改变时更新模型选项
  const apiProviderSelect = document.getElementById('apiProvider');
  if (apiProviderSelect) {
    apiProviderSelect.addEventListener('change', (e) => {
      console.log('API提供商改变为:', e.target.value);
      updateModelOptions(e.target.value);
    });
    console.log('API提供商变更事件监听器已设置');
  }
  
  // API密钥显示/隐藏切换按钮
  const apiKeyToggle = document.getElementById('apiKeyToggle');
  if (apiKeyToggle) {
    apiKeyToggle.addEventListener('click', toggleApiKeyVisibility);
    console.log('API密钥切换按钮事件监听器已设置');
  }
  
  // 测试API按钮
  const testApiButton = document.getElementById('testApiButton');
  if (testApiButton) {
    testApiButton.addEventListener('click', testAPI);
    console.log('API测试按钮事件监听器已设置');
  }
  
  // 为所有输入框添加实时验证
  const inputs = document.querySelectorAll('input, select, textarea');
  inputs.forEach(input => {
    input.addEventListener('blur', validateInput);
  });
  console.log(`为 ${inputs.length} 个输入框设置了验证事件监听器`);
}

// 加载已保存的设置
async function loadSettings() {
  console.log('正在加载用户设置...');
  
  try {
    // 定义默认设置
    const defaultSettings = {
      apiProvider: 'siliconflow',  // 默认使用硅基流动
      model: 'Qwen/Qwen2.5-7B-Instruct',
      apiKey: '',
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
    
    // 从Chrome存储中获取设置
    const settings = await chrome.storage.sync.get(defaultSettings);
    console.log('从存储中获取的设置:', settings);
    
    // 将设置填入表单
    const apiProviderSelect = document.getElementById('apiProvider');
    const modelSelect = document.getElementById('model');
    const apiKeyInput = document.getElementById('apiKey');
    const promptTextarea = document.getElementById('prompt');
    
    if (apiProviderSelect) apiProviderSelect.value = settings.apiProvider;
    if (modelSelect) modelSelect.value = settings.model;
    if (apiKeyInput) apiKeyInput.value = settings.apiKey;
    if (promptTextarea) promptTextarea.value = settings.prompt;
    
    // 根据选择的API提供商更新模型选项
    updateModelOptions(settings.apiProvider);
    
    console.log('设置加载完成');
    
  } catch (error) {
    console.error('加载设置失败:', error);
    showStatusMessage('加载设置失败，请刷新页面重试', 'error');
  }
}

// 处理表单提交
async function handleFormSubmit(event) {
  event.preventDefault();
  console.log('开始处理表单提交...');
  
  const formData = new FormData(event.target);
  const settings = {
    apiProvider: formData.get('apiProvider'),
    model: formData.get('model'),
    apiKey: formData.get('apiKey').trim(),
    prompt: formData.get('prompt').trim()
  };
  
  console.log('准备保存的设置:', { ...settings, apiKey: '***已隐藏***' });
  
  // 验证设置
  if (!validateSettings(settings)) {
    return;
  }
  
  try {
    // 保存设置到Chrome存储
    await chrome.storage.sync.set(settings);
    console.log('设置保存成功');
    showStatusMessage('设置保存成功！', 'success');
    
    // 2秒后自动清除成功消息
    setTimeout(() => {
      hideStatusMessage();
    }, 2000);
    
  } catch (error) {
    console.error('保存设置失败:', error);
    showStatusMessage('保存设置失败，请重试', 'error');
  }
}

// 验证设置输入
function validateSettings(settings) {
  console.log('正在验证设置...');
  
  // 检查API密钥
  if (!settings.apiKey) {
    showStatusMessage('请输入API密钥', 'error');
    document.getElementById('apiKey').focus();
    return false;
  }
  
  // 检查API密钥格式（基础验证）
  if (!isValidApiKey(settings.apiKey, settings.apiProvider)) {
    showStatusMessage('API密钥格式不正确，请检查', 'error');
    document.getElementById('apiKey').focus();
    return false;
  }
  
  // 检查提示词
  if (!settings.prompt) {
    showStatusMessage('请输入自定义提示词', 'error');
    document.getElementById('prompt').focus();
    return false;
  }
  
  if (settings.prompt.length < 10) {
    showStatusMessage('提示词太短，请输入更详细的指令', 'error');
    document.getElementById('prompt').focus();
    return false;
  }
  
  console.log('设置验证通过');
  return true;
}

// 验证API密钥格式
function isValidApiKey(apiKey, provider) {
  switch (provider) {
    case 'openai':
      return apiKey.startsWith('sk-') && apiKey.length > 20;
    case 'claude':
      return apiKey.startsWith('sk-ant-') && apiKey.length > 20;
    case 'qianwen':
      return apiKey.length > 10;
    case 'siliconflow':
      return apiKey.startsWith('sk-') && apiKey.length > 20;
    default:
      return apiKey.length > 5;
  }
}

// 单个输入框验证
function validateInput(event) {
  const input = event.target;
  const value = input.value.trim();
  
  // 移除之前的错误状态
  input.style.borderColor = '';
  
  if (input.id === 'apiKey' && value) {
    const provider = document.getElementById('apiProvider').value;
    if (!isValidApiKey(value, provider)) {
      input.style.borderColor = '#dc3545';
    }
  }
  
  if (input.id === 'prompt' && value && value.length < 10) {
    input.style.borderColor = '#dc3545';
  }
}

// 根据API提供商更新模型选项
function updateModelOptions(provider) {
  console.log('更新模型选项，提供商:', provider);
  
  const modelSelect = document.getElementById('model');
  if (!modelSelect) return;
  
  // 清空现有选项
  modelSelect.innerHTML = '';
  
  let options = [];
  
  switch (provider) {
    case 'openai':
      options = [
        { value: 'gpt-3.5-turbo', text: 'GPT-3.5 Turbo (推荐)', recommended: true },
        { value: 'gpt-4', text: 'GPT-4' },
        { value: 'gpt-4-turbo', text: 'GPT-4 Turbo' },
        { value: 'gpt-4o', text: 'GPT-4o' }
      ];
      break;
    
    case 'claude':
      options = [
        { value: 'claude-3-haiku-20240307', text: 'Claude 3 Haiku (推荐)', recommended: true },
        { value: 'claude-3-sonnet-20240229', text: 'Claude 3 Sonnet' },
        { value: 'claude-3-opus-20240229', text: 'Claude 3 Opus' }
      ];
      break;
    
    case 'qianwen':
      options = [
        { value: 'qwen-turbo', text: '通义千问-Turbo (推荐)', recommended: true },
        { value: 'qwen-plus', text: '通义千问-Plus' },
        { value: 'qwen-max', text: '通义千问-Max' }
      ];
      break;
    
    case 'siliconflow':
      options = [
        { value: 'Qwen/Qwen2.5-7B-Instruct', text: 'Qwen2.5-7B (推荐)', recommended: true },
        { value: 'Qwen/Qwen2.5-72B-Instruct', text: 'Qwen2.5-72B' },
        { value: 'deepseek-ai/DeepSeek-V2.5', text: 'DeepSeek-V2.5' },
        { value: 'meta-llama/Llama-3.1-8B-Instruct', text: 'Llama-3.1-8B' }
      ];
      break;
  }
  
  // 添加选项到下拉框
  options.forEach(option => {
    const optionElement = document.createElement('option');
    optionElement.value = option.value;
    optionElement.textContent = option.text;
    if (option.recommended) {
      optionElement.selected = true;
    }
    modelSelect.appendChild(optionElement);
  });
  
  console.log(`已添加 ${options.length} 个模型选项`);
}

// 测试API连接
async function testAPI() {
  console.log('开始测试API连接...');
  
  const testButton = document.getElementById('testApiButton');
  if (!testButton) return;
  
  const originalText = testButton.textContent;
  
  // 显示加载状态
  testButton.textContent = '测试中...';
  testButton.disabled = true;
  
  try {
    // 获取当前设置
    const settings = {
      apiProvider: document.getElementById('apiProvider').value,
      model: document.getElementById('model').value,
      apiKey: document.getElementById('apiKey').value.trim(),
      prompt: document.getElementById('prompt').value.trim()
    };
    
    console.log('测试设置:', { ...settings, apiKey: '***已隐藏***' });
    
    // 验证设置
    if (!validateSettings(settings)) {
      return;
    }
    
    // 发送测试请求到background script
    console.log('向background script发送测试请求...');
    
    const response = await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({
        action: 'testAPI',
        settings: settings,
        testText: 'JavaScript'
      }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('消息发送失败:', chrome.runtime.lastError);
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          console.log('收到background script响应:', response);
          resolve(response);
        }
      });
    });
    
    if (response && response.success) {
      console.log('API测试成功');
      showStatusMessage('🎉 API连接测试成功！', 'success');
    } else {
      console.error('API测试失败:', response ? response.error : 'No response');
      showStatusMessage(`❌ API测试失败: ${response ? response.error : '未收到响应'}`, 'error');
    }
    
  } catch (error) {
    console.error('API测试失败:', error);
    showStatusMessage(`❌ API测试失败: ${error.message}`, 'error');
  } finally {
    // 恢复按钮状态
    testButton.textContent = originalText;
    testButton.disabled = false;
  }
}

// 切换API密钥显示/隐藏
function toggleApiKeyVisibility() {
  console.log('切换API密钥显示状态');
  
  const apiKeyInput = document.getElementById('apiKey');
  const toggleButton = document.getElementById('apiKeyToggle');
  
  if (!apiKeyInput || !toggleButton) return;
  
  if (apiKeyInput.type === 'password') {
    apiKeyInput.type = 'text';
    toggleButton.textContent = '🙈';
    console.log('API密钥现在可见');
  } else {
    apiKeyInput.type = 'password';
    toggleButton.textContent = '👁️';
    console.log('API密钥现在隐藏');
  }
}

// 显示状态消息
function showStatusMessage(message, type) {
  console.log(`显示状态消息 [${type}]: ${message}`);
  
  const statusElement = document.getElementById('statusMessage');
  if (!statusElement) return;
  
  statusElement.textContent = message;
  statusElement.className = `status-message ${type} show`;
}

// 隐藏状态消息
function hideStatusMessage() {
  const statusElement = document.getElementById('statusMessage');
  if (!statusElement) return;
  
  statusElement.classList.remove('show');
  console.log('状态消息已隐藏');
}