// 配置参数
var DEEPSEEK_API_KEY = ''; // 替换为真实API密钥
const BACKEND_API = '';
var USER_ID = '';
var VERSION = 'v0.2';
// 随机生成一个session_id
var SESSION_ID = Math.random().toString(36).substring(2, 15);
var message_seq = 0;

const RAG_ICON = '<svg data-v-933efebc="" xmlns="http://www.w3.org/2000/svg" class="icon rag-icon" viewBox="0 0 1024 1024"><path fill="currentColor" d="M183.255 363.315c41.78-30.064 90.767-39.731 123.945-39.731h81.92a36.864 36.864 0 1 1 0 73.728H307.2c-21.381 0-54.313 6.717-80.855 25.805-24.658 17.776-46.121 47.636-46.121 101.171s21.463 83.395 46.121 101.171c26.542 19.088 59.474 25.805 80.855 25.805h81.92a36.864 36.864 0 1 1 0 73.728H307.2c-33.178 0-82.207-9.667-123.945-39.731-43.581-31.417-76.759-83.436-76.759-160.973s33.178-129.597 76.759-160.973m414.761-2.867a36.864 36.864 0 0 1 36.864-36.864h81.92c33.178 0 82.166 9.667 123.945 39.731 43.622 31.376 76.759 83.436 76.759 160.973s-33.178 129.556-76.759 160.973c-41.78 30.064-90.726 39.731-123.945 39.731h-81.92a36.864 36.864 0 0 1 0-73.728h81.92c21.422 0 54.313-6.717 80.855-25.805 24.658-17.776 46.121-47.636 46.121-101.171s-21.463-83.436-46.121-101.171c-26.542-19.088-59.433-25.805-80.855-25.805h-81.92a36.864 36.864 0 0 1-36.864-36.864m-286.72 163.84a36.864 36.864 0 0 1 36.864-36.864h327.68a36.864 36.864 0 1 1 0 73.728H348.16a36.864 36.864 0 0 1-36.864-36.864"></path></svg>'

const OFFLINE_ROUTE = {
    'course': {
        '李娟': ['主管学术型博士生教务管理、学术型硕士生招生', '英东楼242', '010-58802069', 'lijuan63@bnu.edu.cn'],
        '刘伟': ['教育学部教学办公室主任', '英东楼253', '010-58804091', 'liuwei@bnu.edu.cn'],
        '沈一心': ['学术型硕士课程/学籍/学位授予管理', '英东楼244', '010-58805122', 'yixinshen@bnu.edu.cn'],
        '吴雨桐': ['本科课程管理等', '英东楼251', '010-58804098', 'yutongwoo@bnu.edu.cn'],
        '姚艳清': ['教育硕士招生、学籍、学位授予管理', '英东楼244', '010-58804092', 'yaoyanqing@bnu.edu.cn'],
        '喻红': ['教育专业硕士教务、实习实践管理等', '英东楼244', '010-58805122', 'yuhong@bnu.edu.cn'],
        '赵娜': ['教育学部教学办公室副主任、教育博士教务管理、学部人才培养项目管理、教学项目评审等', '英东楼253', '010-58804091', 'zhaona244@bnu.edu.cn']
    },
    'scholar': {
        '刘楠楠': ['本科招生、实践教学管理', '英东楼251', '010-58804098', ''],
        '刘伟': ['教育学部教学办公室主任', '英东楼253', '010-58804091', 'liuwei@bnu.edu.cn'],
        '肖潇': ['国际项目教务管理，公派留学等', '英东楼242', '010-58805122', 'xiaox@bnu.edu.cn'],
        '喻红': ['教育专业硕士教务、实习实践管理等', '英东楼244', '010-58805122', 'yuhong@bnu.edu.cn'],
        '赵娜': ['教育学部教学办公室副主任、教育博士教务管理、学部人才培养项目管理、教学项目评审等', '英东楼253', '010-58804091', 'zhaona244@bnu.edu.cn']
    },
    'degree': {
        '李娟': ['主管学术型博士生教务管理、学术型硕士生招生', '英东楼242', '010-58802069', 'lijuan63@bnu.edu.cn'],
        '刘伟': ['教育学部教学办公室主任', '英东楼253', '010-58804091', 'liuwei@bnu.edu.cn'],
        '沈一心': ['学术型硕士课程/学籍/学位授予管理', '英东楼244', '010-58805122', 'yixinshen@bnu.edu.cn'],
        '吴雨桐': ['本科课程管理等', '英东楼251', '010-58804098', 'yutongwoo@bnu.edu.cn'],
        '姚艳清': ['教育硕士招生、学籍、学位授予管理', '英东楼244', '010-58804092', 'yaoyanqing@bnu.edu.cn'],
        '赵娜': ['教育学部教学办公室副主任、教育博士教务管理、学部人才培养项目管理、教学项目评审等', '英东楼253', '010-58804091', 'zhaona244@bnu.edu.cn']
    }
}

