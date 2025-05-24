// 配置常量
const API_BASE_URL = 'http://localhost:3000/api';
const AGENTS = [
  { id: 'general', name: '通用信息', icon: 'fa-comments', description: '回答学校基本信息和常见问题' },
  { id: 'admission', name: '招生咨询', icon: 'fa-graduation-cap', description: '提供招生政策和录取信息' },
  { id: 'course', name: '选课顾问', icon: 'fa-book-open', description: '帮助选课和学分相关问题' },
  { id: 'activity', name: '实践活动', icon: 'fa-running', description: '提供实习和社会实践信息' },
  { id: 'policy', name: '政策查询', icon: 'fa-file-contract', description: '查询学校政策和规章制度' },
  { id: 'process', name: '流程查询', icon: 'fa-project-diagram', description: '解答各类教务流程问题' },
  { id: 'employment', name: '就业助手', icon: 'fa-briefcase', description: '提供就业指导和招聘信息' },
  { id: 'international', name: '国际交流', icon: 'fa-globe-americas', description: '解答交换生和留学问题' },
  { id: 'graduation', name: '毕业答辩', icon: 'fa-user-graduate', description: '提供毕业论文和答辩信息' }
];

// 状态管理
let state = {
  currentUser: null,
  apiKey: null,
  activeAgents: ['general'],
  currentChatId: null,
  chats: [],
  isTyping: false,
  ratedMessages: new Map() // 存储已评价的消息 { messageId: 'like'/'dislike' }
};

// DOM元素
const dom = {
  authModal: document.getElementById('auth-modal'),
  loginTab: document.getElementById('login-tab'),
  registerTab: document.getElementById('register-tab'),
  loginUsername: document.getElementById('login-username'),
  loginPassword: document.getElementById('login-password'),
  loginBtn: document.getElementById('login-btn'),
  loginMessage: document.getElementById('login-message'),
  registerUsername: document.getElementById('register-username'),
  registerPassword: document.getElementById('register-password'),
  registerConfirm: document.getElementById('register-confirm'),
  registerBtn: document.getElementById('register-btn'),
  registerMessage: document.getElementById('register-message'),
  mainContainer: document.getElementById('main-container'),
  userInfo: document.getElementById('user-info'),
  logoutBtn: document.getElementById('logout-btn'),
  agentList: document.getElementById('agent-list'),
  chatMessages: document.getElementById('chat-messages'),
  messageInput: document.getElementById('message-input'),
  sendMessage: document.getElementById('send-message'),
  activeAgents: document.getElementById('active-agents'),
  searchChats: document.getElementById('search-chats'),
  chatHistory: document.getElementById('chat-history'),
  currentChatTitle: document.getElementById('current-chat-title'),
  clearChat: document.getElementById('clear-chat'),
  saveChat: document.getElementById('save-chat'),
  newChatBtn: document.getElementById('new-chat-btn')
};

// 初始化函数
function init() {
  setupEventListeners();
  renderAgentList();
  checkAuthStatus();
}

// 设置事件监听器
function setupEventListeners() {
  // 登录/注册切换
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      
      tab.classList.add('active');
      document.getElementById(`${tab.dataset.tab}-tab`).classList.add('active');
    });
  });

  // 登录按钮
  dom.loginBtn.addEventListener('click', handleLogin);
  dom.loginPassword.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleLogin();
  });

  // 注册按钮
  dom.registerBtn.addEventListener('click', handleRegister);
  dom.registerConfirm.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleRegister();
  });

  // 登出按钮
  dom.logoutBtn.addEventListener('click', handleLogout);

  // 发送消息
  dom.sendMessage.addEventListener('click', handleSendMessage);
  dom.messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  });

  // 清空聊天
  dom.clearChat.addEventListener('click', () => {
    if (confirm('确定要清空当前聊天记录吗？')) {
      dom.chatMessages.innerHTML = '';
      if (state.currentChatId) {
        state.chats = state.chats.filter(chat => chat.id !== state.currentChatId);
        state.currentChatId = null;
        renderChatHistory();
      }
    }
  });

  // 保存聊天
  dom.saveChat.addEventListener('click', saveCurrentChat);

  // 搜索聊天记录
  dom.searchChats.addEventListener('input', () => {
    renderChatHistory(dom.searchChats.value);
  });

  // 新会话按钮
  dom.newChatBtn.addEventListener('click', () => {
    state.currentChatId = null;
    dom.currentChatTitle.textContent = '新会话';
    dom.chatMessages.innerHTML = '';
    showWelcomeMessage();
  });
}

