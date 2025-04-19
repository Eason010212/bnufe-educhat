import json
import re
from datetime import datetime

def convert_chatqq_to_faq(input_file, output_file):
    # 读取输入文件
    with open(input_file, 'r', encoding='utf-8') as f:
        content = f.read()
    try:
        chat_data = json.loads(content)
    except json.JSONDecodeError:
        print("JSON解析错误，请检查输入文件格式")
        return
    
    # 创建FAQ格式数据
    faq_data = []
    
    for item in chat_data:
        # 提取Question和Answer
        question = item.get("Question", "")
        answer = item.get("Answer", "")
        
        # 过滤掉空问题或答案
        if not question or not answer or answer == "nan" or answer == "无":
            continue
            
        # 提取时间并转换格式
        time_str = item.get("time", "")
        try:
            # 尝试解析时间格式
            time_obj = datetime.strptime(time_str, "%Y-%m-%d %H:%M:%S")
            formatted_time = time_obj.strftime("%Y-%m-%d %H:%M:%S")
        except:
            formatted_time = time_str
        
        # 提取其他元数据
        doc_type = item.get("doc_type", "")
        module_category = item.get("module_category", "")
        level = item.get("level", "")
        
        # 创建FAQ条目
        faq_item = {
            "text": f"Q:{question}\nA:{answer}",
            "metadata": {
                "doc_type": doc_type,
                "module_category": module_category,
                "level": level,
                "source": "qq chat"
            }
        }
        
        faq_data.append(faq_item)
    
    # 写入输出文件
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(faq_data, f, ensure_ascii=False, indent=2)
    
    print(f"转换完成，共转换 {len(faq_data)} 条FAQ数据")

# 使用示例
if __name__ == "__main__":
    convert_chatqq_to_faq("fe-document/qq_chat4faq.json","faq.json")
