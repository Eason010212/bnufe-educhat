import json
import random
import re
import pandas as pd
from collections import Counter
import os
from typing import List, Dict, Any, Tuple
import numpy as np

class QQFAQProcessor:
    def __init__(self, input_file: str, output_dir: str = "output"):
        """
        初始化QQ FAQ处理器
        
        Args:
            input_file: 输入JSON文件路径
            output_dir: 输出目录
        """
        self.input_file = input_file
        self.output_dir = output_dir
        self.data = []
        self.annotated_data = []
        self.train_set = []
        self.val_set = []
        self.test_set = []
        
        # 确保输出目录存在
        if not os.path.exists(output_dir):
            os.makedirs(output_dir)
    
    def load_data(self) -> None:
        """加载并解析QQ FAQ数据"""
        try:
            with open(self.input_file, 'r', encoding='utf-8') as f:
                content = f.read()
                # 尝试修复JSON格式
                content = self._fix_json_format(content)
                self.data = json.loads(content)
            print(f"成功加载 {len(self.data)} 条记录")
        except Exception as e:
            print(f"加载数据错误: {str(e)}")
            self.data = []
    
    def _fix_json_format(self, content: str) -> str:
        """
        修复可能存在的JSON格式问题
        """
        # 这里可以添加各种JSON格式修复逻辑
        content = re.sub(r',\s*]', ']', content)
        content = re.sub(r',\s*}', '}', content)
        return content
    
    def analyze_data(self) -> Dict:
        """
        分析数据，生成统计信息
        
        Returns:
            包含统计信息的字典
        """
        stats = {
            "total": len(self.data),
            "module_categories": Counter(),
            "levels": Counter(),
            "qa_pairs": 0,
            "incomplete": 0
        }
        
        for item in self.data:
            if "metadata" in item and isinstance(item["metadata"], dict):
                stats["module_categories"][item["metadata"].get("module_category", "未知")] += 1
                stats["levels"][item["metadata"].get("level", "未知")] += 1
            
            if "text" in item and isinstance(item["text"], str):
                if "Q:" in item["text"] and "A:" in item["text"]:
                    stats["qa_pairs"] += 1
                else:
                    stats["incomplete"] += 1
        
        return stats
    
    def clean_data(self) -> List[Dict]:
        """
        清洗数据，移除无效条目
        
        Returns:
            清洗后的数据列表
        """
        cleaned_data = []
        
        for item in self.data:
            # 检查是否有text字段且格式正确
            if "text" in item and isinstance(item["text"], str):
                if "Q:" in item["text"] and "A:" in item["text"]:
                    # 解析问题和答案
                    parts = item["text"].split("A:", 1)
                    question = parts[0].replace("Q:", "", 1).strip()
                    answer = parts[1].strip() if len(parts) > 1 else ""
                    
                    # 如果问答都不为空，保留此条目
                    if question and answer and answer != "[图片]":
                        metadata = item.get("metadata", {})
                        cleaned_item = {
                            "question": question,
                            "answer": answer,
                            "metadata": metadata
                        }
                        cleaned_data.append(cleaned_item)
        
        print(f"清洗后保留 {len(cleaned_data)} 条有效记录")
        return cleaned_data
    
    def create_annotations(self, cleaned_data: List[Dict]) -> List[Dict]:
        """
        创建标准注释格式
        
        Args:
            cleaned_data: 清洗后的数据
            
        Returns:
            标注后的数据集
        """
        annotated_data = []
        question_types = ["事实型", "程序型", "系统操作型", "多轮型"]
        difficulty_levels = ["简单", "中等", "复杂"]
        
        for idx, item in enumerate(cleaned_data):
            # 提取问题内容
            question = item["question"]
            answer = item["answer"]
            metadata = item["metadata"]
            
            # 确定问题类型
            # 简单规则：包含"怎么做"、"如何"的为程序型，包含"系统"、"平台"的为系统操作型，有多个问题的为多轮型，其余为事实型
            if "\\n" in question or len(question.split("？")) > 2:
                q_type = "多轮型"
            elif any(keyword in question for keyword in ["怎么", "如何", "步骤", "流程"]):
                q_type = "程序型"
            elif any(keyword in question for keyword in ["系统", "平台", "网站", "登录"]):
                q_type = "系统操作型"
            else:
                q_type = "事实型"
            
            # 确定难度等级 (基于问题长度和复杂性的简单启发式)
            if len(question) < 15:
                difficulty = "简单"
            elif len(question) > 30 or "\\n" in question:
                difficulty = "复杂"
            else:
                difficulty = "中等"
            
            # 提取关键信息点
            keywords = self._extract_keywords(question, answer)
            
            # 创建注释
            annotation = {
                "问题ID": f"Q{idx+1:04d}",
                "问题原文": question,
                "标准答案": answer,
                "问题类型": q_type,
                "模块分类": metadata.get("module_category", "未分类"),
                "学历层次": metadata.get("level", "未知"),
                "关键信息点": keywords,
                "难度等级": difficulty,
                "是否多轮": "是" if "\\n" in question or q_type == "多轮型" else "否"
            }
            
            annotated_data.append(annotation)
        
        self.annotated_data = annotated_data
        return annotated_data
    
    def _extract_keywords(self, question: str, answer: str) -> List[str]:
        """提取问答中的关键信息点"""
        combined_text = question + " " + answer
        # 这里使用简单的规则提取关键词，实际应用中可以使用更复杂的NLP方法
        # 移除标点和常见停用词
        stopwords = ["的", "是", "在", "了", "和", "与", "或", "吗", "？", "。", "，", "、", "：", "；"]
        for word in stopwords:
            combined_text = combined_text.replace(word, " ")
        
        words = combined_text.split()
        # 选择长度大于1的词作为关键词候选
        candidates = [w for w in words if len(w) > 1]
        # 选择出现频率最高的几个词
        counter = Counter(candidates)
        keywords = [word for word, _ in counter.most_common(5)]
        
        return keywords
    
    def split_dataset(self, test_ratio: float = 0.2, val_ratio: float = 0.1, stratify: bool = True) -> Tuple[List[Dict], List[Dict], List[Dict]]:
        """
        将数据集分割为训练集、验证集和测试集
        
        Args:
            test_ratio: 测试集比例
            val_ratio: 验证集比例
            stratify: 是否按模块分类和问题类型分层抽样
            
        Returns:
            (训练集, 验证集, 测试集)的元组
        """
        if not self.annotated_data:
            raise ValueError("请先执行create_annotations方法生成注释数据")
        
        data = self.annotated_data.copy()
        random.seed(42)  # 设置随机种子，确保结果可复现
        
        if stratify:
            # 按模块分类和问题类型进行分层抽样
            # 创建层级映射
            strata = {}
            for item in data:
                key = (item["模块分类"], item["问题类型"])
                if key not in strata:
                    strata[key] = []
                strata[key].append(item)
            
            train_set, val_set, test_set = [], [], []
            
            # 对每个层级进行抽样
            for stratum_items in strata.values():
                if len(stratum_items) < 3:  # 对于样本太少的类别，全部放入训练集
                    train_set.extend(stratum_items)
                    continue
                
                # 打乱该层级的数据
                random.shuffle(stratum_items)
                
                # 计算分割点
                test_size = max(1, int(len(stratum_items) * test_ratio))
                val_size = max(1, int(len(stratum_items) * val_ratio))
                train_size = len(stratum_items) - test_size - val_size
                
                # 分割数据
                test_set.extend(stratum_items[:test_size])
                val_set.extend(stratum_items[test_size:test_size+val_size])
                train_set.extend(stratum_items[test_size+val_size:])
        else:
            # 简单随机抽样
            random.shuffle(data)
            test_size = int(len(data) * test_ratio)
            val_size = int(len(data) * val_ratio)
            
            test_set = data[:test_size]
            val_set = data[test_size:test_size+val_size]
            train_set = data[test_size+val_size:]
        
        # 保存分割结果
        self.train_set = train_set
        self.val_set = val_set
        self.test_set = test_set
        
        print(f"数据集分割完成: 训练集 {len(train_set)} 条, 验证集 {len(val_set)} 条, 测试集 {len(test_set)} 条")
        return train_set, val_set, test_set
    
    def save_results(self) -> None:
        """保存所有处理结果到输出目录"""
        # 保存注释数据
        if self.annotated_data:
            with open(f"{self.output_dir}/annotated_data.json", 'w', encoding='utf-8') as f:
                json.dump(self.annotated_data, f, ensure_ascii=False, indent=2)
        
        # 保存数据集分割
        if self.train_set:
            with open(f"{self.output_dir}/train_set.json", 'w', encoding='utf-8') as f:
                json.dump(self.train_set, f, ensure_ascii=False, indent=2)
        
        if self.val_set:
            with open(f"{self.output_dir}/val_set.json", 'w', encoding='utf-8') as f:
                json.dump(self.val_set, f, ensure_ascii=False, indent=2)
        
        if self.test_set:
            with open(f"{self.output_dir}/test_set.json", 'w', encoding='utf-8') as f:
                json.dump(self.test_set, f, ensure_ascii=False, indent=2)
        
        print(f"所有结果已保存到 {self.output_dir} 目录")
    
    def generate_statistics(self) -> None:
        """生成并保存数据集统计信息"""
        if not self.annotated_data:
            return
        
        stats = {
            "总条目数": len(self.annotated_data),
            "模块分类统计": Counter([item["模块分类"] for item in self.annotated_data]),
            "问题类型统计": Counter([item["问题类型"] for item in self.annotated_data]),
            "学历层次统计": Counter([item["学历层次"] for item in self.annotated_data]),
            "难度等级统计": Counter([item["难度等级"] for item in self.annotated_data]),
            "多轮问答比例": sum(1 for item in self.annotated_data if item["是否多轮"] == "是") / len(self.annotated_data)
        }
        
        # 保存统计信息
        with open(f"{self.output_dir}/statistics.json", 'w', encoding='utf-8') as f:
            json.dump(stats, f, ensure_ascii=False, indent=2)
        
        # 生成统计报告
        report = ["# QQ FAQ数据统计报告", ""]
        report.append(f"## 基本统计")
        report.append(f"- 总条目数: {stats['总条目数']}")
        report.append(f"- 多轮问答比例: {stats['多轮问答比例']:.2%}")
        report.append("")
        
        report.append("## 模块分类统计")
        for category, count in stats["模块分类统计"].most_common():
            report.append(f"- {category}: {count} ({count/stats['总条目数']:.2%})")
        report.append("")
        
        report.append("## 问题类型统计")
        for q_type, count in stats["问题类型统计"].most_common():
            report.append(f"- {q_type}: {count} ({count/stats['总条目数']:.2%})")
        report.append("")
        
        report.append("## 学历层次统计")
        for level, count in stats["学历层次统计"].most_common():
            report.append(f"- {level}: {count} ({count/stats['总条目数']:.2%})")
        report.append("")
        
        report.append("## 难度等级统计")
        for level, count in stats["难度等级统计"].most_common():
            report.append(f"- {level}: {count} ({count/stats['总条目数']:.2%})")
        
        # 保存报告
        with open(f"{self.output_dir}/statistics_report.md", 'w', encoding='utf-8') as f:
            f.write("\n".join(report))
        
        print(f"统计报告已保存到 {self.output_dir}/statistics_report.md")
    
    def process(self) -> None:
        """执行完整的处理流程"""
        print("开始处理QQ FAQ数据...")
        self.load_data()
        if not self.data:
            print("未加载到有效数据，处理中止")
            return
        
        stats = self.analyze_data()
        print(f"数据分析完成: 共{stats['total']}条记录，其中{stats['qa_pairs']}条有效问答")
        
        cleaned_data = self.clean_data()
        self.annotated_data = self.create_annotations(cleaned_data)
        print(f"数据注释完成: 共{len(self.annotated_data)}条记录")
        
        self.split_dataset()
        self.generate_statistics()
        self.save_results()
        print("处理完成！")


# 使用示例
if __name__ == "__main__":
    processor = QQFAQProcessor("dataset_build/qq_faq.json", "dataset_build/processed_data")
    processor.process()
