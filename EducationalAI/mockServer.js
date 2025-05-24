const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { initializeDB, createTables, seedAgents, withRetry } = require('./db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'your-secret-key'; // 生产环境应该使用环境变量

// 中间件
app.use(cors());
app.use(bodyParser.json());

// 数据库连接
let db;
async function initServer() {
  db = await initializeDB();
  await createTables(db);
  await seedAgents(db);
  
  app.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
  });
}

// 用户认证中间件
async function authenticate(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: '未提供token' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await withRetry(() => db.get('SELECT * FROM users WHERE id = ?', [decoded.userId]));
    if (!user) return res.status(401).json({ error: '用户不存在' });
    
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ error: '无效token' });
  }
}

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

app.use(express.static('public'));

// 用户注册
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await withRetry(() => db.run(
      'INSERT INTO users (username, password) VALUES (?, ?)',
      [username, hashedPassword]
    ));
    
    const token = jwt.sign({ userId: result.lastID }, JWT_SECRET, { expiresIn: '8h' });
    res.json({ success: true, token });
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: '用户名已存在' });
    } else {
      res.status(500).json({ error: '注册失败' });
    }
  }
});

// 用户登录
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  
  try {
    const user = await withRetry(() => db.get('SELECT * FROM users WHERE username = ?', [username]));
    if (!user) return res.status(401).json({ error: '用户名或密码错误' });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: '用户名或密码错误' });

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '8h' });
    res.json({ success: true, token, user: { id: user.id, username: user.username, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: '登录失败' });
  }
});

// 获取智能体列表
app.get('/api/agents', async (req, res) => {
  try {
    const agents = await withRetry(() => db.all('SELECT * FROM agents'));
    res.json({ success: true, agents });
  } catch (err) {
    res.status(500).json({ error: '获取智能体列表失败' });
  }
});

