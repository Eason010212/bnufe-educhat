// 配置参数
const DEEPSEEK_API_KEY = 'sk-f847e913edd24beab1ce626d5ab1b46d'; // 替换为真实API密钥
const BACKEND_API = '';
const API_ENDPOINT = 'https://api.deepseek.com/v1/chat/completions';

// 智能体配置增强
const AGENTS = {
    general: {
        name: '通用问答助手',
        model: 'deepseek-chat',
        temperature: 0.7,
        systemPrompt: '你是一个校园通用问答助手，用中文回答各类校园生活问题。问题：{question}。相关资料：{context}。',
        icon: 'static/img/logo.png'
    },
    course: {
        name: '课程问答助手',
        model: 'deepseek-chat',
        temperature: 0.5,
        systemPrompt: '你是一个课程信息专家，专门回答课程安排、教学大纲、考试信息等问题。问题：{question}。相关资料：{context}。'
    },
    scholarship: {
        name: '奖助信息助手',
        model: 'deepseek-chat',
        temperature: 0.6,
        systemPrompt: '你是一个奖助政策专家，回答奖学金、助学金、助学贷款相关问题。问题：{question}。相关资料：{context}。'
    },
    degree: {
        name: '学位申请助手',
        model: 'deepseek-chat',
        temperature: 0.4,
        systemPrompt: '你是一个学位申请专家，处理毕业要求、学位申请流程等问题。问题：{question}。相关资料：{context}。'
    }
};

let currentAgent = 'general';
let isGenerating = false;
let chatHistory = {
    general: [],
    course: [],
    scholarship: [],
    degree: []
};

// 切换智能体逻辑
function switchAgent(agentId) {
    currentAgent = agentId;
    document.querySelectorAll('.agent-item').forEach(item => {
        item.classList.toggle('active', item.dataset.agent === agentId);
    });
    document.getElementById('messageInput').value = `@${AGENTS[agentId].name} `;
    document.getElementById('chatContainer').scrollTop = document.getElementById('chatContainer').scrollHeight;
}

// 发送消息逻辑
async function sendMessage() {
    if (isGenerating) return;
    
    const input = document.getElementById('messageInput');
    const message = input.value.trim();
    if (!message) return;

    isGenerating = true;
    input.disabled = true;
    switchAgent(currentAgent);
    try {
        // 添加用户消息
        addMessage(message, 'user');

        // 第一步：获取检索结果
        const searchResponse = await fetch(`${BACKEND_API}/api/search`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ query: message })
        });
        
        if (!searchResponse.ok) throw new Error('检索失败');
        const { contexts, sources } = await searchResponse.json();

        // 显示检索上下文
        displayRetrievedContexts(contexts, sources);

        // 第二步：生成最终回答
        const botMessage = createBotMessageContainer();
        await streamGenerateAnswer(message, contexts, botMessage);

        // 保存到历史记录
        chatHistory[currentAgent].push(
            { role: 'user', content: message },
            { role: 'assistant', content: botMessage.content.innerHTML }
        );

    } catch (error) {
        addMessage(`请求失败: ${error.message}`, 'bot');
    } finally {
        isGenerating = false;
        input.disabled = false;
        input.focus();
    }
}

// 显示检索结果
function displayRetrievedContexts(contexts, sources) {
    const container = document.getElementById('chatContainer');
    
    contexts.forEach((text, index) => {
        const contextDiv = document.createElement('div');
        contextDiv.className = 'rag-context';
        contextDiv.innerHTML = `
            <div class="context-source">
                <i class="bi bi-file-text"></i>
                来源：${sources[index]}
            </div>
            <div class="context-content">${truncateText(text, 150)}</div>
        `;
        container.appendChild(contextDiv);
    });
}

// 流式生成答案
async function streamGenerateAnswer(question, contexts, botMessage) {        
    const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${DEEPSEEK_API_KEY}`
        },
        body: JSON.stringify({
            model: AGENTS[currentAgent].model,
            messages: [
                { 
                    role: "system", 
                    content: AGENTS[currentAgent].systemPrompt
                        .replace('{context}', contexts.join('\n'))
                        .replace('{question}', question)
                },
                ...chatHistory[currentAgent],
                { role: "user", content: question }
            ],
            temperature: AGENTS[currentAgent].temperature,
            stream: true,
            max_tokens: 1024
        })
    });

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullResponse = '';

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        
        while (buffer.includes('\n')) {
            const line = buffer.substring(0, buffer.indexOf('\n'));
            buffer = buffer.substring(buffer.indexOf('\n') + 1);
            
            if (line.startsWith('data: ')) {
                try {
                    const data = JSON.parse(line.substring(6));
                    if (data.choices[0].delta.content) {
                        fullResponse += data.choices[0].delta.content;
                        updateBotMessage(botMessage, fullResponse);
                    }
                } catch (e) {
                    console.warn('解析错误:', e);
                }
            }
        }
    }
}

// 辅助函数
function truncateText(text, maxLength) {
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

// 创建机器人消息容器
function createBotMessageContainer() {
    const container = document.getElementById('chatContainer');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message';
    const icon = document.createElement('img');
    icon.src = AGENTS[currentAgent].icon;
    icon.className = 'dia-agent-icon';
    const bubble = document.createElement('div');
    bubble.className = 'bubble bot-bubble';
    
    const content = document.createElement('div');
    const typing = document.createElement('div');
    typing.className = 'typing-indicator';
    typing.innerHTML = `
        <div class="dot-flashing"></div>
        <div class="dot-flashing"></div>
        <div class="dot-flashing"></div>
    `;
    const timeDiv = document.createElement('div');
    timeDiv.className = 'text-muted mt-2 small';
    timeDiv.textContent = `${new Date().toLocaleTimeString()} | ${AGENTS[currentAgent].name}`;
    bubble.appendChild(content);
    bubble.appendChild(typing);
    bubble.appendChild(timeDiv);
    messageDiv.appendChild(icon);
    messageDiv.appendChild(bubble);
    container.appendChild(messageDiv);

    container.scrollTop = container.scrollHeight;
    
    return { messageDiv, bubble, content, typing };
}

// 更新消息内容
function updateBotMessage(botMessage, content) {
    botMessage.content.innerHTML = content
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // 加粗
        .replace(/\*(.*?)\*/g, '<em>$1</em>')             // 斜体
        .replace(/\n/g, '<br>');
    
    if (content.length > 0 && botMessage.typing) {
        botMessage.typing.remove();
    }
    
    document.getElementById('chatContainer').scrollTop = document.getElementById('chatContainer').scrollHeight;
}

// 添加消息到界面
function addMessage(content, sender) {
    const container = document.getElementById('chatContainer');
    const isBot = sender === 'bot';
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isBot ? '' : 'user-message'}`;

    const bubble = document.createElement('div');
    bubble.className = `bubble ${isBot ? 'bot-bubble' : 'user-bubble'}`;
    
    const contentDiv = document.createElement('div');
    contentDiv.innerHTML = content.replace(/@(\w+)/g, '<span class="text-primary">@$1</span>');

    const timeDiv = document.createElement('div');
    timeDiv.className = 'text-muted mt-2 small';
    timeDiv.textContent = `${new Date().toLocaleTimeString()} | ${isBot ? AGENTS[currentAgent].name : '我'}`;

    bubble.appendChild(contentDiv);
    bubble.appendChild(timeDiv);
    messageDiv.appendChild(bubble);
    container.appendChild(messageDiv);

    container.scrollTop = container.scrollHeight;
}

updateBotMessage(createBotMessageContainer(), "你好，欢迎来到教育学部教务智能群聊~")