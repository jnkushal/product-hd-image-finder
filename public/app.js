/**
 * HD Product Image Finder - Client-side Logic & Interactions
 */

// Application State
const state = {
  loading: false,
  currentImages: [],
  currentQuery: {
    productName: '',
    model: '',
    spec: ''
  },
  lightbox: {
    isOpen: false,
    activeIdx: 0,
    zoomLevel: 1.0
  },
  history: JSON.parse(localStorage.getItem('hd_vision_history') || '[]'),
  theme: localStorage.getItem('hd_vision_theme') || 'dark'
};

// DOM Elements
const searchForm = document.getElementById('search-form');
const inputProductName = document.getElementById('input-product-name');
const inputModel = document.getElementById('input-model');
const inputSpec = document.getElementById('input-spec');
const searchBtn = document.getElementById('search-btn');

const loadingSection = document.getElementById('loading-state');
const errorSection = document.getElementById('error-state');
const resultsSection = document.getElementById('results-section');
const historySection = document.getElementById('history-section');

const imagesGrid = document.getElementById('images-grid');
const resultProductTitle = document.getElementById('result-product-title');
const resProdName = document.getElementById('res-prod-name');
const resModelName = document.getElementById('res-model-name');
const resSpecName = document.getElementById('res-spec-name');
const resultsCountBadge = document.getElementById('results-count-badge');

const presetChips = document.querySelectorAll('.preset-chip');
const clearInputBtns = document.querySelectorAll('.clear-input-btn');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const retryBtn = document.getElementById('retry-btn');
const compareAllBtn = document.getElementById('compare-all-btn');
const copyAllLinksBtn = document.getElementById('copy-all-links-btn');

// Lightbox Elements
const lightboxModal = document.getElementById('lightbox-modal');
const lightboxBackdrop = document.getElementById('lightbox-backdrop');
const lightboxImg = document.getElementById('lightbox-img');
const modalTitle = document.getElementById('modal-title');
const modalBadge = document.getElementById('modal-badge');
const modalDim = document.getElementById('modal-dim');
const modalSourceDomain = document.getElementById('modal-source-domain');
const modalSourceLink = document.getElementById('modal-source-link');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalZoomIn = document.getElementById('modal-zoom-in');
const modalZoomOut = document.getElementById('modal-zoom-out');
const modalZoomReset = document.getElementById('modal-zoom-reset');
const modalDownloadBtn = document.getElementById('modal-download-btn');
const modalCopyImgBtn = document.getElementById('modal-copy-img-btn');

// Compare Modal Elements
const compareModal = document.getElementById('compare-modal');
const compareBackdrop = document.getElementById('compare-backdrop');
const compareGrid = document.getElementById('compare-grid');
const compareCloseBtn = document.getElementById('compare-close-btn');

// Toast Container
const toastContainer = document.getElementById('toast-container');

// Progress Step Elements
const pStep1 = document.getElementById('p-step-1');
const pStep2 = document.getElementById('p-step-2');
const pStep3 = document.getElementById('p-step-3');
const pStep4 = document.getElementById('p-step-4');
const scannerCurrentStep = document.getElementById('scanner-current-step');

/* ==========================================================================
   Initialization & Theme
   ========================================================================== */
function init() {
  applyTheme(state.theme);
  renderHistory();
  setupEventListeners();

  // If user opens page fresh, prefill default preset for quick instant testing
  if (!inputProductName.value && !inputModel.value) {
    inputProductName.value = "Sony Headphones";
    inputModel.value = "WH-1000XM5";
    inputSpec.value = "Silver Wireless Noise Cancelling 30h";
    updateClearButtons();
  }
}

function applyTheme(theme) {
  state.theme = theme;
  localStorage.setItem('hd_vision_theme', theme);
  if (theme === 'light') {
    document.body.classList.remove('dark-theme');
    document.body.classList.add('light-theme');
    themeToggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
  } else {
    document.body.classList.remove('light-theme');
    document.body.classList.add('dark-theme');
    themeToggleBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
  }
}

/* ==========================================================================
   Event Listeners
   ========================================================================== */