// 检查认证状态
function checkAuthStatus() {
  const user = localStorage.getItem('currentUser');
  const apiKey = localStorage.getItem('apiKey');
  const ratedMessages = localStorage.getItem('ratedMessages');
  
  if (user && apiKey) {
    state.currentUser = JSON.parse(user);
    state.apiKey = apiKey;
    
    if (ratedMessages) {
      state.ratedMessages = new Map(JSON.parse(ratedMessages));
    }
    
    updateUIAfterLogin();
    loadChatHistory();
    showWelcomeMessage();
  } else {
    showAuthModal();
  }
}

// 显示认证模态框
function showAuthModal() {
  dom.authModal.classList.add('active');
  dom.mainContainer.style.filter = 'blur(2px)';
}

// 隐藏认证模态框
function hideAuthModal() {
  dom.authModal.classList.remove('active');
  dom.mainContainer.style.filter = '';
}

// 处理登录
async function handleLogin() {
  const username = dom.loginUsername.value.trim();
  const password = dom.loginPassword.value.trim();
  
  if (!username || !password) {
    showAuthMessage('请输入用户名和密码', 'error', 'login');
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE_URL}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || '登录失败');
    }
    
    // 更新状态
    state.currentUser = data.user;
    state.apiKey = data.token;
    
    // 保存到localStorage
    localStorage.setItem('currentUser', JSON.stringify(data.user));
    localStorage.setItem('apiKey', data.token);
    
    updateUIAfterLogin();
    hideAuthModal();
    loadChatHistory();
    showWelcomeMessage();
  } catch (error) {
    showAuthMessage(error.message, 'error', 'login');
    console.error('登录错误:', error);
  }
}

// 处理注册
async function handleRegister() {
  const username = dom.registerUsername.value.trim();
  const password = dom.registerPassword.value.trim();
  const confirm = dom.registerConfirm.value.trim();
  
  if (!username || !password || !confirm) {
    showAuthMessage('请填写所有字段', 'error', 'register');
    return;
  }
  
  if (password !== confirm) {
    showAuthMessage('两次输入的密码不一致', 'error', 'register');
    return;
  }
  
  if (password.length < 6) {
    showAuthMessage('密码长度至少6位', 'error', 'register');
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE_URL}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || '注册失败');
    }
    
    showAuthMessage('注册成功，请登录', 'success', 'register');
    // 切换到登录标签
    document.querySelector('.tab[data-tab="login"]').click();
    dom.loginUsername.value = username;
    dom.loginPassword.value = '';
    dom.registerUsername.value = '';
    dom.registerPassword.value = '';
    dom.registerConfirm.value = '';
  } catch (error) {
    showAuthMessage(error.message, 'error', 'register');
    console.error('注册错误:', error);
  }
}

// 处理登出
function handleLogout() {
  // 清除状态
  state.currentUser = null;
  state.apiKey = null;
  state.activeAgents = ['general'];
  state.currentChatId = null;
  
  // 清除localStorage
  localStorage.removeItem('currentUser');
  localStorage.removeItem('apiKey');
  
  // 更新UI
  updateUIAfterLogout();
  showAuthModal();
}

// 更新登录后的UI
function updateUIAfterLogin() {
  dom.userInfo.innerHTML = `<i class="fas fa-user-circle"></i> ${state.currentUser.username}`;
  dom.mainContainer.style.display = 'flex';
}

