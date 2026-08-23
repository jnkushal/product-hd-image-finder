# HD Product Image Finder (HDVision Pro)

A modern, high-aesthetic web application designed to take 3 product inputs from the user and retrieve **3 distinct, high-definition (HD/4K), watermark-free product images** along with their **source URLs**.

---

## 🌟 Key Features

1. **3 Precision Inputs**:
   - **Product Name** (e.g. *Sony Headphones*, *Apple iPhone*, *Tesla*)
   - **Model / Series** (e.g. *WH-1000XM5*, *15 Pro*, *Model S Plaid*)
   - **Key Specification** (e.g. *Silver Wireless Noise Cancelling 30h*, *Natural Titanium 256GB*, *Tri-Motor AWD*)

2. **Deduplication Engine**:
   - URL & CDN stem fingerprint normalization.
   - Domain diversity heuristic ensuring 3 distinct angles/perspectives.
   - Eliminates redundant thumbnail versions and duplicate assets.

3. **Zero-Watermark Guarantee**:
   - Domain blacklist filtering out major stock photo sites (*Getty Images, Shutterstock, iStock, Adobe Stock preview, Alamy, Dreamstime, etc.*).
   - Filters out URLs and titles with watermark indicators.
   - Prioritizes official manufacturer press images, high-res retail CDNs, and verified tech review repositories.

4. **Rich Visual Showcase & Tools**:
   - **3 HD Showcase Cards** displaying exact resolution (e.g., `2400 × 1600 px`), HD badge (`4K UHD`, `1080p HD`), and "Verified Watermark-Free" shield.
   - **Direct Source Link** with domain favicon and verified link to the host article/store.
   - **Interactive Fullscreen Lightbox** with smooth zoom (+/-), pan, and reset.
   - **Side-by-Side Comparison Mode** to inspect all 3 perspectives simultaneously.
   - **Quick Actions**: "Copy Image Link", "Copy Source URL", "Copy All URLs", and "Download Full HD Image".
   - **6 Quick Demo Presets** for instant 1-click testing.
   - **Search History Drawer** in `localStorage`.

---

## 🚀 How to Run

1. Open PowerShell or Command Prompt in this folder:
   ```powershell
   cd C:\Users\jaink\.gemini\antigravity-ide\scratch\product-hd-image-finder
   ```
2. Start the server:
   ```powershell
   python server.py
   ```
3. Open your browser and navigate to:
   ```
   http://localhost:5000
   ```
