import urllib.request
import json
import urllib.parse

def verify_all():
    print("==================================================")
    print(" VERIFYING HD PRODUCT IMAGE FINDER APPLICATION")
    print("==================================================")

    # 1. Test Static Assets
    endpoints = [
        ('/', 'text/html'),
        ('/style.css', 'text/css'),
        ('/app.js', 'application/javascript'),
        ('/api/health', 'application/json')
    ]

    for path, expected_type in endpoints:
        url = f'http://localhost:5000{path}'
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        res = urllib.request.urlopen(req, timeout=5)
        content = res.read()
        assert res.status == 200, f"Failed on {path}: {res.status}"
        print(f"[PASS] GET {path:15} -> 200 OK ({len(content):,} bytes)")

    # 2. Test 3-Input Search API with Sony WH-1000XM5
    payload = {
        "product_name": "Sony Headphones",
        "model": "WH-1000XM5",
        "specification": "Silver Wireless Noise Cancelling 30h"
    }
    req = urllib.request.Request(
        'http://localhost:5000/api/search',
        data=json.dumps(payload).encode('utf-8'),
        headers={'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'}
    )
    res = urllib.request.urlopen(req, timeout=15)
    data = json.loads(res.read().decode('utf-8'))
    
    assert data.get('success') is True, "Search API success was not True"
    images = data.get('images', [])
    assert len(images) == 3, f"Expected 3 images, got {len(images)}"

    print(f"\n[PASS] POST /api/search -> Retrieved {len(images)} HD images successfully:")
    for idx, img in enumerate(images, 1):
        assert img['image_url'].startswith('http'), "Image URL must be valid HTTP"
        assert img['source_url'].startswith('http'), "Source URL must be valid HTTP"
        assert img['watermark_free_verified'] is True, "Image must be watermark-free verified"
        assert img['width'] >= 500 and img['height'] >= 400, "Image must meet HD minimum resolution"
        print(f"       Card #{idx}: [{img['badge']}] {img['width']}x{img['height']} px | {img['source_domain']}")
        print(f"       Image: {img['image_url'][:70]}...")
        print(f"       Source: {img['source_url']}")

    print("\n==================================================")
    print(" ALL BACKEND, FRONTEND, AND PIPELINE TESTS PASSED!")
    print("==================================================")

if __name__ == '__main__':
    verify_all()