// 更新登出后的UI
function updateUIAfterLogout() {
  dom.userInfo.innerHTML = '<i class="fas fa-user-circle"></i> 未登录';
  dom.chatMessages.innerHTML = `
    <div class="welcome-message">
      <h3>欢迎使用教务AI问答助手</h3>
      <p>请先登录系统，然后选择智能体开始对话</p>
    </div>
  `;
}

// 显示认证消息
function showAuthMessage(message, type, tab) {
  const element = tab === 'login' ? dom.loginMessage : dom.registerMessage;
  element.textContent = message;
  element.className = 'auth-message ' + type;
  
  setTimeout(() => {
    element.textContent = '';
    element.className = 'auth-message';
  }, 3000);
}

// 渲染智能体列表
function renderAgentList() {
  dom.agentList.innerHTML = AGENTS.map(agent => `
    <div class="agent-item ${state.activeAgents.includes(agent.id) ? 'active' : ''}" 
         data-id="${agent.id}" 
         title="${agent.description}">
      <i class="fas ${agent.icon}"></i>
      <span>${agent.name}</span>
    </div>
  `).join('');
  
  // 添加点击事件
  document.querySelectorAll('.agent-item').forEach(item => {
    item.addEventListener('click', () => {
      const agentId = item.dataset.id;
      toggleAgent(agentId);
    });
  });
}

// 切换智能体激活状态
function toggleAgent(agentId) {
  if (state.activeAgents.includes(agentId)) {
    state.activeAgents = state.activeAgents.filter(id => id !== agentId);
  } else {
    state.activeAgents.push(agentId);
  }
  
  renderAgentList();
  renderActiveAgents();
}

// 渲染激活的智能体标签
function renderActiveAgents() {
  dom.activeAgents.innerHTML = state.activeAgents.map(agentId => {
    const agent = AGENTS.find(a => a.id === agentId);
    return `
      <div class="active-agent-tag">
        <i class="fas ${agent.icon}"></i>
        ${agent.name}
        <i class="fas fa-times" data-id="${agentId}"></i>
      </div>
    `;
  }).join('');
  
  // 添加移除事件
  dom.activeAgents.querySelectorAll('.fa-times').forEach(icon => {
    icon.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleAgent(icon.dataset.id);
    });
  });
}

// 生成不重复的消息Id
function generateUniqueId(prefix = 'msg') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// 这段函数会报错
async function handleSendMessage() {
  const content = dom.messageInput.value.trim();
  if (!content || !state.currentUser) return;

  const agentsToSend = state.activeAgents;
  if (agentsToSend.length === 0) {
    alert('请至少从左侧选择一个智能体');
    return;
  }

  addUserMessage(content);
  dom.messageInput.value = '';

  try {
    await ensureChatExists(content);
    const currentChat = getOrCreateCurrentChat(content);
    const userMessage = createUserMessage(content);
    currentChat.messages.push(userMessage);

    for (const agentId of agentsToSend) {
      await sendMessageToAgent(agentId, content, currentChat);
    }
  } catch (error) {
    console.error('发送消息错误:', error);
    alert(`发送消息失败: ${error.message}`);
  }
}

// 保证 chat 存在
async function ensureChatExists(content) {
  if (state.currentChatId) return;

  const newChat = {
    id: `chat-${Date.now()}`,
    title: content.slice(0, 30) + (content.length > 30 ? '...' : ''),
    messages: [],
    createdAt: new Date().toISOString()
  };

  const response = await fetch(`${API_BASE_URL}/chats`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${state.apiKey}`
    },
    body: JSON.stringify({ id: newChat.id, title: newChat.title })
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || '创建聊天失败');
  }

  state.currentChatId = newChat.id;
  state.chats.push(newChat);
  renderChatHistory();
}

// 获取当前聊天，或创建临时的
function getOrCreateCurrentChat(content) {
  let chat = state.chats.find(chat => chat.id === state.currentChatId);
  if (!chat) {
    chat = {
      id: state.currentChatId,
      title: content.slice(0, 30) + (content.length > 30 ? '...' : ''),
      messages: []
    };
    state.chats.push(chat);
  }
  return chat;
}

// 创建用户消息对象
function createUserMessage(content) {
  return {
    id: generateUniqueId('msg'),
    sender: 'user',
    content,
    timestamp: new Date().toISOString()
  };
}

// 发送消息到单个智能体(也可能有错)
async function sendMessageToAgent(agentId, content, chat) {
  const agent = AGENTS.find(a => a.id === agentId);
  addTypingIndicator(agent);

  try {
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.apiKey}`
      },
      body: JSON.stringify({
        chatId: state.currentChatId,
        agentId,
        content
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || '获取回复失败');
    }

    const data = await response.json();
    removeTypingIndicator(agentId);
    addAIMessage(agent, data.message, data.references);

    const aiMessage = {
      id: data.messageId || `msg-${Date.now()}`,
      sender: 'ai',
      agentId,
      content: data.message,
      references: data.references,
      timestamp: data.timestamp || new Date().toISOString()
    };

    chat.messages.push(aiMessage);
  } catch (error) {
    removeTypingIndicator(agentId);
    addAIMessage(agent, `抱歉，获取回复时出错: ${error.message}`);
    console.error('智能体响应错误:', error);
  }
}

