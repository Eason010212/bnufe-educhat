import os
import re, json
from abc import ABC, abstractmethod
from typing import List, Dict, Generator, AsyncGenerator, Optional
import numpy as np
import faiss
from dotenv import load_dotenv
from sentence_transformers import SentenceTransformer
from PyPDF2 import PdfReader
from docx import Document
import requests
from pathlib import Path
import pandas as pd

# 加载环境变量
load_dotenv()

# ====================
# 文件处理模块
# ====================
class FileProcessor:
    @staticmethod
    def load_documents(root_dir: str) -> List[Dict]:
        """返回带元数据的文档列表"""
        documents = []
        for filepath in FileProcessor._scan_files(root_dir):
            try:
                content = ""
                if filepath.endswith(".txt"):
                    content = FileProcessor._read_txt(filepath)
                elif filepath.endswith(".pdf"):
                    content = FileProcessor._read_pdf(filepath)
                elif filepath.endswith(".docx"):
                    content = FileProcessor._read_docx(filepath)
                
                documents.append({
                    "content": content,
                    "source": Path(filepath).name  # 记录文件名作为来源
                })
            except Exception as e:
                print(f"加载文件 {filepath} 失败: {str(e)}")
        return documents
    @staticmethod
    def _scan_files(root_dir: str) -> Generator[str, None, None]:
        """递归扫描文档文件的生成器"""
        valid_ext = {'.txt', '.pdf', '.docx'}
        for root, _, files in os.walk(root_dir):
            for filename in files:
                print(filename)
                filepath = os.path.join(root, filename)
                if Path(filepath).suffix.lower() in valid_ext:
                    yield filepath

    @staticmethod
    def _read_pdf(filepath: str) -> str:
        """读取PDF文件"""
        text = []
        reader = PdfReader(filepath)
        for page in reader.pages:
            text.append(page.extract_text())
        return "\n".join(text)

    @staticmethod
    def _read_docx(filepath: str) -> str:
        """读取Word文档"""
        doc = Document(filepath)
        return "\n".join([para.text for para in doc.paragraphs])

# ====================
# 增强的向量数据库
# ====================
class VectorDB:
    def __init__(self, embedding_model="./all-MiniLM-L6-v2"):
        self.encoder = SentenceTransformer(embedding_model)
        self.index = None
        self.texts = []
        self.sources = []  # 新增来源存储

    def build_index(self, chunks_with_meta: List[Dict]):
        """构建带元数据的索引"""
        print("building index...")
        self.texts = [chunk["text"] for chunk in chunks_with_meta]
        self.sources = [chunk["source"] for chunk in chunks_with_meta]
        print(len(self.texts))
        embeddings = self.encoder.encode(self.texts)
        dimension = embeddings.shape[1]
        self.index = faiss.IndexFlatL2(dimension)
        self.index.add(embeddings.astype(np.float32))

    def search(self, query: str, k=3) -> tuple:
        """返回文本块和来源的元组"""
        query_embedding = self.encoder.encode([query])
        _, indices = self.index.search(query_embedding.astype(np.float32), k)
        return (
            [self.texts[i] for i in indices[0]],  # chunks
            [self.sources[i] for i in indices[0]] # sources
        )

# ====================
# 改进的主应用类
# ====================
class QAApplication:
    def __init__(self, knowledge_dir: str):
        self.file_processor = FileProcessor()
        self.vector_db = VectorDB()
        
        # 加载带元数据的文档
        # documents = self.file_processor.load_documents(knowledge_dir)
        # chunks = self._chunk_text_with_meta(documents)
        processed_process = json.load(open("app/knowledge/Json/processed_process.json", "r", encoding="utf8"))
        chunks = []
        print("loading processes...")
        for item in processed_process:
            chunks.append({
                "text": item["metadata"]["source"].replace(".docx", "")+item["text"],
                "source": item["metadata"]["source"]
            })
        processed_qa = json.load(open("app/knowledge/Json/processed_qa.json", "r", encoding="utf8"))
        print("loading qas...")
        for item in processed_qa:
            chunks.append({
                "text": item["text"],
                "source": item["metadata"]["source"]
            })
        qq_faq = json.load(open("app/knowledge/Json/qq_faq.json", "r", encoding="utf8"))
        print("loading faqs...")
        for item in qq_faq:
            chunks.append({
                "text": item["text"],
                "source": item["metadata"]["source"]
            })
        processed_rules = json.load(open("app/knowledge/Json/processed_rules.json", "r", encoding="utf8"))
        print("loading rules...")
        for item in processed_rules:
            chunks.append({
                "text": item["metadata"]["source"].replace(".docx", "")+item["text"],
                "source": item["metadata"]["source"]
            })
        spider_afterclean = json.load(open("app/knowledge/Json/spider_afterclean.json", "r", encoding="utf8"))
        print("loading spider...")
        for item in spider_afterclean:
            chunks.append({
                "text": item["text"],
                "source": item["metadata"]["title"] + " " + item["metadata"]["url"]
            })
        courses = json.load(open("app/knowledge/Json/course.json", "r", encoding="utf-8-sig"))
        print("loading courses...")
        for item in courses:
            chunks.append({
                "text": item["text"] + json.dumps(item["metadata"]),
                "source": "课程信息"
            })
        # 对于text长度大于500的，进行分chunk
        new_chunks = []
        for chunk in chunks:
            if len(chunk["text"]) > 200:
                words = re.split(r'\s+', chunk["text"])
                for i in range(0, len(words), 200):
                    new_chunk = {
                        "text": " ".join(words[i:i+200]),
                        "source": chunk["source"]
                    }
                    new_chunks.append(new_chunk)
            else:
                new_chunks.append(chunk)
        self.vector_db.build_index(new_chunks)

    def _chunk_text_with_meta(self, documents: List[Dict], chunk_size=500) -> List[Dict]:
        """生成带来源的分块"""
        chunks = []
        for doc in documents:
            words = re.split(r'\s+', doc["content"])
            for i in range(0, len(words), chunk_size):
                chunk = {
                    "text": " ".join(words[i:i+chunk_size]),
                    "source": doc["source"]  # 继承文档来源
                }
                chunks.append(chunk)
        return chunks

    def query(self, question: str) -> tuple:
        """返回（文本块列表，来源列表）"""
        chunks, sources = self.vector_db.search(question)
        return chunks, sources