// 聊天消息 - 需要认证
// 聊天消息 - 需要认证
app.post('/api/chat', authenticate, async (req, res) => {
  const { chatId, agentId, content } = req.body;
  
  if (!chatId || !agentId || !content) {
    console.error('缺少必要参数: chatId, agentId, 或 content');
    return res.status(400).json({ error: '缺少必要参数' });
  }

  try {
    // 验证聊天是否存在
    const chat = await withRetry(() => db.get('SELECT * FROM chats WHERE id = ? AND user_id = ?', [chatId, req.user.id]));
    if (!chat) {
      console.error(`聊天不存在: chatId=${chatId}, userId=${req.user.id}`);
      return res.status(404).json({ error: '聊天不存在' });
    }

    // 验证智能体是否存在
    const agent = await withRetry(() => db.get('SELECT * FROM agents WHERE id = ?', [agentId]));
    if (!agent) {
      console.error(`智能体不存在: agentId=${agentId}`);
      return res.status(404).json({ error: '智能体不存在' });
    }
    
    // 保存用户消息
    const userMsgId = `msg-${Date.now()}`;
    await withRetry(() => db.run(
      'INSERT INTO messages (id, chat_id, sender, content) VALUES (?, ?, ?, ?)',
      [userMsgId, chatId, 'user', content]
    ));
    
    // 更新聊天更新时间
    const now = new Date().toISOString();
    await withRetry(() => db.run(
      'UPDATE chats SET updated_at = ? WHERE id = ?',
      [now, chatId]
    ));
    
    // 模拟AI回复 - 添加延迟以模拟真实场景
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const aiMsgId = `msg-${Date.now()}`;
    const aiResponse = `这是来自${agent.name}的回复：\n\n${content}\n\n我会继续为您提供帮助。`;
    
    // 保存AI回复
    await withRetry(() => db.run(
      'INSERT INTO messages (id, chat_id, sender, agent_id, content) VALUES (?, ?, ?, ?, ?)',
      [aiMsgId, chatId, 'ai', agentId, aiResponse]
    ));
    
    // 返回成功响应
    res.json({ 
      success: true, 
      message: aiResponse,
      messageId: aiMsgId,
      timestamp: now
    });
  } catch (error) {
    console.error('处理 /chat 出错:', error);
    res.status(500).json({ 
      error: '服务器处理消息时出错',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});


// 创建新聊天
app.post('/api/chats', authenticate, async (req, res) => {
  const { id, title } = req.body;
  
  if (!id || !title) {
    return res.status(400).json({ error: '缺少必要参数' });
  }

  try {
    // 检查聊天ID是否已存在
    const existingChat = await withRetry(() => db.get('SELECT * FROM chats WHERE id = ?', [id]));
    if (existingChat) {
      return res.status(400).json({ error: '聊天ID已存在' });
    }

    // 创建新聊天
    const now = new Date().toISOString();
    await withRetry(() => db.run(
      'INSERT INTO chats (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [id, req.user.id, title, now, now]
    ));

    res.json({ 
      success: true,
      chat: {
        id,
        title,
        createdAt: now,
        updatedAt: now,
        messages: []
      }
    });
  } catch (error) {
    console.error('创建聊天错误:', error);
    res.status(500).json({ 
      error: '创建聊天失败',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// 获取聊天记录
app.get('/api/chats', authenticate, async (req, res) => {
  try {
    const chats = await withRetry(() => db.all(`
      SELECT c.id, c.title, c.created_at, c.updated_at,
             (SELECT COUNT(*) FROM messages WHERE chat_id = c.id) as message_count
      FROM chats c
      WHERE c.user_id = ?
      ORDER BY c.updated_at DESC
    `, [req.user.id]));
    
    res.json({ 
      success: true, 
      chats: chats.map(chat => ({
        ...chat,
        messageCount: chat.message_count
      }))
    });
  } catch (error) {
    console.error('获取聊天记录错误:', error);
    res.status(500).json({ 
      error: '获取聊天记录失败',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// 获取单个聊天详情
app.get('/api/chats/:chatId', authenticate, async (req, res) => {
  const { chatId } = req.params;

  try {
    // 获取聊天基本信息
    const chat = await withRetry(() => db.get(`
      SELECT * FROM chats 
      WHERE id = ? AND user_id = ?
    `, [chatId, req.user.id]));

    if (!chat) {
      return res.status(404).json({ error: '聊天不存在' });
    }

    // 获取聊天消息
    const messages = await withRetry(() => db.all(`
      SELECT m.*, a.name as agent_name, a.icon as agent_icon
      FROM messages m
      LEFT JOIN agents a ON m.agent_id = a.id
      WHERE m.chat_id = ?
      ORDER BY m.timestamp ASC
    `, [chatId]));

    // 获取智能体信息
    const agentIds = [...new Set(messages.filter(m => m.agent_id).map(m => m.agent_id))];
    const agents = await withRetry(() => db.all('SELECT * FROM agents WHERE id IN (?)', [agentIds.join(',')]));
    
    // 构建响应数据
    const chatData = {
      ...chat,
      messages: messages.map(msg => ({
        ...msg,
        agent: msg.agent_id ? agents.find(a => a.id === msg.agent_id) : null
      }))
    };
    
    res.json({ chat: chatData });
  } catch (error) {
    console.error('获取聊天详情错误:', error);
    res.status(500).json({ 
      error: '获取聊天详情失败',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// 删除聊天
app.delete('/api/chats/:chatId', authenticate, async (req, res) => {
  const { chatId } = req.params;

  try {
    // 检查聊天是否存在且属于当前用户
    const chat = await withRetry(() => db.get('SELECT * FROM chats WHERE id = ? AND user_id = ?', [chatId, req.user.id]));
    if (!chat) {
      return res.status(404).json({ error: '聊天不存在' });
    }

    // 开始事务
    await db.run('BEGIN TRANSACTION');

    try {
      // 删除相关的反馈
      await withRetry(() => db.run('DELETE FROM feedbacks WHERE message_id IN (SELECT id FROM messages WHERE chat_id = ?)', [chatId]));
      // 删除相关的消息
      await withRetry(() => db.run('DELETE FROM messages WHERE chat_id = ?', [chatId]));
      // 删除聊天
      await withRetry(() => db.run('DELETE FROM chats WHERE id = ?', [chatId]));

      // 提交事务
      await db.run('COMMIT');
      res.json({ success: true });
    } catch (error) {
      // 如果出错，回滚事务
      await db.run('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('删除聊天错误:', error);
    res.status(500).json({ 
      error: '删除聊天失败',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// 提交反馈
app.post('/api/feedback', authenticate, async (req, res) => {
  const { messageId, isLike } = req.body;
  
  try {
    await withRetry(() => db.run(
      'INSERT INTO feedbacks (message_id, user_id, is_like) VALUES (?, ?, ?)',
      [messageId, req.user.id, isLike]
    ));
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: '反馈提交失败' });
  }
});

// 初始化服务器
initServer().catch(err => {
  console.error('数据库初始化失败:', err);
  process.exit(1);
});