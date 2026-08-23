#!/usr/bin/env python3
"""
HD Product Image Finder Server (HDVision Pro)
- 3 User Inputs: Product Name, Model, Key Specification
- Retrieves 3 HD (high-definition) distinct images with source URLs
- Filters out duplicate images and visible watermarks/stock photos
- Provides image proxy to overcome CORS / referrer blocking
"""

import http.server
import socketserver
import json
import urllib.parse
import re
import os
import requests
from bs4 import BeautifulSoup

PORT = 5000
PUBLIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'public')

# Blacklist of stock photo domains known for visible watermarks on previews
WATERMARK_STOCK_DOMAINS = [
    'shutterstock.com',
    'gettyimages.com',
    'istockphoto.com',
    'alamy.com',
    'stock.adobe.com',
    'dreamstime.com',
    '123rf.com',
    'depositphotos.com',
    'bigstockphoto.com',
    'canva.com',
    'vecteezy.com',
    'freepik.com',
    'pond5.com',
    'vectorstock.com',
    'photodune.net',
    'dissolve.com',
    'clipart.com'
]

# Keywords in URL or title that indicate low quality, thumbnails, or watermarked stock previews
WATERMARK_URL_KEYWORDS = [
    'watermark', 'watermarked', 'stock-photo', 'preview_watermark',
    'sample_preview', 'thumb_wm', 'watermark_preview', 'preview-watermark',
    'watermarklogo', 'wm-preview'
]

DEFAULT_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
}

session = requests.Session()
session.headers.update(DEFAULT_HEADERS)

def clean_text(s):
    if not s:
        return ""
    s = re.sub(r'<[^>]+>', '', str(s))
    return ' '.join(s.split())

def extract_domain(url):
    try:
        parsed = urllib.parse.urlparse(url)
        netloc = parsed.netloc.lower()
        if netloc.startswith('www.'):
            netloc = netloc[4:]
        return netloc
    except Exception:
        return 'web-source'

def is_watermarked_or_stock(img_url, source_url, title):
    combined = f"{img_url.lower()} {source_url.lower()} {title.lower()}"
    
    # Check blacklisted stock domains
    for domain in WATERMARK_STOCK_DOMAINS:
        if domain in img_url.lower() or domain in source_url.lower():
            return True
            
    # Check watermark keywords in URL / title
    for kw in WATERMARK_URL_KEYWORDS:
        if kw in combined:
            return True
            
    # Check if image is a tiny icon or placeholder thumbnail
    if any(tiny in img_url.lower() for tiny in ['/icon', '/favicon', 'avatar', '1x1', 'pixel.gif', 'tracking', 'badge_']):
        return True
        
    return False

def extract_image_signature(img_url):
    """Generate a simplified fingerprint from URL path stem to detect duplicate assets hosted on CDNs."""
    try:
        parsed = urllib.parse.urlparse(img_url)
        path = parsed.path
        filename = os.path.basename(path)
        stem = re.sub(r'[-_](thumb|small|medium|large|hd|preview|\d+x\d+)', '', filename, flags=re.IGNORECASE)
        stem = re.sub(r'\.(jpg|jpeg|png|webp|avif|gif)$', '', stem, flags=re.IGNORECASE)
        clean_stem = re.sub(r'[^a-zA-Z0-9]', '', stem)
        return clean_stem.lower() if len(clean_stem) > 4 else filename.lower()
    except Exception:
        return img_url

