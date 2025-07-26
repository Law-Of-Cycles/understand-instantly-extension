# 秒懂 (Understand Instantly)

## 简介

秒懂是一款智能词汇解释 Chrome 扩展程序，让您在浏览网页时能够即时理解任何不熟悉的词汇或概念。只需选中文本并右键点击，即可获得 AI 驱动的智能解释，帮助您更好地理解网页内容。

## 功能特性

### 核心功能
- 🔍 **即时解释**：选中任意文本，右键即可获得 AI 智能解释
- 🤖 **多模型支持**：支持 OpenAI、Anthropic、阿里云通义千问、SiliconFlow 等多种 AI 模型
- 📝 **上下文感知**：根据文本上下文提供更准确的解释
- 🎨 **优雅界面**：简洁美观的弹出式解释窗口
- ⚙️ **灵活配置**：可自定义 API 密钥和模型选择

📖 **[查看详细的核心功能说明](FEATURES.md)**

### 技术特点
- 使用 Manifest V3 规范开发
- Service Worker 后台处理
- 响应式设计，适配各种屏幕尺寸
- 安全的 API 密钥存储机制

## 目录结构

```
/Understand instantly/
├── background.js      # Service Worker 后台脚本
├── content.js        # 内容脚本，处理页面交互
├── manifest.json     # 扩展程序配置文件
├── popup.html        # 设置弹窗 HTML
├── popup.js          # 设置弹窗交互逻辑
├── styles.css        # 样式文件
├── README.md         # 项目文档
└── icons/           # 扩展程序图标
    ├── icon16.png   # 16x16 图标
    ├── icon48.png   # 48x48 图标
    └── icon128.png  # 128x128 图标
```

## 安装指南

### 开发者模式安装

1. 克隆或下载本项目到本地
2. 打开 Chrome 浏览器，进入扩展程序管理页面 (`chrome://extensions/`)
3. 启用右上角的「开发者模式」
4. 点击「加载已解压的扩展程序」
5. 选择项目目录
6. 安装完成后，扩展图标将出现在浏览器工具栏中

## 使用说明

### 初始设置

1. 点击浏览器工具栏中的秒懂图标
2. 在弹出窗口中选择您偏好的 AI 模型
3. 输入对应的 API 密钥
4. 点击保存设置

### 获取解释

1. 在任意网页上选中您想要理解的文本
2. 右键点击选中的文本
3. 在右键菜单中选择「秒懂解释」
4. AI 解释将在优雅的弹窗中显示

## 开发指南

### 技术栈

- **前端**：原生 JavaScript + HTML + CSS
- **Chrome APIs**：
  - `chrome.storage` - 存储用户设置
  - `chrome.contextMenus` - 创建右键菜单
  - `chrome.scripting` - 注入内容脚本
  - `chrome.runtime` - 扩展程序通信

### 项目结构说明

- `background.js` - 处理右键菜单创建、API 请求、消息通信
- `content.js` - 处理页面内容交互、显示解释弹窗
- `popup.js` - 管理设置界面的交互逻辑
- `styles.css` - 定义解释弹窗的样式

### 本地开发

1. 修改代码后，在扩展程序管理页面点击「重新加载」按钮
2. 使用 Chrome 开发者工具调试：
   - 背景脚本：在扩展管理页面点击「检查视图」下的 service worker
   - 内容脚本：在网页上使用 F12 开发者工具
   - 弹窗页面：右键点击弹窗，选择「检查」

## 贡献指南

欢迎提交 Issue 和 Pull Request！在贡献代码前，请确保：

1. 代码风格保持一致
2. 添加必要的注释
3. 测试功能正常
4. 更新相关文档

## 许可证

本项目采用 MIT 许可证。详见 [LICENSE](LICENSE) 文件。

## 贡献者

- **Magius** - 主要开发者

## 联系方式

- **Email**: madokahomura@linux.do
- **问题反馈**: 请在 GitHub Issues 中提交

## 致谢

感谢所有 AI 模型提供商的优秀服务，让秒懂能够为用户提供高质量的智能解释。
