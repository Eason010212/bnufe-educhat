const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');

// 数据库配置
const DB_CONFIG = {
  filename: './edu-ai.db',
  driver: sqlite3.Database,
  mode: sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE,
  // 添加超时和重试配置
  timeout: 5000,
  busyTimeout: 10000
};

// 数据库初始化
async function initializeDB() {
  return open(DB_CONFIG);
}

// 创建表结构
async function createTables(db) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      description TEXT
    );
    
    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id)
    );
    
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL,
      sender TEXT NOT NULL, -- 'user' or 'ai'
      agent_id TEXT, -- 仅当sender='ai'时有值
      content TEXT NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (chat_id) REFERENCES chats (id),
      FOREIGN KEY (agent_id) REFERENCES agents (id)
    );
    
    CREATE TABLE IF NOT EXISTS feedbacks (
      message_id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      is_like BOOLEAN NOT NULL, -- TRUE=like, FALSE=dislike
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (message_id) REFERENCES messages (id),
      FOREIGN KEY (user_id) REFERENCES users (id)
    );
  `);
}

// 初始化智能体数据
async function seedAgents(db) {
  const agents = [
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

  for (const agent of agents) {
    await db.run(
      `INSERT OR IGNORE INTO agents (id, name, icon, description) VALUES (?, ?, ?, ?)`,
      [agent.id, agent.name, agent.icon, agent.description]
    );
  }
}

// 数据库操作包装函数
async function withRetry(operation, maxRetries = 3) {
  let lastError;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (error.code === 'SQLITE_BUSY') {
        // 等待一段时间后重试
        await new Promise(resolve => setTimeout(resolve, 100 * (i + 1)));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

module.exports = { 
  initializeDB, 
  createTables, 
  seedAgents,
  withRetry 
};