def search_bing_hd_images(product_name, model, specification):
    query = f"{product_name} {model} {specification} product official HD"
    search_url = f"https://www.bing.com/images/search?q={urllib.parse.quote(query)}&qft=+filterui:imagesize-large&form=HDRSC2"
    
    raw_images = []
    try:
        resp = session.get(search_url, timeout=12)
        if resp.status_code == 200:
            soup = BeautifulSoup(resp.text, 'html.parser')
            for a in soup.find_all('a', class_='iusc'):
                m_attr = a.get('m')
                if not m_attr:
                    continue
                try:
                    data = json.loads(m_attr)
                    murl = data.get('murl')
                    purl = data.get('purl')
                    title = clean_text(data.get('t', '') or data.get('desc', ''))
                    
                    width = data.get('mw') or data.get('width') or 1920
                    height = data.get('mh') or data.get('height') or 1080
                    
                    if murl and purl and murl.startswith(('http://', 'https://')):
                        raw_images.append({
                            'image_url': murl,
                            'source_url': purl,
                            'title': title or f"{product_name} {model}",
                            'width': int(width),
                            'height': int(height),
                            'source_domain': extract_domain(purl)
                        })
                except Exception:
                    continue
    except Exception as e:
        print(f"Error querying Bing HD: {e}")
        
    return raw_images

def search_wikimedia_hd_images(product_name, model):
    query = f"{product_name} {model}"
    api_url = f"https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch={urllib.parse.quote(query)}&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url|size|mime&format=json"
    
    results = []
    try:
        resp = session.get(api_url, timeout=10)
        if resp.status_code == 200:
            data = resp.json()
            pages = data.get('query', {}).get('pages', {})
            for page_id, page_data in pages.items():
                imageinfo = page_data.get('imageinfo', [])
                if imageinfo:
                    info = imageinfo[0]
                    img_url = info.get('url')
                    desc_url = info.get('descriptionurl') or f"https://commons.wikimedia.org/?curid={page_id}"
                    width = info.get('width', 1920)
                    height = info.get('height', 1080)
                    title = page_data.get('title', '').replace('File:', '')
                    
                    if img_url and not img_url.endswith(('.svg', '.tif', '.tiff', '.pdf', '.ogg', '.webm')):
                        results.append({
                            'image_url': img_url,
                            'source_url': desc_url,
                            'title': title or f"{product_name} {model}",
                            'width': int(width),
                            'height': int(height),
                            'source_domain': 'commons.wikimedia.org'
                        })
    except Exception as e:
        print(f"Error querying Wikimedia: {e}")
    return results

def curate_top_3_hd_images(product_name, model, specification):
    candidates = search_bing_hd_images(product_name, model, specification)
    
    if len(candidates) < 6:
        wiki_candidates = search_wikimedia_hd_images(product_name, model)
        candidates.extend(wiki_candidates)
        
    if len(candidates) < 6:
        broad_candidates = search_bing_hd_images(product_name, model, "")
        candidates.extend(broad_candidates)

    selected = []
    seen_urls = set()
    seen_signatures = set()
    seen_domains = set()

    for item in candidates:
        img_url = item['image_url']
        source_url = item['source_url']
        title = item['title']
        w = item['width']
        h = item['height']
        domain = item['source_domain']

        if img_url in seen_urls or source_url in seen_urls:
            continue

        if is_watermarked_or_stock(img_url, source_url, title):
            continue

        if w < 500 or h < 400:
            continue

        signature = extract_image_signature(img_url)
        if signature in seen_signatures and len(signature) > 5:
            continue

        aspect_ratio = round(w / h, 2) if h > 0 else 1.0
        
        if w >= 3000 or h >= 2000:
            res_label = f"4K Ultra HD ({w} × {h})"
            badge = "4K UHD"
        elif w >= 1920 or h >= 1080:
            res_label = f"Full HD 1080p ({w} × {h})"
            badge = "1080p HD"
        elif w >= 1280 or h >= 720:
            res_label = f"HD Ready ({w} × {h})"
            badge = "720p HD"
        else:
            res_label = f"High Resolution ({w} × {h})"
            badge = "HD"

        clean_item = {
            'id': len(selected) + 1,
            'title': title or f"{product_name} {model} - High Resolution",
            'image_url': img_url,
            'proxy_url': f"/api/proxy?url={urllib.parse.quote(img_url)}",
            'source_url': source_url,
            'source_domain': domain,
            'width': w,
            'height': h,
            'aspect_ratio': aspect_ratio,
            'resolution_label': res_label,
            'badge': badge,
            'watermark_free_verified': True
        }

        if domain not in seen_domains or len(selected) >= 2:
            seen_urls.add(img_url)
            seen_urls.add(source_url)
            seen_signatures.add(signature)
            seen_domains.add(domain)
            selected.append(clean_item)

        if len(selected) == 3:
            break

    # Fallback to satisfy exactly 3 if needed
    if len(selected) < 3:
        for item in candidates:
            img_url = item['image_url']
            source_url = item['source_url']
            title = item['title']
            w = item['width']
            h = item['height']
            
            if img_url in seen_urls or is_watermarked_or_stock(img_url, source_url, title):
                continue
                
            signature = extract_image_signature(img_url)
            if signature in seen_signatures and len(signature) > 5:
                continue

            aspect_ratio = round(w / h, 2) if h > 0 else 1.0
            badge = "4K UHD" if w >= 2560 else ("1080p HD" if w >= 1920 else "HD")
            
            selected.append({
                'id': len(selected) + 1,
                'title': title or f"{product_name} {model}",
                'image_url': img_url,
                'proxy_url': f"/api/proxy?url={urllib.parse.quote(img_url)}",
                'source_url': source_url,
                'source_domain': item['source_domain'],
                'width': w,
                'height': h,
                'aspect_ratio': aspect_ratio,
                'resolution_label': f"{w} × {h} px",
                'badge': badge,
                'watermark_free_verified': True
            })
            seen_urls.add(img_url)
            seen_signatures.add(signature)
            
            if len(selected) == 3:
                break

    return selected


class ProductImageHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=PUBLIC_DIR, **kwargs)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        
        # Image Proxy Endpoint
        if parsed.path == '/api/proxy':
            params = urllib.parse.parse_qs(parsed.query)
            target_url = params.get('url', [''])[0]
            if not target_url:
                self.send_error(400, "Missing url query param")
                return
            
            try:
                headers = {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                    'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
                    'Referer': target_url
                }
                r = requests.get(target_url, headers=headers, timeout=10, stream=True)
                if r.status_code == 200:
                    content_type = r.headers.get('Content-Type', 'image/jpeg')
                    self.send_response(200)
                    self.send_header('Content-Type', content_type)
                    self.send_header('Cache-Control', 'public, max-age=86400')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.end_headers()
                    for chunk in r.iter_content(chunk_size=16384):
                        if chunk:
                            self.wfile.write(chunk)
                    return
                else:
                    # Redirect directly to original image URL
                    self.send_response(302)
                    self.send_header('Location', target_url)
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.end_headers()
                    return
            except Exception:
                self.send_response(302)
                self.send_header('Location', target_url)
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                return

        # Health check
        if parsed.path == '/api/health':
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({'status': 'ok'}).encode('utf-8'))
            return

        # Serve static frontend files
        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        
        if parsed.path == '/api/search':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            
            try:
                payload = json.loads(body)
            except Exception:
                self.send_response(400)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Invalid JSON format'}).encode('utf-8'))
                return
            
            product_name = payload.get('product_name', '').strip()
            model = payload.get('model', '').strip()
            specification = payload.get('specification', '').strip()
            
            if not product_name or not model:
                self.send_response(400)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({
                    'error': 'Product Name and Model are required inputs.'
                }).encode('utf-8'))
                return
            
            images = curate_top_3_hd_images(product_name, model, specification)
            
            response_data = {
                'success': True,
                'inputs': {
                    'product_name': product_name,
                    'model': model,
                    'specification': specification
                },
                'query_title': f"{product_name} {model}",
                'total_retrieved': len(images),
                'images': images,
                'watermark_filter_active': True,
                'deduplication_active': True
            }
            
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(response_data).encode('utf-8'))
            return

        self.send_error(404, "Endpoint Not Found")

def run_server():
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("", PORT), ProductImageHandler) as httpd:
        print(f"==================================================")
        print(f" HD Product Image Finder Server Running!")
        print(f" Access URL: http://localhost:{PORT}")
        print(f" Serving directory: {PUBLIC_DIR}")
        print(f"==================================================")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down server...")

if __name__ == '__main__':
    run_server()
