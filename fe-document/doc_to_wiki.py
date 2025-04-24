import os
import re
from docx import Document
from PyPDF2 import PdfReader
import frontmatter
from datetime import datetime

def docx_to_mediawiki(docx_path):
    """将docx文件转换为MediaWiki格式"""
    doc = Document(docx_path)
    mediawiki_content = ""
    
    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            continue
            
        # 处理标题 - 更健壮的样式检查
        heading_level = None
        if para.style is not None and para.style.name is not None:
            # 处理Word内置标题样式
            if para.style.name.startswith('Heading'):
                try:
                    heading_level = int(para.style.name[7:]) if para.style.name[7:].isdigit() else 1
                except:
                    heading_level = 1
            # 处理自定义标题样式
            elif '标题' in para.style.name or 'heading' in para.style.name.lower():
                heading_level = 2  # 默认设为二级标题
        
        if heading_level is not None:
            mediawiki_content += "=" * heading_level + text + "=" * heading_level + "\n"
        else:
            # 处理普通段落
            mediawiki_content += text + "\n\n"
    
    return mediawiki_content

def pdf_to_mediawiki(pdf_path):
    """将PDF文件转换为MediaWiki格式"""
    reader = PdfReader(pdf_path)
    mediawiki_content = ""
    
    for page in reader.pages:
        text = page.extract_text()
        if text:
            # 简单的PDF文本处理
            lines = text.split('\n')
            for line in lines:
                line = line.strip()
                if line:
                    # 尝试识别标题（简单的启发式方法）
                    if line.isupper() and len(line) < 50:
                        mediawiki_content += "==" + line + "==\n"
                    else:
                        mediawiki_content += line + "\n"
            mediawiki_content += "\n"
    
    return mediawiki_content

def sanitize_filename(filename):
    """清理文件名以适合作为MediaWiki页面标题"""
    # 移除扩展名
    name = os.path.splitext(filename)[0]
    # 替换特殊字符
    name = re.sub(r'[\\/*?:"<>|]', '', name)
    # 将空格和下划线转换为单个空格
    name = re.sub(r'[\s_]+', ' ', name)
    return name.strip()

def convert_to_mediawiki(input_folder, output_folder):
    """批量转换文件夹中的docx和pdf文件"""
    if not os.path.exists(output_folder):
        os.makedirs(output_folder)
    
    for filename in os.listdir(input_folder):
        if filename.lower().endswith('.docx'):
            input_path = os.path.join(input_folder, filename)
            page_title = sanitize_filename(filename)
            output_path = os.path.join(output_folder, f"{page_title}.mediawiki")
            
            try:
                content = docx_to_mediawiki(input_path)
                # 创建frontmatter.Post对象
                post = frontmatter.Post(content)
                # 添加元数据
                post.metadata = {
                    'title': page_title,
                    'date': datetime.now().strftime('%Y-%m-%d'),
                    'tags': ['imported'],
                    'source': filename
                }
                
                with open(output_path, 'w', encoding='utf-8') as f:
                    f.write(frontmatter.dumps(post))
                print(f"已转换: {filename} -> {output_path}")
            except Exception as e:
                print(f"转换失败 {filename}: {str(e)}")
            
        elif filename.lower().endswith('.pdf'):
            input_path = os.path.join(input_folder, filename)
            page_title = sanitize_filename(filename)
            output_path = os.path.join(output_folder, f"{page_title}.mediawiki")
            
            try:
                content = pdf_to_mediawiki(input_path)
                # 创建frontmatter.Post对象
                post = frontmatter.Post(content)
                # 添加元数据
                post.metadata = {
                    'title': page_title,
                    'date': datetime.now().strftime('%Y-%m-%d'),
                    'tags': ['imported'],
                    'source': filename
                }
                
                with open(output_path, 'w', encoding='utf-8') as f:
                    f.write(frontmatter.dumps(post))
                print(f"已转换: {filename} -> {output_path}")
            except Exception as e:
                print(f"转换失败 {filename}: {str(e)}")

if __name__ == "__main__":
    input_folder = "fe-document/培养方案及教学大纲/培养方案及教学大纲/专业学位研究生/教育硕士/（2024级起）专硕课程教学大纲/学前教育/"  # 存放docx/pdf文件的文件夹
    output_folder = "mediawiki_pages/专业学位研究生/教育硕士/（2024级起）专硕课程教学大纲/学前教育/"  # 输出MediaWiki页面的文件夹
    
    convert_to_mediawiki(input_folder, output_folder)
    print("批量转换完成！")