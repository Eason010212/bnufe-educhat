// 配置参数
var DEEPSEEK_API_KEY = ''; // 替换为真实API密钥
const BACKEND_API = '';
var USER_ID = '';
// 随机生成一个session_id
const SESSION_ID = Math.random().toString(36).substring(2, 15);
var message_seq = 0;
// 弹出一个临时的登录框,artDialog
function login() {
    const dialog1 = dialog({
        content: `
            <form id="login-form">
                <div class="form-group">
                    <label for="username" style="margin-bottom:5px">用户名</label>
                    <input type="text" class="form-control" id="username" name="username" required>
                </div> 
                <div class="form-group">
                    <label for="password" style="margin-bottom:5px">密码</label>
                    <input type="password" class="form-control" id="password" name="password" required>
                </div>
                <button type="submit" class="btn btn-primary">登录</button>
            </form>
        `,
        cancel: false,
        // 自定义样式
        className: 'custom-dialog',
    });
    const form = document.getElementById('login-form');
    form.addEventListener('submit', function(event) {
        event.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        // 请求/login接口，将返回的api_key存储到变量
        fetch('/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        })
        .then(response => response.json())
        .then(data => {
            if (data.message == "Login successful") {
                DEEPSEEK_API_KEY = data.api_key;
                USER_ID = username;
                dialog1.close(); // 关闭对话框
            } else {
                alert(data.message);
            }
        })
    })
    dialog1.showModal();
}
login();

const API_ENDPOINT = 'https://api.siliconflow.cn/v1/chat/completions';

// 智能体配置增强
const AGENTS = {
    general: {
        name: '通用问答助手',
        model: 'Qwen/Qwen2.5-72B-Instruct',
        temperature: 0.7,
        systemPrompt: '你是一个校园通用问答助手，用中文回答各类校园生活问题。问题：{question}。',
        icon: 'static/img/logo.png'
    },
    course: {
        name: '课程问答助手',
        model: 'Qwen/Qwen2.5-72B-Instruct',
        temperature: 0.5,
        systemPrompt: '你是一个课程信息专家，专门回答课程安排、教学大纲、考试信息等问题。问题：{question}。相关资料：{context}。',
        icon: 'static/img/course-agent.jpg'
    },
    scholar: {
        name: '奖助信息助手',
        model: 'Qwen/Qwen2.5-72B-Instruct',
        temperature: 0.6,
        systemPrompt: '你是一个奖助政策专家，回答奖学金、助学金、助学贷款相关问题。问题：{question}。相关资料：{context}。',
        icon: 'static/img/scholar-agent.jpg'
    },
    degree: {
        name: '学位申请助手',
        model: 'Qwen/Qwen2.5-72B-Instruct',
        temperature: 0.4,
        systemPrompt: '你是一个学位申请专家，处理毕业要求、学位申请流程等问题。问题：{question}。相关资料：{context}。',
        icon: 'static/img/degree-agent.jpg'
    }
};

let currentAgent = 'general';
let isGenerating = false;
let chatHistory = {
    general: [],
    course: [],
    scholar: [],
    degree: []
};

function toggleAgentIconActivation(iconId, activate) {
    const icon = document.getElementById(iconId); // 获取目标图标
    if (!icon) {
        console.error(`Icon with ID ${iconId} not found!`);
        return;
    }

    if (activate) {
        icon.classList.add('active'); // 添加激活样式
    } else {
        icon.classList.remove('active'); // 移除激活样式
    }
}

// 发送消息逻辑
async function sendMessage() {
    if (isGenerating) return;
    
    const input = document.getElementById('messageInput');
    currentAgent = 'general'
    const message = input.value.trim();
    // 清空输入框
    input.value = '';
    if (!message) return;

    isGenerating = true;
    toggleAgentIconActivation('general', true);
    input.disabled = true;
    try {
        // 添加用户消息
        addMessage(message, 'user');
        // 请求saveMessage接口
        fetch('/saveMessage', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ content: message, userid: USER_ID, sessionid: SESSION_ID, role: 'user', seq: message_seq }),
            success: (response) => {
                console.log(response)
            }
        });
        message_seq += 1;
        input.innerHTML = "";
        var botMessage = createBotMessageContainer()
        var prompt = `请判断以下问题的类型，只回答“课程”或“奖助”或“学位”或“通用”。
        问题：${message}
        问题类型：`;
        const typeResponse = await fetch(API_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${DEEPSEEK_API_KEY}`
            },
            body: JSON.stringify({
                model: AGENTS.general.model,
                messages: [
                    { role: "user", content: prompt }
                ],
                temperature: AGENTS.general.temperature,
                stream: false
            })
        });
        switch ((await typeResponse.json()).choices[0].message.content) {
            case '课程':
                currentAgent = 'course';
                updateBotMessage(botMessage, "根据您的问题，即将接入课程问答助手为您回答。");
                break;
            case '奖助':
                currentAgent = 'scholar';
                updateBotMessage(botMessage, "根据您的问题，即将接入奖助信息助手为您回答。");
                break;
            case '学位':
                currentAgent = 'degree';
                updateBotMessage(botMessage, "根据您的问题，即将接入学位申请助手为您回答。");
                break;
            default:
                currentAgent = 'general';
        }
        toggleAgentIconActivation('general', false);
        toggleAgentIconActivation(`${currentAgent}`, true);
        // 第一步：获取检索结果
        if (currentAgent != 'general') {
            const searchResponse = await fetch(`${BACKEND_API}/api/search`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ query: message })
            });
            if (!searchResponse.ok) throw new Error('检索失败');
            const { contexts, sources } = await searchResponse.json();
            // 显示检索上下文
            displayRetrievedContexts(contexts, sources);
            botMessage = createBotMessageContainer();
            await streamGenerateAnswer(message, contexts, botMessage);
        }

        // 第二步：生成最终回答
        if (currentAgent == 'general') {
            await streamGenerateAnswer(message, [], botMessage);
        }
        toggleAgentIconActivation(`${currentAgent}`, false);
        

        // 保存到历史记录
        chatHistory[currentAgent].push(
            { role: 'user', content: message },
            { role: 'assistant', content: botMessage.content.innerHTML }
        );
        // 请求saveMessage接口
        fetch('/saveMessage', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ content: botMessage.content.innerHTML, userid: USER_ID, sessionid: SESSION_ID, role: currentAgent, seq: message_seq })
            }
        ).then(response => {
            // get json response
            return response.json();
        }).then(data => {
            var dialogId = data.dialogid;
            if (!botMessage.content.querySelector('.thumbs-container')) {
                const thumbsContainer = document.createElement('div');
                thumbsContainer.className = 'thumbs-container';
            
                const ratingText = document.createElement('span');
                ratingText.className = 'rating-text';
                ratingText.textContent = '这个回答有帮助吗？';
                thumbsContainer.appendChild(ratingText);
            
                const thumbsUp = document.createElement('button');
                thumbsUp.className = 'rating-btn thumbs-up';
                thumbsUp.title = '有帮助';
                thumbsUp.innerHTML = '👍';
                thumbsUp.onclick = function() {
                    this.classList.toggle('selected');
                    this.parentNode.querySelector('.thumbs-down').classList.remove('selected');
                    fetch('/saveComment', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            userid: USER_ID,
                            sessionid: SESSION_ID,
                            dialogid: dialogId,
                            level: 1
                        })
                    });
                };
                thumbsContainer.appendChild(thumbsUp);
            
                const thumbsDown = document.createElement('button');
                thumbsDown.className = 'rating-btn thumbs-down';
                thumbsDown.title = '需改进';
                thumbsDown.innerHTML = '👎';
                thumbsDown.onclick = function() {
                    this.classList.toggle('selected');
                    this.parentNode.querySelector('.thumbs-up').classList.remove('selected');
                    fetch('/saveComment', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            userid: USER_ID,
                            sessionid: SESSION_ID,
                            dialogid: dialogId,
                            level: 0
                        })
                    });
                };
                thumbsContainer.appendChild(thumbsDown);
                botMessage.content.appendChild(thumbsContainer);
            }
    })
        message_seq += 1;

    } catch (error) {
        addMessage(`请求失败: ${error.message}`, 'bot');
    } finally {
        isGenerating = false;
        input.disabled = false;
        input.focus();
    }
}
function quickQuestion(question) {
    const input = document.getElementById('messageInput');
    input.value = question; // 将问题填入输入框
    sendMessage(); // 直接发送问题
}
// 显示检索结果
function displayRetrievedContexts(contexts, sources) {
    const container = document.getElementById('chatContainer');
    
    // 创建折叠标题
    const summaryDiv = document.createElement('div');
    summaryDiv.className = 'rag-summary';
    summaryDiv.innerHTML = `
        <i class="bi bi-file-text"></i>
        检索到${sources.length}条参考内容
    `;
    container.appendChild(summaryDiv);

    // 创建折叠内容容器
    const contextContainer = document.createElement('div');
    contextContainer.className = 'rag-context-container';
    contextContainer.style.display = 'none'; // 默认隐藏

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
        contextContainer.appendChild(contextDiv);
    });

    container.appendChild(contextContainer);

    // 添加点击事件来展开/折叠
    summaryDiv.addEventListener('click', () => {
        if (contextContainer.style.display === 'none') {
            contextContainer.style.display = 'block';
        } else {
            contextContainer.style.display = 'none';
        }
    });
}

// 截断文本
function truncateText(text, maxLength) {
    if (text.length > maxLength) {
        return text.substring(0, maxLength) + '...';
    }
    return text;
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
                        updateBotMessage(botMessage, fullResponse,false);
                    }
                } catch (e) {
                    console.warn('解析错误:', e);
                }
            }
        }
    }
    //消息完全生成后，使用isComplete:true 更新一次
    updateBotMessage(botMessage, fullResponse, true);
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

function updateBotMessage(botMessage, content, isComplete = false) {
    // 更新消息内容
    botMessage.content.innerHTML = content
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br>');
    
    if (content.length > 0 && botMessage.typing) {
        botMessage.typing.remove();
    }

    // 只在消息完全加载完成时添加评分组件
    

    // 保持滚动到底部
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