// 添加用户消息
function addUserMessage(content) {
  const messageId = generateUniqueId('msg');
  const messageElement = document.createElement('div');
  messageElement.className = 'message message-user';
  messageElement.id = messageId;
  messageElement.innerHTML = `
    <div class="message-header">
      <i class="fas fa-user"></i>
      <span>${state.currentUser.username}</span>
    </div>
    <div class="message-content">${content}</div>
    <div class="message-time">${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
  `;
  
  dom.chatMessages.appendChild(messageElement);
  scrollToBottom();
}

// 添加AI消息
function addAIMessage(agent, content, references = []) {
  if (!agent) {
    agent = AGENTS.find(a => a.id === 'general') || {
      id: 'general',
      name: '通用信息',
      icon: 'fa-comments',
      description: '回答学校基本信息和常见问题'
    };
  }

  const messageId = generateUniqueId('msg');
  const messageElement = document.createElement('div');
  messageElement.className = 'message message-ai';
  messageElement.id = messageId;
  
  // 渲染Markdown内容
  const renderedContent = marked.parse(content);
  
  // 渲染参考文献
  let referencesHtml = '';
  if (references && references.length > 0) {
    referencesHtml = `
      <div class="rag-references">
        <h4>参考资料：</h4>
        ${references.map(ref => `
          <div class="rag-reference">
            <a href="${ref.url || '#'}" target="_blank">${ref.title || '无标题'}</a>
            <p>${ref.snippet || ''}</p>
          </div>
        `).join('')}
      </div>
    `;
  }
  
  messageElement.innerHTML = `
    <div class="message-header">
      <i class="fas ${agent.icon}"></i>
      <span>${agent.name}助手</span>
    </div>
    <div class="message-content">${renderedContent}</div>
    ${referencesHtml}
    <div class="message-time">${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
    <div class="rating-area">
      <div class="feedback-buttons">
        <button class="feedback-btn like" title="有帮助"><i class="fas fa-thumbs-up"></i></button>
        <button class="feedback-btn dislike" title="没帮助"><i class="fas fa-thumbs-down"></i></button>
      </div>
    </div>
  `;
  
  dom.chatMessages.appendChild(messageElement);
  scrollToBottom();
  
  // 高亮代码块
  messageElement.querySelectorAll('pre code').forEach(block => {
    hljs.highlightElement(block);
  });
  
  // 绑定反馈事件
  bindFeedbackEvents(messageElement, messageId);
}

// 绑定反馈事件
function bindFeedbackEvents(element, messageId) {
  element.querySelectorAll('.feedback-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const isLike = e.currentTarget.classList.contains('like');
      
      // 立即更新UI
      element.querySelectorAll('.feedback-btn').forEach(b => {
        b.disabled = true;
        b.classList.remove('active');
      });
      e.currentTarget.classList.add('active');
      
      // 发送反馈
      await sendFeedback(messageId, isLike);
    });
    
    // 检查是否已评价
    const existingRating = state.ratedMessages.get(messageId);
    if (existingRating) {
      btn.disabled = true;
      if (btn.classList.contains('like') && existingRating === 'like') {
        btn.classList.add('active');
      }
      if (btn.classList.contains('dislike') && existingRating === 'dislike') {
        btn.classList.add('active');
      }
    }
  });
}