// 弹出一个临时的登录框,artDialog
function login() {
    // 检查 localStorage 中是否有保存的用户名和密码
    const savedUsername = localStorage.getItem('username');
    const savedPassword = localStorage.getItem('password');

    const dialog1 = dialog({
        content: `
            <form id="login-form">
                <div class="form-group">
                    <label for="username" style="margin-bottom:5px">用户名</label>
                    <input type="text" class="form-control" id="username" name="username" required value="${savedUsername || ''}">
                </div> 
                <div class="form-group">
                    <label for="password" style="margin-bottom:5px">密码</label>
                    <input type="password" class="form-control" id="password" name="password" required value="${savedPassword || ''}">
                </div>
                <button type="submit" class="btn btn-primary">登录</button>
            </form>
        `,
        cancel: false,
        className: 'custom-dialog',
    });
    // 如果有保存的用户名和密码，则直接登录
    
    const form = document.getElementById('login-form');
    form.addEventListener('submit', function(event) {
        event.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        // 请求 /login 接口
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
                // 存储 api_key 和用户信息
                DEEPSEEK_API_KEY = data.api_key;
                USER_ID = username;
                var user_seq = parseInt(USER_ID.replace("user", ""));
                // #userid 显示用户id
                document.getElementById('userid').textContent = `用户ID: ${USER_ID}`;
                document.getElementById('version').textContent = `版本: ${VERSION}`;
                // 将用户名和密码存储到 localStorage
                localStorage.setItem('username', username);
                localStorage.setItem('password', password);
                loadMessages(function(){
                    dialog1.close(); // 关闭对话框
                })
            } else {
                alert(data.message);
            }
        })
        .catch(error => {
            console.error('登录失败:', error);
            alert('登录失败，请检查网络或联系管理员。');
        });
    });
    dialog1.showModal();
    if (savedUsername && savedPassword) {
        // 点击登录按钮，type=submit
        // 查找内容为“登录”的按钮，然后模拟点击
        var buttons = document.querySelectorAll('button');
        for (var i = 0; i < buttons.length; i++) {
            if (buttons[i].textContent === '登录') {
                buttons[i].click();
                break;
            }
        }
    }
}
login();
function logout() {
    // 清除 localStorage 中的用户名和密码
    localStorage.removeItem('username');
    localStorage.removeItem('password');
    window.location.reload();
}


function showContext(content, source) {
    // 创建一个 div 容器来包裹内容
    const contentDiv = document.createElement("div");
    contentDiv.innerHTML = content;
    // 文字左对齐
    contentDiv.style.textAlign = 'left';

    // 创建对话框内容
    const dialogContent = `
        <div class="dia-div">
            <p>来源：${source}</p>
            <p>内容</p>
            ${contentDiv.outerHTML} <!-- 将 content 包裹在 div 中 -->
        </div>
    `;

    // 创建并显示对话框
    var dialog2 = dialog({
        content: dialogContent,
        width: 600,
        className: 'custom-dialog'
    });
    dialog2.showModal();
    // 向.dia-div中添加关闭按钮
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '关闭';
    closeBtn.className = 'btn btn-danger';
    closeBtn.addEventListener('click', function() {
        dialog2.close().remove();
    })
    document.querySelector('.dia-div').appendChild(closeBtn);
}

const API_ENDPOINT = 'https://api.siliconflow.cn/v1/chat/completions';

