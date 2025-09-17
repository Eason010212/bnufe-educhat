# app.py
from flask import Flask, request, jsonify, Response, send_from_directory
from embedding import QAApplication
# sqlite
import sqlite3
import os
import dotenv
import datetime
import json
import requests

app = Flask(__name__)
api_key = dotenv.get_key('app/.env', 'API_KEY')
print(api_key)
QA = QAApplication("app/knowledge")
@app.route('/')
def index():
    return send_from_directory('static', 'index.html')

@app.route('/api/search', methods=['POST'])
def handle_search():
    """检索接口"""
    data = request.json
    if not data or 'query' not in data:
        return jsonify({"error": "Missing query parameter"}), 400
    
    results, sources = QA.vector_db.search(data['query'], k=10)
    return jsonify({
        "contexts": results,
        "sources": sources
    })
@app.route('/login', methods=['POST'])
def handle_login():
    """登录接口"""
    data = request.json
    if not data or 'username' not in data or 'password' not in data:
        return jsonify({"error": "Missing username or password parameter"}), 400
    # 检查用户名和密码是否正确(连接数据库进行验证)
    conn = sqlite3.connect('app/db.sqlite')
    c = conn.cursor()
    c.execute('''
        SELECT * FROM user WHERE userid = ? AND password = ?
    ''', (data['username'], data['password']))
    user = c.fetchone()
    conn.close()
    if user:
        return jsonify({"message": "Login successful", "api_key":api_key}), 200
    else:
        return jsonify({"message": "Invalid username or password"}), 401
        