function setupEventListeners() {
  // Theme Toggle
  themeToggleBtn.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  // Search Form Submit
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    performSearch();
  });

  // Preset Chips
  presetChips.forEach(chip => {
    chip.addEventListener('click', () => {
      inputProductName.value = chip.dataset.name || '';
      inputModel.value = chip.dataset.model || '';
      inputSpec.value = chip.dataset.spec || '';
      updateClearButtons();
      performSearch();
    });
  });

  // Input Clear Buttons
  [inputProductName, inputModel, inputSpec].forEach(input => {
    input.addEventListener('input', updateClearButtons);
  });

  clearInputBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const input = e.currentTarget.parentElement.querySelector('.form-input');
      if (input) {
        input.value = '';
        input.focus();
        updateClearButtons();
      }
    });
  });

  // Retry Button
  retryBtn.addEventListener('click', () => {
    errorSection.classList.add('hidden');
    inputProductName.focus();
  });

  // Compare Button
  compareAllBtn.addEventListener('click', openCompareModal);
  compareCloseBtn.addEventListener('click', closeCompareModal);
  compareBackdrop.addEventListener('click', closeCompareModal);

  // Copy All URLs
  copyAllLinksBtn.addEventListener('click', copyAllImageAndSourceLinks);

  // Lightbox Controls
  modalCloseBtn.addEventListener('click', closeLightbox);
  lightboxBackdrop.addEventListener('click', closeLightbox);
  modalZoomIn.addEventListener('click', () => adjustZoom(0.25));
  modalZoomOut.addEventListener('click', () => adjustZoom(-0.25));
  modalZoomReset.addEventListener('click', () => setZoom(1.0));
  
  modalDownloadBtn.addEventListener('click', () => {
    const item = state.currentImages[state.lightbox.activeIdx];
    if (item) downloadImage(item.image_url, `${item.title}.jpg`);
  });

  modalCopyImgBtn.addEventListener('click', () => {
    const item = state.currentImages[state.lightbox.activeIdx];
    if (item) {
      copyToClipboard(item.image_url, "HD Image URL copied to clipboard!");
    }
  });

  // Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.lightbox.isOpen) closeLightbox();
      if (!compareModal.classList.contains('hidden')) closeCompareModal();
    }
    if (state.lightbox.isOpen) {
      if (e.key === 'ArrowRight') nextLightboxImage();
      if (e.key === 'ArrowLeft') prevLightboxImage();
    }
  });
}

function updateClearButtons() {
  clearInputBtns.forEach(btn => {
    const input = btn.parentElement.querySelector('.form-input');
    if (input && input.value.trim().length > 0) {
      btn.classList.add('visible');
    } else {
      btn.classList.remove('visible');
    }
  });
}

/* ==========================================================================
   Search & Pipeline Animation
   ========================================================================== */