// 智能体配置增强
const AGENTS = {
    general: {
        name: '通用问答助手',
        model: 'Pro/deepseek-ai/DeepSeek-V3',
        temperature: 0.7,
        systemPrompt: '你是一个校园通用问答助手，用中文回答各类校园生活问题。问题：{question}。',
        icon: 'static/img/general-agent.jpg',
        tools: []
    },
    course: {
        name: '课程问答助手',
        model: 'Pro/deepseek-ai/DeepSeek-V3',
        temperature: 0.7,
        systemPrompt: '你是一个课程信息专家，专门回答课程安排、教学大纲、考试信息等问题。问题：{question}。参考资料：{context}。\n在你的回答中，如果你需要引用参考资料，请在引用位置添加“<ref>序号</ref>”的引用。如果同时有多个引用，请添加多个单独的引用标记。',
        icon: 'static/img/course-agent.jpg',
        tools: ['/queryCourse']
    },
    scholar: {
        name: '奖助信息助手',
        model: 'Pro/deepseek-ai/DeepSeek-V3',
        temperature: 0.7,
        systemPrompt: '你是一个奖助政策专家，回答奖学金、助学金、助学贷款相关问题。问题：{question}。参考资料：{context}。\n在你的回答中，如果你需要引用参考资料，请在引用位置添加“<ref>序号</ref>”的引用。如果同时有多个引用，请添加多个单独的引用标记。',
        icon: 'static/img/scholar-agent.jpg',
        tools: []
    },
    degree: {
        name: '学位申请助手',
        model: 'Pro/deepseek-ai/DeepSeek-V3',
        temperature: 0.7,
        systemPrompt: '你是一个学位申请专家，处理毕业要求、学位申请流程等问题。问题：{question}。参考资料：{context}。\n在你的回答中，如果你需要引用参考资料，请在引用位置添加“<ref>序号</ref>”的引用。如果同时有多个引用，请添加多个单独的引用标记。',
        icon: 'static/img/degree-agent.jpg',
        tools: []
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
        var botMessage = createBotMessageContainer("正在为您匹配智能体，请稍等")
        var prompt = `请判断以下问题的类型，直接回答“课程”或“奖助”或“学位”或“通用”。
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
                break;
            case '奖助':
                currentAgent = 'scholar';
                break;
            case '学位':
                currentAgent = 'degree';
                break;
            default:
                currentAgent = 'general';
        }
        if (currentAgent != 'general') {
            var teachers = OFFLINE_ROUTE[currentAgent]
            var teacherPrompt = ''
            for (var teacher in teachers) {
                teacherPrompt += `姓名：${teacher}；工作：${teachers[teacher][0]}` + '\n'
            }
            var prompt2 = `判断哪个老师最适合回答问题，直接回答老师姓名。
            问题：${message}
            老师信息：${teacherPrompt}
            老师姓名：`;
            const teacherResponse = await fetch(API_ENDPOINT, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${DEEPSEEK_API_KEY}`
                },
                body: JSON.stringify({
                    model: AGENTS.general.model,
                    messages: [
                        { role: "user", content: prompt2 }
                    ],
                    temperature: AGENTS.general.temperature,
                    stream: false
                })
            });
            var teacherName = (await teacherResponse.json()).choices[0].message.content
            if (teacherName in teachers) {
                var teacherInfo = teachers[teacherName]
                var teacherPrompt2 = `
                教师姓名：${teacherName}
                教师职务：${teacherInfo[0]}
                办公地点：${teacherInfo[1]}
                办公电话：${teacherInfo[2]}
                办公邮箱：${teacherInfo[3]}`
                if(currentAgent == 'course'){
                    updateBotMessage(botMessage, "根据您的问题，即将接入课程问答助手为您回答。同时，为您提供相关教师信息：\n"+ teacherPrompt2);
                }else if(currentAgent == 'degree'){
                    updateBotMessage(botMessage, "根据您的问题，即将接入学位申请助手为您回答。同时，为您提供相关教师信息：\n"+ teacherPrompt2);
                }else if(currentAgent == 'scholar'){
                    updateBotMessage(botMessage, "根据您的问题，即将接入奖助信息助手为您回答。同时，为您提供相关教师信息：\n"+ teacherPrompt2);
                }
            }
            else{
                if(currentAgent == 'course'){
                    updateBotMessage(botMessage, "根据您的问题，即将接入课程问答助手为您回答。");
                }
                else if(currentAgent == 'degree'){
                    updateBotMessage(botMessage, "根据您的问题，即将接入学位申请助手为您回答。");
                }
                else if(currentAgent == 'scholar'){
                    updateBotMessage(botMessage, "根据您的问题，即将接入奖助信息助手为您回答。");
                }
            }
        }
        toggleAgentIconActivation('general', false);
        toggleAgentIconActivation(`${currentAgent}`, true);
        // 第一步：获取检索结果
        if (currentAgent != 'general') {
            var toolRes = ""
            if(AGENTS[currentAgent].tools.length > 0){
                const toolResponse = await fetch(`${BACKEND_API}${AGENTS[currentAgent].tools[0]}`, {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({ query: message})
                });
                if (!toolResponse.ok) throw new Error('工具调用失败');
                const toolResult = await toolResponse.json();
                if(toolResult['courses'].length>0)
                {
                    var columns = ['课程名', '课程分类', '课程代码', '教师', '学分', '班级号', '周次', '时间', '地点', '课程大纲']
                    var tableData = []
                    for (var i = 0; i < toolResult['courses'].length; i++) {
                        var course = toolResult['courses'][i]
                        var row = []
                        row.push(course['text'])
                        row.push(course['metadata']['Course'])
                        row.push(course['metadata']['Course Code'])
                        row.push(course['metadata']['Instructor'])
                        row.push(course['metadata']['Credits'])
                        row.push(course['metadata']['Class number'])
                        row.push(course['metadata']['Weeks'])
                        row.push(course['metadata']['Class Time'])
                        row.push(course['metadata']['Venue'])
                        row.push("<a href='" + course['metadata']['URL'] + "' target='_blank' class='btn btn-primary'>点击查看</a>")
                        tableData.push(row)
                    }
                    toolRes = "查询到相关课程：" + JSON.stringify(tableData) + "。"
                    updateBotMessage(createBotMessageContainer(), createTextTable(columns, tableData))
                }
            }
            const searchResponse = await fetch(`${BACKEND_API}/api/search`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ query: message })
            });
            if (!searchResponse.ok) throw new Error('检索失败');
            const { contexts, sources } = await searchResponse.json();
            // 显示检索上下文
            displayRetrievedContexts(contexts, sources);
            botMessage = createBotMessageContainer('正在为您检索相关信息，请稍等');
            await streamGenerateAnswer(message, contexts, sources, botMessage, toolRes);
        }

        // 第二步：生成最终回答
        if (currentAgent == 'general') {
            await streamGenerateAnswer(message, [], [], botMessage);
        }
        toggleAgentIconActivation(`${currentAgent}`, false);
        

        // 保存到历史记录
        chatHistory[currentAgent].push(
            { role: 'user', content: message },
            { role: 'assistant', content: botMessage.content.innerHTML.replace(/<a[\s\S]*?<\/svg><\/a>/g, '') }
        );
        // 请求saveMessage接口
        fetch('/saveMessage', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ content: botMessage.content.innerHTML.replace(/<a[\s\S]*?<\/svg><\/a>/g, ''), userid: USER_ID, sessionid: SESSION_ID, role: currentAgent, seq: message_seq })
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

