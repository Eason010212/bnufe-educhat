import os
import comtypes.client

# 在这里设置要转换的文件夹路径
folder_path = r"fe-document/培养方案及教学大纲/培养方案及教学大纲/专业学位研究生/教育硕士/（2024级起）专硕课程教学大纲/学前教育/"  # 请修改为您的实际路径

def doc_to_docx(doc_path):
    """将单个.doc文件转换为.docx格式"""
    try:
        # 获取文件的绝对路径
        abs_path = os.path.abspath(doc_path)
        directory, filename = os.path.split(abs_path)
        name, ext = os.path.splitext(filename)
        
        # 检查文件扩展名
        if ext.lower() != '.doc':
            print(f"错误：{filename} 不是.doc文件")
            return False
        
        # 构建输出文件路径
        docx_path = os.path.join(directory, name + '.docx')
        
        # 如果输出文件已存在，跳过转换
        if os.path.exists(docx_path):
            print(f"文件已存在：{docx_path}")
            return False
        
        # 创建Word应用程序实例
        word = comtypes.client.CreateObject('Word.Application')
        word.Visible = False
        
        try:
            # 打开文档并另存为.docx
            doc = word.Documents.Open(abs_path)
            doc.SaveAs(docx_path, FileFormat=16)  # 16 表示.docx格式
            doc.Close()
            print(f"转换成功：{docx_path}")
            return True
        except Exception as e:
            print(f"转换失败：{str(e)}")
            return False
        finally:
            word.Quit()
    except Exception as e:
        print(f"发生错误：{str(e)}")
        return False

def batch_convert(folder_path):
    """批量转换文件夹中的所有.doc文件"""
    success_count = 0
    fail_count = 0
    
    for root, _, files in os.walk(folder_path):
        for file in files:
            if file.lower().endswith('.doc'):
                full_path = os.path.join(root, file)
                if doc_to_docx(full_path):
                    success_count += 1
                else:
                    fail_count += 1
      
    print(f"\n转换完成：")
    print(f"成功：{success_count} 个文件")
    print(f"失败：{fail_count} 个文件")

if __name__ == "__main__":
    if not os.path.exists(folder_path):
        print(f"错误：路径不存在 - {folder_path}")
    elif os.path.isdir(folder_path):
        batch_convert(folder_path)
    else:
        print(f"错误：指定的路径不是文件夹 - {folder_path}")