// 发送反馈
async function sendFeedback(messageId, isLike) {
  try {
    const response = await fetch(`${API_BASE_URL}/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.apiKey}`
      },
      body: JSON.stringify({ messageId, isLike })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || '反馈提交失败');
    }
    
    // 更新本地状态
    state.ratedMessages.set(messageId, isLike ? 'like' : 'dislike');
    localStorage.setItem('ratedMessages', 
      JSON.stringify(Array.from(state.ratedMessages.entries())));
  } catch (error) {
    console.error('反馈提交失败:', error);
  }
}

// 添加打字指示器
function addTypingIndicator(agent) {
  const typingId = `typing-${agent.id}`;
  const typingElement = document.createElement('div');
  typingElement.className = 'message message-ai';
  typingElement.id = typingId;
  typingElement.innerHTML = `
    <div class="message-header">
      <i class="fas ${agent.icon}"></i>
      <span>${agent.name}助手</span>
    </div>
    <div class="typing-indicator">
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    </div>
  `;
  
  dom.chatMessages.appendChild(typingElement);
  scrollToBottom();
  state.isTyping = true;
}

// 移除打字指示器
function removeTypingIndicator(agentId) {
  const typingElement = document.getElementById(`typing-${agentId}`);
  if (typingElement) {
    typingElement.remove();
  }
  state.isTyping = false;
}

// 加载聊天历史
async function loadChatHistory() {
  try {
    const response = await fetch(`${API_BASE_URL}/chats`, {
      headers: {
        'Authorization': `Bearer ${state.apiKey}`
      }
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || '加载聊天记录失败');
    }
    
    // 规范化聊天数据格式
    state.chats = (Array.isArray(data.chats) ? data.chats : []).map(chat => ({
      id: chat.id,
      title: chat.title || '未命名会话',
      messages: Array.isArray(chat.messages) ? chat.messages : [],
      createdAt: chat.created_at || chat.createdAt,
      updatedAt: chat.updated_at || chat.updatedAt
    }));
    
    renderChatHistory();
  } catch (error) {
    console.error('加载聊天记录错误:', error);
  }
}