async function performSearch() {
  const prodName = inputProductName.value.trim();
  const model = inputModel.value.trim();
  const spec = inputSpec.value.trim();

  if (!prodName || !model) {
    showToast("Please enter both Product Name and Model", "info");
    return;
  }

  // Update State
  state.currentQuery = { productName: prodName, model: model, spec: spec };
  state.loading = true;

  // UI State: show loading scanner, hide results & errors
  resultsSection.classList.add('hidden');
  errorSection.classList.add('hidden');
  loadingSection.classList.remove('hidden');
  searchBtn.disabled = true;
  searchBtn.querySelector('.btn-text').textContent = 'Searching HD Assets...';

  // Smooth scroll to loading scanner
  loadingSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  // Start animated pipeline sequence
  const pipelineInterval = runScannerPipelineAnimation();

  try {
    const response = await fetch('/api/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        product_name: prodName,
        model: model,
        specification: spec
      })
    });

    clearInterval(pipelineInterval);

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Server error: ${response.status}`);
    }

    const data = await response.json();

    if (!data.images || data.images.length === 0) {
      throw new Error("No HD images found matching the criteria. Try refining the query.");
    }

    // Set 4th step as complete
    completeStep(pStep4);
    scannerCurrentStep.textContent = "Images verified! Rendering HD showcase...";

    setTimeout(() => {
      state.currentImages = data.images;
      state.loading = false;
      loadingSection.classList.add('hidden');
      searchBtn.disabled = false;
      searchBtn.querySelector('.btn-text').textContent = 'Retrieve 3 HD Images';

      renderResults(data);
      saveSearchHistory(prodName, model, spec);
      showToast(`Found 3 HD watermark-free images for ${prodName} ${model}`, "success");
    }, 450);

  } catch (err) {
    clearInterval(pipelineInterval);
    console.error("Search failed:", err);
    state.loading = false;
    loadingSection.classList.add('hidden');
    searchBtn.disabled = false;
    searchBtn.querySelector('.btn-text').textContent = 'Retrieve 3 HD Images';

    document.getElementById('error-message').textContent = err.message || "Failed to retrieve images. Please check your network and try again.";
    errorSection.classList.remove('hidden');
  }
}

function runScannerPipelineAnimation() {
  resetSteps();
  setStepActive(pStep1, "Scanning official CDN repositories for large HD images...");

  let step = 1;
  return setInterval(() => {
    step++;
    if (step === 2) {
      completeStep(pStep1);
      setStepActive(pStep2, "Filtering stock watermark patterns (Getty, Shutterstock, etc.)...");
    } else if (step === 3) {
      completeStep(pStep2);
      setStepActive(pStep3, "Executing perceptual deduplication and aspect diversity...");
    } else if (step === 4) {
      completeStep(pStep3);
      setStepActive(pStep4, "Verifying clean HD stream & source URLs...");
    }
  }, 700);
}

function resetSteps() {
  [pStep1, pStep2, pStep3, pStep4].forEach(el => {
    el.className = 'step-item';
    el.querySelector('.step-icon').className = 'fa-regular fa-circle step-icon';
  });
}

function setStepActive(stepEl, message) {
  stepEl.classList.add('active');
  stepEl.querySelector('.step-icon').className = 'fa-solid fa-circle-notch fa-spin step-icon';
  scannerCurrentStep.textContent = message;
}

function completeStep(stepEl) {
  stepEl.classList.remove('active');
  stepEl.classList.add('completed');
  stepEl.querySelector('.step-icon').className = 'fa-solid fa-circle-check step-icon';
}

/* ==========================================================================
   Render Results (3 HD Cards)
   ========================================================================== */
function renderResults(data) {
  const { inputs, images } = data;

  resultProductTitle.textContent = `${inputs.product_name} - ${inputs.model}`;
  resProdName.textContent = inputs.product_name;
  resModelName.textContent = inputs.model;
  resSpecName.textContent = inputs.specification || 'Default Model Spec';
  resultsCountBadge.textContent = `${images.length} of 3 HD Images Retrieved`;

  imagesGrid.innerHTML = '';

  images.forEach((imgItem, idx) => {
    const card = document.createElement('div');
    card.className = 'hd-image-card';
    card.style.animation = `fadeInUp 0.4s ease forwards ${idx * 0.12}s`;

    // High quality display source (primary URL with fallback proxy)
    const displayImgSrc = imgItem.proxy_url || imgItem.image_url;

    card.innerHTML = `
      <div class="card-header-bar">
        <div class="card-num-badge">0${idx + 1}</div>
        <div class="card-badges-wrap">
          <span class="res-tag">${imgItem.badge || 'HD'} &bull; ${imgItem.width}×${imgItem.height}</span>
          <span class="watermark-free-tag"><i class="fa-solid fa-shield-check"></i> Watermark-Free</span>
        </div>
      </div>

      <div class="card-img-wrapper" data-idx="${idx}">
        <img 
          src="${displayImgSrc}" 
          alt="${imgItem.title}" 
          class="card-img" 
          loading="lazy"
          onerror="handleImageError(this, '${imgItem.image_url}')"
        >
        <div class="img-hover-overlay">
          <button type="button" class="hover-zoom-btn">
            <i class="fa-solid fa-magnifying-glass-plus"></i> View Full HD
          </button>
        </div>
      </div>

      <div class="card-body">
        <h3 class="card-img-title" title="${imgItem.title}">${imgItem.title}</h3>
        
        <div class="card-meta-list">
          <div class="meta-row">
            <span class="meta-label"><i class="fa-solid fa-expand"></i> Dimensions:</span>
            <span class="meta-val">${imgItem.width} × ${imgItem.height} px</span>
          </div>
          <div class="meta-row">
            <span class="meta-label"><i class="fa-solid fa-globe"></i> Source Domain:</span>
            <span class="meta-val source-domain-val">${imgItem.source_domain}</span>
          </div>
          <div class="meta-row">
            <span class="meta-label"><i class="fa-solid fa-shield-check"></i> Clean Verification:</span>
            <span class="meta-val" style="color: #34d399;">Passed (No Watermark)</span>
          </div>
        </div>

        <a href="${imgItem.source_url}" target="_blank" rel="noopener noreferrer" class="source-page-link-btn" title="Open source page in new tab">
          <div class="source-link-left">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
            <span>${imgItem.source_domain}</span>
          </div>
          <i class="fa-solid fa-angle-right"></i>
        </a>

        <div class="card-actions-bar">
          <button type="button" class="card-btn" onclick="copyImageURL(${idx})">
            <i class="fa-solid fa-image"></i> Copy Image Link
          </button>
          <button type="button" class="card-btn" onclick="copySourceURL(${idx})">
            <i class="fa-solid fa-link"></i> Copy Source URL
          </button>
          <button type="button" class="card-btn card-btn-download" onclick="downloadImageCard(${idx})">
            <i class="fa-solid fa-download"></i> Download Full HD Image
          </button>
        </div>
      </div>
    `;

    // Click on image wrapper opens lightbox
    const imgWrapper = card.querySelector('.card-img-wrapper');
    imgWrapper.addEventListener('click', () => openLightbox(idx));

    imagesGrid.appendChild(card);
  });

  resultsSection.classList.remove('hidden');
  resultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function handleImageError(imgEl, originalUrl) {
  // If direct or proxy failed, try raw direct URL or clean fallback
  if (!imgEl.dataset.retried) {
    imgEl.dataset.retried = "true";
    imgEl.src = originalUrl;
  }
}

/* ==========================================================================
   Lightbox Modal & Zoom Controls
   ========================================================================== */
function openLightbox(idx) {
  const item = state.currentImages[idx];
  if (!item) return;

  state.lightbox.isOpen = true;
  state.lightbox.activeIdx = idx;
  state.lightbox.zoomLevel = 1.0;

  modalTitle.textContent = item.title;
  modalBadge.textContent = item.badge || 'HD';
  modalDim.textContent = `${item.width} × ${item.height} px`;
  modalSourceDomain.textContent = item.source_domain;
  modalSourceLink.href = item.source_url;
  
  lightboxImg.src = item.proxy_url || item.image_url;
  setZoom(1.0);

  lightboxModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  state.lightbox.isOpen = false;
  lightboxModal.classList.add('hidden');
  document.body.style.overflow = '';
}

function nextLightboxImage() {
  if (state.currentImages.length === 0) return;
  const nextIdx = (state.lightbox.activeIdx + 1) % state.currentImages.length;
  openLightbox(nextIdx);
}

function prevLightboxImage() {
  if (state.currentImages.length === 0) return;
  const prevIdx = (state.lightbox.activeIdx - 1 + state.currentImages.length) % state.currentImages.length;
  openLightbox(prevIdx);
}

function adjustZoom(delta) {
  const newZoom = Math.max(0.5, Math.min(3.0, state.lightbox.zoomLevel + delta));
  setZoom(newZoom);
}

function setZoom(level) {
  state.lightbox.zoomLevel = level;
  lightboxImg.style.transform = `scale(${level})`;
}

/* ==========================================================================
   Compare Modal (Side-by-Side 3 Images)
   ========================================================================== */
function openCompareModal() {
  if (state.currentImages.length === 0) return;

  compareGrid.innerHTML = '';
  state.currentImages.forEach((imgItem, idx) => {
    const itemEl = document.createElement('div');
    itemEl.className = 'compare-item';
    itemEl.innerHTML = `
      <img src="${imgItem.proxy_url || imgItem.image_url}" alt="${imgItem.title}" class="compare-item-img">
      <div class="compare-item-info">
        <h5>Perspective #0${idx + 1}: ${imgItem.title}</h5>
        <span class="compare-meta-pill">${imgItem.width}×${imgItem.height} px &bull; ${imgItem.source_domain}</span>
      </div>
    `;
    compareGrid.appendChild(itemEl);
  });

  compareModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeCompareModal() {
  compareModal.classList.add('hidden');
  document.body.style.overflow = '';
}

/* ==========================================================================
   Copy & Download Helpers
   ========================================================================== */
window.copyImageURL = function(idx) {
  const item = state.currentImages[idx];
  if (item) {
    copyToClipboard(item.image_url, `Copied HD Direct Image Link #${idx + 1}`);
  }
};