function createTextTable(columns, tableData) {
    // 创建表格元素
    const table = document.createElement('table');
    // 添加Bootstrap表格样式
    table.className = 'table table-striped table-bordered';
    // 表格内部所有文本垂直居中
    table.style.verticalAlign = 'middle';
    
    // 创建表头
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    
    // 添加列标题
    columns.forEach(column => {
        const th = document.createElement('th');
        th.textContent = column;
        headerRow.appendChild(th);
    });
    
    thead.appendChild(headerRow);
    table.appendChild(thead);
    
    // 创建表格主体
    const tbody = document.createElement('tbody');
    
    // 添加数据行
    tableData.forEach(rowData => {
        const row = document.createElement('tr');
        
        // 添加每个单元格
        rowData.forEach(cellData => {
            const td = document.createElement('td');
            td.innerHTML = cellData || '';
            row.appendChild(td);
        });
        
        tbody.appendChild(row);
    });
    
    table.appendChild(tbody);
    
    return "查询到相关课程：\n" + table.outerHTML;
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
async function streamGenerateAnswer(question, contexts, sources, botMessage, toolRes = "") {       
    var contextStr = "";
    for (var i = 0; i < contexts.length; i++) {
        contextStr += (i + 1) + "：" + contexts[i] + "（来源：" + sources[i] + "）\n";
    }
    contextStr = contextStr + toolRes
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
                        .replace('{context}', contextStr)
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
                        updateBotMessage(botMessage, fullResponse, false, contexts, sources);
                    }
                } catch (e) {
                    console.warn('解析错误:', e);
                }
            }
        }
    }
    //消息完全生成后，使用isComplete:true 更新一次
    updateBotMessage(botMessage, fullResponse, true, contexts, sources);
}