// 渲染聊天历史
function renderChatHistory(searchTerm = '') {
  const filteredChats = searchTerm 
    ? state.chats.filter(chat => 
        chat.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (chat.messages && chat.messages.some(msg => 
          msg.content && msg.content.toLowerCase().includes(searchTerm.toLowerCase()))))
    : state.chats;
  
  // 按更新时间降序排序
  filteredChats.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  
  dom.chatHistory.innerHTML = filteredChats.map(chat => `
    <div class="chat-history-item ${chat.id === state.currentChatId ? 'active' : ''}" data-id="${chat.id}">
      <div class="chat-history-content">
        <i class="fas fa-comment"></i>
        ${chat.title}
        <span class="chat-time">${formatChatTime(chat.updatedAt || chat.createdAt)}</span>
      </div>
      <i class="fas fa-times delete-chat" data-id="${chat.id}" title="删除会话"></i>
    </div>
  `).join('');
  
  // 添加点击事件
  dom.chatHistory.querySelectorAll('.chat-history-item').forEach(item => {
    item.addEventListener('click', (e) => {
      // 如果点击的是删除按钮，不触发加载聊天
      if (e.target.classList.contains('delete-chat')) {
        e.stopPropagation();
        return;
      }
      const chatId = item.dataset.id;
      loadChat(chatId);
    });
  });

  // 添加删除按钮事件
  dom.chatHistory.querySelectorAll('.delete-chat').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const chatId = btn.dataset.id;
      if (confirm('确定要删除这个会话吗？')) {
        try {
          const response = await fetch(`${API_BASE_URL}/chats/${chatId}`, {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${state.apiKey}`
            }
          });

          if (!response.ok) {
            throw new Error('删除会话失败');
          }

          // 从状态中移除
          state.chats = state.chats.filter(chat => chat.id !== chatId);
          
          // 如果删除的是当前会话，清空当前会话
          if (state.currentChatId === chatId) {
            state.currentChatId = null;
            dom.currentChatTitle.textContent = '新会话';
            dom.chatMessages.innerHTML = '';
            showWelcomeMessage();
          }

          // 重新渲染历史记录
          renderChatHistory(dom.searchChats.value);
        } catch (error) {
          console.error('删除会话错误:', error);
          alert('删除会话失败');
        }
      }
    });
  });
}

// 加载指定聊天
async function loadChat(chatId) {
  try {
    const response = await fetch(`${API_BASE_URL}/chats/${chatId}`, {
      headers: {
        'Authorization': `Bearer ${state.apiKey}`
      }
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || '加载聊天失败');
    }

    // 确保消息是数组格式
    const messages = Array.isArray(data.messages) ? data.messages : 
                   (Array.isArray(data.chat?.messages) ? data.chat.messages : []);

    // 更新当前聊天
    state.currentChatId = chatId;
    dom.currentChatTitle.textContent = data.title || data.chat?.title || '未命名会话';
    dom.chatMessages.innerHTML = '';
    
    // 渲染所有消息（包括AI消息）
    messages.forEach(msg => {
      if (msg.sender === 'user') {
        addUserMessage(msg.content);
      } else if (msg.sender === 'ai') {
        const agent = AGENTS.find(a => a.id === msg.agent_id) || 
                     AGENTS.find(a => a.id === 'general'); // 默认使用通用助手
        if (agent) {
          addAIMessage(agent, msg.content, msg.references || []);
        }
      }
    });
    
    scrollToBottom();
  } catch (error) {
    console.error('加载聊天错误:', error);
    alert(`加载聊天失败: ${error.message}`);
  }
}

// 格式化聊天时间
function formatChatTime(timestamp) {
  if (!timestamp) return '刚刚';

  try {
    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return '刚刚';

    const now = new Date();

    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    } else if (date.getFullYear() === now.getFullYear()) {
      return date.toLocaleDateString([], {month: 'short', day: 'numeric'});
    } else {
      return date.toLocaleDateString([], {year: 'numeric', month: 'short', day: 'numeric'});
    }
  } catch (e) {
    return '刚刚';
  }
}

// 保存当前聊天
async function saveCurrentChat() {
  if (!state.currentChatId) return;
  
  try {
    const response = await fetch(`${API_BASE_URL}/chats/${state.currentChatId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.apiKey}`
      },
      body: JSON.stringify({
        title: dom.currentChatTitle.textContent || '未命名聊天'
      })
    });
    
    if (!response.ok) {
      throw new Error('保存聊天失败');
    }
    
    // 显示保存成功提示
    const saveBtn = dom.saveChat;
    const originalText = saveBtn.innerHTML;
    saveBtn.innerHTML = '<i class="fas fa-check"></i> 已保存';
    saveBtn.disabled = true;
    
    setTimeout(() => {
      saveBtn.innerHTML = originalText;
      saveBtn.disabled = false;
    }, 2000);
  } catch (error) {
    console.error('保存聊天错误:', error);
  }
}

// 显示欢迎消息
function showWelcomeMessage() {
  dom.chatMessages.innerHTML = `
    <div class="welcome-message">
      <h3>欢迎使用教务AI问答助手，${state.currentUser.username}！</h3>
      <p>我是您的智能教务助手，可以为您提供以下方面的帮助：</p>
      <ul>
        <li>学校政策与规章制度查询</li>
        <li>选课与学分相关问题</li>
        <li>学籍与成绩管理</li>
        <li>毕业与学位申请</li>
        <li>校园生活与服务</li>
      </ul>
      <p>请从左侧选择智能体开始咨询。</p>
    </div>
  `;
}

// 滚动到底部
function scrollToBottom() {
  dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
}

// 初始化应用
document.addEventListener('DOMContentLoaded', init);