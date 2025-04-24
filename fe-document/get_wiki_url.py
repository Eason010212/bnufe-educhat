import requests
import json
import csv
import time

API_URL = 'http://43.140.217.108:8890/api.php'
LIMIT = 700  # 批量最多500，若更大用bot账号可到5000

def get_all_page_metadata(api_url):
    session = requests.Session()
    params = {
        'action': 'query',
        'list': 'allpages',
        'aplimit': LIMIT,
        'format': 'json'
    }
    all_pages = []
    # 分页获取所有页面的基本信息（title、pageid等)
    while True:
        res = session.get(api_url, params=params)
        res.raise_for_status()
        data = res.json()
        all_pages += data['query']['allpages']
        # 分页
        if 'continue' in data:
            params.update(data['continue'])
        else:
            break
        time.sleep(0.1)
    print(f"从allpages获得{len(all_pages)}个页面基本信息")
    return all_pages

def fetch_metadata(pages, api_url):
    # 批量获取更详细的页面元数据
    session = requests.Session()
    results = []
    BATCH = 50  # MediaWiki API每次最多处理50-500个pageids
    for i in range(0, len(pages), BATCH):
        batch = pages[i:i+BATCH]
        pageids = "|".join(str(p['pageid']) for p in batch)
        params = {
            'action': 'query',
            'prop': 'info|revisions',
            'pageids': pageids,
            'inprop': 'protection|talkid|watched|subjectid|url',
            'rvprop': 'timestamp|user|comment|size|flags',
            'format': 'json'
        }
        res = session.get(api_url, params=params)
        res.raise_for_status()
        data = res.json()['query']['pages']
        for page in data.values():
            # 我们只提取部分常用字段
            item = {
                'pageid': page.get('pageid'),
                'title': page.get('title'),
                'ns': page.get('ns'),
                'touched': page.get('touched'),
                'lastrevid': page.get('lastrevid'),
                'length': page.get('length'),
                'fullurl': page.get('fullurl'),
            }
            # revision 区段
            if 'revisions' in page:
                rev = page['revisions'][0]
                item['last_edit_time'] = rev.get('timestamp')
                item['last_edit_user'] = rev.get('user')
                item['last_edit_comment'] = rev.get('comment')
                item['last_edit_size'] = rev.get('size')
            else:
                item['last_edit_time'] = None
                item['last_edit_user'] = None
                item['last_edit_comment'] = None
                item['last_edit_size'] = None

            results.append(item)
        print(f"已抓取{len(results)}/{len(pages)}条元数据")
        time.sleep(0.2)
    return results

def save_to_json(data, filename):
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def save_to_csv(data, filename):
    if not data:
        print("没有数据显示")
        return
    fieldnames = list(data[0].keys())
    with open(filename, 'w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(data)

if __name__ == '__main__':
    pages = get_all_page_metadata(API_URL)
    metadata = fetch_metadata(pages, API_URL)
    save_to_json(metadata, 'mediawiki_metadata.json')
    save_to_csv(metadata, 'mediawiki_metadata.csv')
    print("已保存为 mediawiki_metadata.json 和 mediawiki_metadata.csv!")