@app.route('/saveMessage', methods=['POST'])
def handle_saveMessage():
    """保存消息接口"""
    data = request.json
    if not data or 'userid' not in data or 'sessionid' not in data or 'content' not in data or 'role' not in data or 'seq' not in data:
        return jsonify({"error": "Missing parameter"}), 400
    conn = sqlite3.connect('app/db.sqlite')
    c = conn.cursor()
    c.execute('''
        INSERT INTO dialog (userid, sessionid, content, role, seq, create_time)
        VALUES (?, ?, ?, ?, ?, ?)
    ''', (data['userid'], data['sessionid'], data['content'], data['role'], data['seq'], datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')))
    c.execute('SELECT last_insert_rowid()')
    dialogid = c.fetchone()[0]
    conn.commit()
    conn.close()
    return jsonify({"message": "Message saved successfully", "dialogid": dialogid}), 200

@app.route('/getMessages', methods = ['POST'])
def handle_getMessages():
    """获取消息历史接口"""
    data = request.json
    if not data or 'userid' not in data:
        return jsonify({"error": "Missing userid or sessionid parameter"}), 400
    
    try:
        conn = sqlite3.connect('app/db.sqlite')
        c = conn.cursor()
        
        # 获取指定会话的所有消息，按seq升序排列
        c.execute('''
            SELECT dialogid, sessionid, content, role, seq, create_time 
            FROM dialog 
            WHERE userid = ?
        ''', (data['userid'],))
        
        messages = []
        for row in c.fetchall():
            messages.append({
                "dialogid": row[0],
                "sessionid": row[1],
                "content": row[2],
                "role": row[3],
                "seq": row[4],
                "create_time": row[5]
            })
            
        conn.close()
        return jsonify({"messages": messages}), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/saveComment', methods=['POST'])
def handle_saveComment():
    """保存消息接口"""
    data = request.json
    if not data or 'dialogid' not in data or 'level' not in data:
        return jsonify({"error": "Missing parameter"}), 400
    conn = sqlite3.connect('app/db.sqlite')
    c = conn.cursor()
    # 删除之前关于该对话的评论
    c.execute('DELETE FROM comment WHERE dialogid = ?', (data['dialogid'],))
    c.execute('''
        INSERT INTO comment (dialogid, level, create_time)
        VALUES (?, ?, ?)
    ''', (data['dialogid'], data['level'], datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')))
    conn.commit()
    conn.close()
    return jsonify({"message": "Message saved successfully"}), 200

@app.route('/queryCourse', methods=['POST'])
def handle_queryCourse():
    """查询课程接口"""
    data = request.json
    if not data or 'query' not in data:
        return jsonify({"error": "Missing query parameter"}), 400
    all_courses = json.load(open("app/knowledge/Json/course_with_url.json", "r", encoding="utf-8-sig"))
    res = []
    for course in all_courses:
        if (data['query'] in course['text'] or data['query'] in course['metadata']['Instructor'] or data['query'] in course['metadata']['audience'] or course['text'] in data['query'] or course['metadata']['Instructor'] in data['query'] or course['metadata']['audience'] in data['query']): 
            if len(res)>=10:
                break
    return jsonify({"courses": res}), 200

@app.route('/nextUI/', defaults={'path': ''}, methods=['GET', 'POST'])
@app.route('/nextUI/<path:path>', methods=['GET', 'POST'])
def handle_nextUI(path):
    try:
        # 获取剩余路径（去掉 /nextUI 部分）
        remaining_path = '/' + path if path else ''
        # 拼接目标地址
        target_url = "http://localhost:3000" + remaining_path
        app.logger.debug(f"Forwarding request to: {target_url}")

        # 获取请求头部中的 Authorization
        headers = {}
        if 'Authorization' in request.headers:
            headers['Authorization'] = request.headers['Authorization']

        # 根据请求方法选择合适的请求方式
        if request.method == 'GET':
            # 处理 GET 请求
            response = requests.get(target_url, params=request.args, headers=headers)
        elif request.method == 'POST':
            # 处理 POST 请求
            if request.is_json:
                # 如果请求是 JSON 格式
                response = requests.post(target_url, json=request.json, headers=headers)
            else:
                # 如果请求是表单数据
                response = requests.post(target_url, data=request.form, headers=headers)

        # 返回目标地址的响应内容
        return Response(response.content, response.status_code, response.headers.items())
    except requests.exceptions.RequestException as e:
        app.logger.error(f"Error forwarding request: {e}")
        return f"Error forwarding request: {e}", 500
    
if __name__ == '__main__':
    if not os.path.exists('app/db.sqlite'):
        # 连接到数据库（如果文件不存在会自动创建）
        conn = sqlite3.connect('app/db.sqlite')
        c = conn.cursor()
        # 创建 user 表
        c.execute('''
            CREATE TABLE user (
                userid TEXT PRIMARY KEY,
                password TEXT NOT NULL,
                create_time TEXT NOT NULL
            )
        ''')
        admins = ['songyishen', 'hexinyi', 'niuxiaojie', 'tianyulin']
        for admin in admins:
            c.execute('''
                INSERT INTO user (userid, password, create_time)
                VALUES (?, ?, ?)
            ''', (admin, 'admin', datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')))
                
        # 创建 dialog 表
        c.execute('''
            CREATE TABLE dialog (
                dialogid INTEGER PRIMARY KEY AUTOINCREMENT,
                userid TEXT NOT NULL,
                sessionid TEXT NOT NULL,
                content TEXT NOT NULL,
                role TEXT NOT NULL,
                seq INTEGER NOT NULL,
                create_time TEXT NOT NULL,
                FOREIGN KEY (userid) REFERENCES user (userid)
            )
        ''')
        # 创建 comment 表
        c.execute('''
            CREATE TABLE comment (
                commentid INTEGER PRIMARY KEY AUTOINCREMENT,
                dialogid INTEGER NOT NULL,
                level INTEGER NOT NULL,
                create_time TEXT NOT NULL,
                FOREIGN KEY (dialogid) REFERENCES dialog (dialogid)
            )
        ''')

        # 提交更改并关闭连接
        conn.commit()
        conn.close()
        print("数据库和表创建成功！")
    else:
        print("数据库已存在，无需重复创建。")
    print("数据库连接成功！")
    print("running...")
    app.run(host='0.0.0.0', port=5000, debug=False)
