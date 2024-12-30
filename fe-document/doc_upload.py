# 导入所需的库
import os
import sys
import sqlite3
import subprocess
import uuid

# 导入已安装的库
from docx import Document
import win32com.client
import fitz
from docx.shared import Inches

#初始化数据库
def init_database(db_path):
    """初始化数据库和表结构"""
    try:
        # 连接到数据库（如果不存在则创建）
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()

        # 创建document表
        cursor.execute('''
        CREATE TABLE IF NOT EXISTS document (
            document_id TEXT PRIMARY KEY,
            document_title VARCHAR(255) NOT NULL,
            document_content TEXT,
            document_module VARCHAR(100),
            document_date DATE DEFAULT CURRENT_DATE
        )
        ''')

        # 提交更改
        conn.commit()
        print("数据库初始化成功！")
        
    except Exception as e:
        print(f"初始化数据库时出错: {str(e)}")
    finally:
        # 关闭数据库连接
        conn.close()

#.pdf转换为.doc的函数
def pdf_to_doc(pdf_path, docx_path):
    # 打开PDF
    pdf_document = fitz.open(pdf_path)
    # 创建新的Word文档
    doc = Document()
    
    # 逐页处理
    for page_num in range(pdf_document.page_count):
        # 获取页面
        page = pdf_document[page_num]
        # 提取文本
        text = page.get_text()
        # 添加到Word文档
        doc.add_paragraph(text)
    # 保存Word文档
    doc.save(docx_path)
    pdf_document.close()

# 读取.doc文件的函数
def read_doc_file(file_path):
    try:
        # 创建Word应用程序实例
        word = win32com.client.Dispatch('Word.Application')
        # 打开文档
        doc = word.Documents.Open(file_path)
        # 提取文档内容和标题
        content = doc.Content.Text
        title = os.path.basename(file_path)
        # 关闭文档和Word应用
        doc.Close()
        word.Quit()
        return title, content
    except Exception as e:
        print(f"读取文件 {file_path} 时出错: {str(e)}")
        return ""
    finally:
        try:
            # 关闭Word应用
            word.Quit()
        except:
            pass
# 读取.docx文件的函数
def read_docx_file(file_path):
    try:
        # 打开文档
        doc = Document(file_path)
        # 提取所有段落的文本内容
        content = '\n'.join([paragraph.text for paragraph in doc.paragraphs])
        # 获取文件名作为标题
        title = os.path.basename(file_path)
        return title, content
    except Exception as e:
        print(f"读取文件 {file_path} 时出错: {str(e)}")
        return ""

# 处理文档并存入数据库的主函数
def process_documents(folder_path, db_path):
    # 计算需要处理的文件总数
    total_files = sum([len(files) for r, d, files in os.walk(folder_path) if any(f.endswith(('.doc','.docx')) for f in files)])
    processed = 0

    # 建立数据库连接
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # 遍历文件夹及其子文件夹中的所有文件
    for root, dirs, files in os.walk(folder_path):
        for file in files:
            if file.endswith('.pdf'):
                processed += 1
                print(f"正在处理第 {processed}/{total_files} 个文件: {file}")

                try:
                    # 构建完整的文件路径
                    file_path = os.path.join(root, file)
                    # 获取相对路径作为模块名
                    module = os.path.relpath(root, folder_path)
                    # 转换PDF到DOCX
                    docx_path = file_path.replace('.pdf', '.docx')
                    pdf_to_doc(file_path, docx_path)

                    # 处理转换后的DOCX文件
                    title, content = read_docx_file(docx_path)
                    
                    # 生成唯一文档ID
                    doc_id = str(uuid.uuid4())
                    
                    # 将文档信息插入数据库
                    cursor.execute('''
                        INSERT INTO document (document_id, document_title, document_content, document_module)
                        VALUES (?, ?, ?, ?)
                    ''', (doc_id, title, content, module))

                    # 可选：删除转换后的临时DOCX文件
                    # os.remove(docx_path)

                    # 显示完成百分比
                    progress = (processed / total_files) * 100
                    print(f"处理进度: {progress:.1f}%")
                    
                except Exception as e:
                    print(f"处理文件 {file} 时出错: {str(e)}")
                    continue
                    
            elif file.endswith(('.doc', '.docx')):
                # 跳过由PDF转换而来的DOCX文件
                if file.endswith('.docx') and os.path.exists(os.path.join(root, file.replace('.docx', '.pdf'))):
                    continue

                processed += 1
                print(f"正在处理第 {processed}/{total_files} 个文件: {file}")
                
                try:
                    # 构建完整的文件路径
                    file_path = os.path.join(root, file)
                    # 获取相对路径作为模块名
                    module = os.path.relpath(root, folder_path)
                    # 生成唯一文档ID 
                    doc_id = str(uuid.uuid4())
                    
                    # 根据文件类型选择相应的处理函数
                    if file.endswith('.doc'):
                        title, content = read_doc_file(file_path)
                    else:
                        title, content = read_docx_file(file_path)
                        
                    # 将文档信息插入数据库
                    cursor.execute('''
                        INSERT INTO document (document_id, document_title, document_content, document_module)
                        VALUES (?, ?, ?, ?)
                    ''', (doc_id, title, content, module))
                    
                    # 显示完成百分比
                    progress = (processed / total_files) * 100
                    print(f"处理进度: {progress:.1f}%")
                    
                except Exception as e:
                    print(f"处理文件 {file} 时出错: {str(e)}")
                    continue

    # 提交更改并关闭数据库连接
    conn.commit()
    conn.close()




if __name__ == "__main__":
    folder_path = "E:\\数据处理\\项目\\AI教务要上线\\data"
    db_path = "E:\\数据处理\\项目\\AI教务要上线\\documents.db"
    # 首先初始化数据库
    init_database(db_path)
    #然后处理文档
    process_documents(folder_path, db_path)