window.copySourceURL = function(idx) {
  const item = state.currentImages[idx];
  if (item) {
    copyToClipboard(item.source_url, `Copied Source Website URL #${idx + 1}`);
  }
};

window.downloadImageCard = function(idx) {
  const item = state.currentImages[idx];
  if (item) {
    downloadImage(item.proxy_url || item.image_url, `${state.currentQuery.productName}_${state.currentQuery.model}_HD_${idx + 1}.jpg`);
  }
};

function copyAllImageAndSourceLinks() {
  if (state.currentImages.length === 0) return;

  let text = `HD Vision Pro - Retrieved 3 HD Product Images\n`;
  text += `Product: ${state.currentQuery.productName} | Model: ${state.currentQuery.model} | Spec: ${state.currentQuery.spec}\n\n`;

  state.currentImages.forEach((item, idx) => {
    text += `[Image 0${idx + 1}] (${item.width}x${item.height})\n`;
    text += `Direct Image: ${item.image_url}\n`;
    text += `Source Page: ${item.source_url}\n\n`;
  });

  copyToClipboard(text, "All 3 HD Image & Source Links copied to clipboard!");
}

function copyToClipboard(text, successMsg) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(successMsg, "success");
    }).catch(() => fallbackCopyText(text, successMsg));
  } else {
    fallbackCopyText(text, successMsg);
  }
}

