# app.py
from flask import Flask, request, jsonify, Response, send_from_directory
from embedding import QAApplication
app = Flask(__name__)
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
    
    results, sources = QA.vector_db.search(data['query'], k=4)
    return jsonify({
        "contexts": results,
        "sources": sources
    })

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)