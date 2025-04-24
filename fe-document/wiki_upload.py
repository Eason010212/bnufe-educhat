import os
import requests
from requests.auth import HTTPBasicAuth
import frontmatter
import time
import getpass

# 配置信息
WIKI_API_URL = "http://43.140.217.108:8890/api.php"
USERNAME = input("请输入您的MediaWiki用户名: ")
PASSWORD = input("请输入您的MediaWiki密码: ")
INPUT_FOLDER = "mediawiki_pages/专业学位研究生/教育硕士/（2024级起）专硕课程教学大纲/学前教育/"  # 之前生成的.mediawiki文件所在文件夹
USER_AGENT = "MediaWikiBatchImporter/1.0"

def get_login_token(session):
    """获取登录令牌"""
    params = {
        "action": "query",
        "meta": "tokens",
        "type": "login",
        "format": "json"
    }
    try:
        response = session.get(WIKI_API_URL, params=params, timeout=10)
        response.raise_for_status()
        return response.json().get("query", {}).get("tokens", {}).get("logintoken", "")
    except Exception as e:
        print(f"获取登录令牌失败: {str(e)}")
        return None

def login(session, token):
    """登录到MediaWiki"""
    params = {
        "action": "login",
        "lgname": USERNAME,
        "lgpassword": PASSWORD,
        "lgtoken": token,
        "format": "json"
    }
    try:
        response = session.post(WIKI_API_URL, data=params, timeout=15)
        response.raise_for_status()
        result = response.json()
        
        if result.get("login", {}).get("result") == "Success":
            print("登录成功！")
            return True
        else:
            print(f"登录失败: {result.get('login', {}).get('reason', '未知错误')}")
            return False
    except Exception as e:
        print(f"登录请求失败: {str(e)}")
        return False

def get_csrf_token(session):
    """获取CSRF令牌"""
    params = {
        "action": "query",
        "meta": "tokens",
        "type": "csrf",
        "format": "json"
    }
    try:
        response = session.get(WIKI_API_URL, params=params, timeout=10)
        response.raise_for_status()
        return response.json().get("query", {}).get("tokens", {}).get("csrftoken", "")
    except Exception as e:
        print(f"获取CSRF令牌失败: {str(e)}")
        return None

def import_page(session, csrf_token, title, content):
    """导入单个页面"""
    params = {
        "action": "edit",
        "title": title,
        "text": content,
        "token": csrf_token,
        "format": "json",
        "bot": True,
        "summary": "批量导入内容",
        "createonly": False  # 如果设为True，则只创建新页面不覆盖已有页面
    }
    
    try:
        response = session.post(WIKI_API_URL, data=params, timeout=15)
        response.raise_for_status()
        result = response.json()
        
        if "error" in result:
            print(f"导入失败 '{title}': {result.get('error', {}).get('info', '未知错误')}")
            return False
        elif "edit" in result and result["edit"].get("result") == "Success":
            print(f"导入成功: {title} (修订ID: {result['edit'].get('newrevid', '未知')})")
            return True
        else:
            print(f"导入结果未知 '{title}': {result}")
            return False
    except Exception as e:
        print(f"导入请求失败 '{title}': {str(e)}")
        return False

def batch_import():
    # 创建会话
    session = requests.Session()
    session.headers.update({"User-Agent": USER_AGENT})
    
    # 第一步：获取登录令牌
    print("正在获取登录令牌...")
    login_token = get_login_token(session)
    if not login_token:
        print("无法获取登录令牌，退出程序")
        return
    
    # 第二步：登录
    print("正在登录...")
    if not login(session, login_token):
        print("登录失败，退出程序")
        return
    
    # 第三步：获取CSRF令牌
    print("正在获取CSRF令牌...")
    csrf_token = get_csrf_token(session)
    if not csrf_token:
        print("无法获取CSRF令牌，退出程序")
        return
    
    # 第四步：遍历并导入文件
    print("开始批量导入...")
    imported_count = 0
    failed_count = 0
    
    for filename in os.listdir(INPUT_FOLDER):
        if filename.endswith(".mediawiki"):
            filepath = os.path.join(INPUT_FOLDER, filename)
            try:
                with open(filepath, "r", encoding="utf-8") as f:
                    # 解析frontmatter元数据
                    post = frontmatter.load(f)
                    title = post.metadata.get("title", os.path.splitext(filename)[0])
                    content = post.content
                    
                    # 导入页面
                    if import_page(session, csrf_token, title, content):
                        imported_count += 1
                    else:
                        failed_count += 1
                    
                    # 避免请求过于频繁
                    time.sleep(1)
            except Exception as e:
                print(f"处理文件 '{filename}' 失败: {str(e)}")
                failed_count += 1
    
    print(f"\n导入完成！成功: {imported_count}, 失败: {failed_count}")

if __name__ == "__main__":
    batch_import()