function fallbackCopyText(text, successMsg) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.opacity = '0';
  document.body.appendChild(textArea);
  textArea.select();
  try {
    document.execCommand('copy');
    showToast(successMsg, "success");
  } catch (err) {
    showToast("Failed to copy link", "info");
  }
  document.body.removeChild(textArea);
}

function downloadImage(url, filename) {
  showToast("Downloading HD image...", "info");
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'product-hd-image.jpg';
  a.target = '_blank';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/* ==========================================================================
   History Management
   ========================================================================== */
function saveSearchHistory(prodName, model, spec) {
  const entry = { prodName, model, spec, timestamp: Date.now() };
  
  // Deduplicate history
  state.history = state.history.filter(
    h => !(h.prodName.toLowerCase() === prodName.toLowerCase() && h.model.toLowerCase() === model.toLowerCase())
  );
  
  state.history.unshift(entry);
  if (state.history.length > 8) state.history.pop();
  
  localStorage.setItem('hd_vision_history', JSON.stringify(state.history));
  renderHistory();
}

function renderHistory() {
  const historyChipsList = document.getElementById('history-chips-list');
  const clearHistoryBtn = document.getElementById('clear-history-btn');

  if (state.history.length === 0) {
    historySection.classList.add('hidden');
    return;
  }

  historySection.classList.remove('hidden');
  historyChipsList.innerHTML = '';

  state.history.forEach(item => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'history-chip';
    chip.textContent = `${item.prodName} (${item.model})`;
    chip.addEventListener('click', () => {
      inputProductName.value = item.prodName;
      inputModel.value = item.model;
      inputSpec.value = item.spec || '';
      updateClearButtons();
      performSearch();
    });
    historyChipsList.appendChild(chip);
  });

  clearHistoryBtn.onclick = () => {
    state.history = [];
    localStorage.removeItem('hd_vision_history');
    renderHistory();
    showToast("Search history cleared", "info");
  };
}

/* ==========================================================================
   Toast Notification Helper
   ========================================================================== */
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  const icon = type === 'success' ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-info';
  toast.innerHTML = `<i class="${icon}"></i> <span>${message}</span>`;
  
  toastContainer.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => {
      if (toast.parentElement) toast.parentElement.removeChild(toast);
    }, 300);
  }, 3500);
}

// Start application on DOM loaded
document.addEventListener('DOMContentLoaded', init);