// 辅助函数
function truncateText(text, maxLength) {
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

// 创建机器人消息容器
function createBotMessageContainer(waitPrompt = "") {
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
    typing.innerHTML = waitPrompt + `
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

function updateBotMessage(botMessage, content, isComplete = false, contexts = [], sources = []) {
    // 更新消息内容
    botMessage.content.innerHTML = content
        .replace(/<ref>(\d+)<\/ref>/g, (match, p1) => {
            const index = parseInt(p1, 10) - 1;
            var link = document.createElement('a');
            link.href = `javascript:showContext('${contexts[index]}', '${sources[index]}')`
            link.title = `查看参考资料: ${sources[index]}`;
            // svg icon
            link.innerHTML = RAG_ICON
            return link.outerHTML; 
        })
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br>')
        .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank">$1</a>')
        
    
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
    content = content.replace(/@(\w+)/g, '<span class="text-primary">@$1</span>');
    // 检测markdown超链接
    content = content.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank">$1</a>');
    contentDiv.innerHTML = content;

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

function newConversation() {
    // 创建新对话逻辑
    const conversationList = document.getElementById('conversation-list');
    SESSION_ID = Math.random().toString(36).substring(2, 15);
    const newConversation = document.createElement('div');
    newConversation.className = 'conversation-item active';
    newConversation.setAttribute('data-id', SESSION_ID);
    newConversation.innerHTML = `新对话 <span class="conversation-time">刚刚</span>`;
    
    // 添加新对话并置顶
    conversationList.insertBefore(newConversation, conversationList.firstChild);
    
    // 清空当前聊天内容
    document.querySelector('.chat-container').innerHTML = '';
    
    // 添加点击事件
    newConversation.addEventListener('click', function() {
        selectConversation(newConversation.getAttribute('data-id'))
    });

    selectConversation(SESSION_ID);
}

globalMessages = {}

function loadMessages(cb){
    $.ajax({
        url: '/getMessages',
        type: 'POST',
        contentType: 'application/json',
        data: JSON.stringify({ userid: USER_ID}),
        success: function(response) {
            var messages = response.messages;
            globalMessages = messages
            var sessionids = [];
            for (let i = 0; i < messages.length; i++) {
                if(sessionids.includes(messages[i].sessionid)){
                    continue;
                }
                sessionids.push(messages[i].sessionid);
                var conversation = document.createElement('div');
                conversation.className = 'conversation-item';
                conversation.setAttribute('data-id', messages[i].sessionid);
                conversation.innerHTML = `
                    ${messages[i].content.substring(0,9) + "..."}
                    <span class="conversation-time">${messages[i].create_time.substring(5,10)}</span>
                `;
                // 在列表的最前面添加新的对话
                document.getElementById('conversation-list').insertBefore(conversation, document.getElementById('conversation-list').firstChild);
                conversation.addEventListener('click', function() {
                    selectConversation(messages[i].sessionid);
                });
            }
            // 添加一个“新对话”，并选中
            var conversation = document.createElement('div');
            conversation.className = 'conversation-item';
            conversation.setAttribute('data-id', SESSION_ID);
            conversation.innerHTML = `
                新对话
                <span class="conversation-time">刚刚</span>
            `;
            document.getElementById('conversation-list').insertBefore(conversation, document.getElementById('conversation-list').firstChild);
            let sessionCopy = SESSION_ID
            conversation.addEventListener('click', function() {
                selectConversation(sessionCopy);
            });
            selectConversation(SESSION_ID);
            cb()
        },
        error: function(error) {
            console.error('Error fetching messages:', error);
        }
    })
}

function selectConversation(conversationId){
    // 选择对话逻辑
    var convName = '新对话'
    document.querySelectorAll('.conversation-item').forEach(item => {
        item.classList.remove('active');
        if(item.getAttribute('data-id') == conversationId) {
            item.classList.add('active');
            convName = item.innerHTML
        }
    });
    console.log(convName)

    // 清空当前聊天内容
    document.querySelector('.chat-container').innerHTML = '';
    var messages = globalMessages.filter(function(message) {
        return message.sessionid == conversationId;
    });
    var haveMessage = false
    messages.forEach(function(message) {
        haveMessage = true
        if(message.role == 'user'){
            addMessage(message.content, 'user');
        }else{
            currentAgent = message.role
            var botMessage = createBotMessageContainer();
            updateBotMessage(botMessage, message.content);
        }
    });
    if(!haveMessage){
        currentAgent = 'general'
        updateBotMessage(createBotMessageContainer(), "你好，欢迎来到教育学部教务智能群聊~")
    }
    SESSION_ID = conversationId
    $("#title").html(convName.split("<")[0])
}


// 为现有对话项添加点击事件
document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.conversation-item').forEach(item => {
        item.addEventListener('click', function() {
            const conversationId = this.getAttribute('data-id');
            selectConversation(conversationId);
        });
    });
});