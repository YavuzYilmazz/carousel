(function() {
    'use strict';
    
    if (!window.location.pathname.match(/^\/$|^\/index\.html$/)) {
        console.log("wrong page");
        return;
    }

    const PRODUCT_CAROUSEL_CONFIG = {
        productDataSourceUrl: "https://gist.githubusercontent.com/sevindi/8bcbde9f02c1d4abe112809c974e1f49/raw/9bf93b58df623a9b16f1db721cd0a7a539296cf0/products.json",
        carouselHeaderTitle: "Beğenebileceğinizi Düşündüklerimiz",
        localStorageProductCacheKey: "product_data",
        localStorageFavoritesKey: "user_favorites"
    };

    class LazyProductRenderer {
        constructor() {
            this.productQueue = [];
            this.renderBatch = 3;
            this.intersectionObserver = null;
            this.isProcessing = false;
            this.pendingElements = new WeakSet();
        }

        initIntersectionObserver() {
            this.intersectionObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting && this.pendingElements.has(entry.target)) {
                        this.renderProductElement(entry.target);
                        this.pendingElements.delete(entry.target);
                        this.intersectionObserver.unobserve(entry.target);
                    }
                });
            }, { rootMargin: '50px' });
        }

        queueProduct(productData, container) {
            const placeholder = document.createElement('div');
            placeholder.className = 'product-placeholder';
            placeholder.dataset.productId = productData.id;
            placeholder.style.width = '250px';
            placeholder.style.height = '550px';
            placeholder.style.backgroundColor = '#f5f5f5';
            placeholder.style.borderRadius = '8px';
            placeholder.style.display = 'flex';
            placeholder.style.alignItems = 'center';
            placeholder.style.justifyContent = 'center';
            placeholder.innerHTML = '<div class="loading-spinner"></div>';
            
            container.appendChild(placeholder);
            this.pendingElements.add(placeholder);
            this.intersectionObserver.observe(placeholder);
            
            this.productQueue.push({ element: placeholder, data: productData });
        }

        renderProductElement(placeholderElement) {
            const productData = this.productQueue.find(item => item.element === placeholderElement)?.data;
            if (!productData) return;

            const productCard = this.createProductCard(productData);
            placeholderElement.parentNode.replaceChild(productCard, placeholderElement);
        }

        createProductCard(productData) {
            const cardBuilder = new ProductCardBuilder();
            return cardBuilder
                .setProductData(productData)
                .buildImageSection()
                .buildInfoSection()
                .buildPricingSection()
                .addInteractivity()
                .getCard();
        }
    }

    class ProductCardBuilder {
        constructor() {
            this.card = null;
            this.productData = null;
            this.favoriteManager = FavoriteManager.getInstance();
        }

        setProductData(data) {
            this.productData = data;
            this.card = document.createElement('div');
            this.card.className = 'product-card-container';
            this.card.dataset.id = data.id;
            return this;
        }

        buildImageSection() {
            const imageSection = document.createElement('div');
            imageSection.className = 'product-image-wrapper';
            
            const img = new Image();
            img.onload = () => {
                img.className = 'product-main-image loaded';
                imageSection.appendChild(img);
            };
            img.onerror = () => {
                img.src = 'https://via.placeholder.com/250x180?text=No+Image';
                img.className = 'product-main-image error';
                imageSection.appendChild(img);
            };
            img.src = this.productData.img;
            
            const favoriteBtn = this.createFavoriteButton();
            imageSection.appendChild(favoriteBtn);
            
            this.card.appendChild(imageSection);
            return this;
        }

        createFavoriteButton() {
            const btn = document.createElement('button');
            btn.className = 'favorite-heart-button';
            const isFavorite = this.favoriteManager.isFavorite(this.productData.id);
            
            if (isFavorite) btn.classList.add('favorited-state');
            
            btn.innerHTML = this.generateHeartIcon(isFavorite);
            return btn;
        }

        generateHeartIcon(isFavorite) {
            return `<svg viewBox="0 0 24 24" width="20" height="20">
                <path fill="${isFavorite ? '#ff9800' : 'none'}" 
                      stroke="${isFavorite ? '#ff9800' : '#666'}" 
                      stroke-width="1" 
                      d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>`;
        }

        buildInfoSection() {
            const infoSection = document.createElement('div');
            infoSection.className = 'product-information-section';
            
            const brand = document.createElement('div');
            brand.className = 'product-brand-name';
            brand.textContent = this.truncateText(this.productData.brand, 20);
            
            const title = document.createElement('h3');
            title.className = 'product-title-text';
            title.textContent = this.truncateText(this.productData.name, 50);
            
            const rating = this.createDynamicRating();
            
            infoSection.appendChild(brand);
            infoSection.appendChild(title);
            infoSection.appendChild(rating);
            
            this.card.appendChild(infoSection);
            return this;
        }

        truncateText(text, maxLength) {
            return text && text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
        }

        createDynamicRating() {
            const ratingContainer = document.createElement('div');
            ratingContainer.className = 'product-rating-display';
            
            const rating = (parseInt(this.productData.id) % 5) + 1;
            const reviewCount = (parseInt(this.productData.id) % 200) + 10;
            
            const starsHTML = '★'.repeat(rating) + '☆'.repeat(5 - rating);
            
            ratingContainer.innerHTML = `
                <span class="rating-stars-visual"><span class="filled-stars">${'★'.repeat(rating)}</span><span class="empty-stars">${'☆'.repeat(5 - rating)}</span></span>
                <span class="rating-count-text">(${reviewCount})</span>
            `;
            
            return ratingContainer;
        }

        buildPricingSection() {
            const pricingSection = document.createElement('div');
            pricingSection.className = 'product-pricing-section';
            
            const priceCalculator = new PriceCalculator(this.productData);
            const priceInfo = priceCalculator.calculate();
            
            if (priceInfo.hasDiscount) {
                pricingSection.innerHTML = `
                    <div class="price-row-with-discount">
                        <span class="original-price-crossed">${priceInfo.originalPrice} TL</span>
                        <span class="discount-percentage-badge">%${priceInfo.discountPercent}</span>
                    </div>
                    <div class="discounted-final-price">${priceInfo.currentPrice} TL</div>
                `;
            } else {
                pricingSection.innerHTML = `
                    <div class="regular-product-price">${priceInfo.currentPrice} TL</div>
                `;
            }
            
            const cartBtn = document.createElement('button');
            cartBtn.className = 'add-to-cart-button';
            cartBtn.textContent = 'Sepete Ekle';
            
            pricingSection.appendChild(cartBtn);
            this.card.appendChild(pricingSection);
            return this;
        }

        addInteractivity() {
            let clickThrottle = null;
            this.card.addEventListener('click', (e) => {
                if (clickThrottle) return;
                
                clickThrottle = setTimeout(() => {
                    clickThrottle = null;
                }, 300);
                
                if (!e.target.closest('.favorite-heart-button')) {
                    window.open(this.productData.url, '_blank');
                }
            });

            const favoriteBtn = this.card.querySelector('.favorite-heart-button');
            favoriteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.favoriteManager.toggle(this.productData.id, favoriteBtn);
            });

            return this;
        }

        getCard() {
            return this.card;
        }
    }

    function initializeProductCarouselApplication() {
        const productLoader = new AsyncProductLoader();
        productLoader.initialize();
    }
    class FavoriteManager {
        static instance = null;
        
        constructor() {
            if (FavoriteManager.instance) {
                return FavoriteManager.instance;
            }
            
            this.favorites = new Set();
            this.loadFromStorage();
            FavoriteManager.instance = this;
        }

        static getInstance() {
            if (!FavoriteManager.instance) {
                FavoriteManager.instance = new FavoriteManager();
            }
            return FavoriteManager.instance;
        }

        loadFromStorage() {
            const saved = JSON.parse(localStorage.getItem(PRODUCT_CAROUSEL_CONFIG.localStorageFavoritesKey) || "[]");
            this.favorites = new Set(saved);
        }

        isFavorite(productId) {
            return this.favorites.has(productId);
        }

        toggle(productId, buttonElement) {
            if (this.favorites.has(productId)) {
                this.favorites.delete(productId);
                this.updateButtonState(buttonElement, false);
            } else {
                this.favorites.add(productId);
                this.updateButtonState(buttonElement, true);
            }
            this.saveToStorage();
        }

        updateButtonState(button, isFavorite) {
            button.classList.toggle('favorited-state', isFavorite);
            const path = button.querySelector('svg path');
            if (path) {
                path.setAttribute('fill', isFavorite ? '#ff9800' : 'none');
                path.setAttribute('stroke', isFavorite ? '#ff9800' : '#666');
            }
        }

        saveToStorage() {
            localStorage.setItem(PRODUCT_CAROUSEL_CONFIG.localStorageFavoritesKey, JSON.stringify([...this.favorites]));
        }
    }
    class PriceCalculator {
        constructor(productData) {
            this.productData = productData;
        }

        calculate() {
            const currentPrice = parseFloat(this.productData.price) || 0;
            const originalPrice = parseFloat(this.productData.original_price) || currentPrice;
            
            const hasDiscount = originalPrice > currentPrice;
            const discountPercent = hasDiscount ? Math.round((1 - currentPrice / originalPrice) * 100) : 0;
            
            return {
                currentPrice: currentPrice.toFixed(2),
                originalPrice: originalPrice.toFixed(2),
                hasDiscount,
                discountPercent
            };
        }
    }
    class AsyncProductLoader {
        constructor() {
            this.container = null;
            this.track = null;
            this.renderer = new LazyProductRenderer();
            this.styleManager = new StyleManager();
            this.products = [];
        }

        async initialize() {
            try {
                this.styleManager.injectStyles();
                this.createCarouselStructure();
                
                const products = await this.loadProducts();
                this.products = products;
                
                this.renderer.initIntersectionObserver();
                this.setupProductRendering();
                this.setupNavigation();
            } catch (error) {
                console.error('Carousel initialization failed:', error);
            }
        }

        async loadProducts() {
            const cachedData = this.getCachedProducts();
            
            if (this.isCacheValid(cachedData)) {
                return cachedData.products;
            }
            
            try {
                const response = await fetch(PRODUCT_CAROUSEL_CONFIG.productDataSourceUrl);
                const data = await response.json();
                const products = Array.isArray(data) ? data : Object.values(data);
                
                this.cacheProducts(products);
                return products;
            } catch (error) {
                return cachedData ? cachedData.products : [];
            }
        }

        getCachedProducts() {
            const cached = localStorage.getItem(PRODUCT_CAROUSEL_CONFIG.localStorageProductCacheKey);
            return cached ? JSON.parse(cached) : null;
        }

        isCacheValid(cache) {
            return cache && cache.products && cache.products.length > 0;
        }

        cacheProducts(products) {
            const cacheData = {
                products,
                timestamp: Date.now()
            };
            localStorage.setItem(PRODUCT_CAROUSEL_CONFIG.localStorageProductCacheKey, JSON.stringify(cacheData));
        }

        createCarouselStructure() {
            const targetElement = this.findInsertionPoint();
            
            this.container = document.createElement('div');
            this.container.className = 'carousel-main-container';
            
            this.container.innerHTML = `
                <div class="carousel-header-section">
                    <h2 class="carousel-main-title">${PRODUCT_CAROUSEL_CONFIG.carouselHeaderTitle}</h2>
                </div>
                <div class="carousel-navigation-wrapper">
                    <button class="carousel-nav-button carousel-prev-btn">&#10094;</button>
                    <div class="carousel-viewport-container">
                        <div class="carousel-products-track"></div>
                    </div>
                    <button class="carousel-nav-button carousel-next-btn">&#10095;</button>
                </div>
            `;
            
            targetElement.appendChild(this.container);
            this.track = this.container.querySelector('.carousel-products-track');
        }

        findInsertionPoint() {
            const selectors = [
                '.recommendation-wrapper',
                '.product-recommendation',
                'eb-product-carousel',
                '.main-container',
                'body'
            ];
            
            for (const selector of selectors) {
                const element = document.querySelector(selector);
                if (element) return element;
            }
        }

        setupProductRendering() {
            let renderIndex = 0;
            const batchSize = 3;
            
            const renderBatch = () => {
                const endIndex = Math.min(renderIndex + batchSize, this.products.length);
                
                for (let i = renderIndex; i < endIndex; i++) {
                    this.renderer.queueProduct(this.products[i], this.track);
                }
                
                renderIndex = endIndex;
                
                if (renderIndex < this.products.length) {
                    requestAnimationFrame(renderBatch);
                }
            };
            
            requestAnimationFrame(renderBatch);
        }

        setupNavigation() {
            const prevBtn = this.container.querySelector('.carousel-prev-btn');
            const nextBtn = this.container.querySelector('.carousel-next-btn');
            
            const scrollDistance = 260;
            let isScrolling = false;
            
            prevBtn.addEventListener('click', () => {
                if (isScrolling) return;
                isScrolling = true;
                
                this.track.scrollBy({
                    left: -scrollDistance,
                    behavior: 'smooth'
                });
                
                setTimeout(() => { isScrolling = false; }, 500);
            });
            
            nextBtn.addEventListener('click', () => {
                if (isScrolling) return;
                isScrolling = true;
                
                this.track.scrollBy({
                    left: scrollDistance,
                    behavior: 'smooth'
                });
                
                setTimeout(() => { isScrolling = false; }, 500);
            });
        }
    }

    class StyleManager {
        injectStyles() {
            if (document.querySelector('#carousel-dynamic-styles')) return;
            
            const styleSheet = document.createElement('style');
            styleSheet.id = 'carousel-dynamic-styles';
            styleSheet.textContent = this.generateCSS();
            document.head.appendChild(styleSheet);
        }

        generateCSS() {
            return `
                .carousel-main-container {
                    margin: 30px auto;
                    padding: 0 0 20px;
                    font-family: Quicksand-Medium;
                    max-width: 1200px;
                    background: #fff;
                }
                
                .carousel-header-section {
                    background: linear-gradient(135deg, #fcf5e6, #fff8f0);
                    padding: 35px 0;
                    border-radius: 30px 30px 0 0;
                    margin-bottom: 30px;
                    box-shadow: 0 2px 15px rgba(224, 122, 0, .1);
                    border-bottom: 3px solid #e07a00;
                }
                
                .carousel-main-title {
                    font-size: 28px;
                    color: #d67300;
                    font-weight: 700;
                    padding-left: 45px;
                    margin: 0;
                    font-family: Quicksand-Medium;
                    text-shadow: 0 1px 3px rgba(214, 115, 0, .2);
                    letter-spacing: 0.5px;
                }
                
                .carousel-navigation-wrapper {
                    display: flex;
                    align-items: center;
                    margin-bottom: 20px;
                }
                
                .carousel-viewport-container {
                    flex: 1;
                    overflow: hidden;
                }
                
                .carousel-products-track {
                    display: flex;
                    gap: 10px;
                    overflow-x: auto;
                    scroll-behavior: smooth;
                    padding: 10px 5px;
                    scrollbar-width: none;
                    -ms-overflow-style: none;
                }
                
                .carousel-products-track::-webkit-scrollbar {
                    display: none;
                }
                
                .carousel-nav-button {
                    width: 50px;
                    height: 50px;
                    background: linear-gradient(135deg, #e07a00, #ff8c1a);
                    border: none;
                    border-radius: 12px;
                    font-size: 20px;
                    color: #fff;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    box-shadow: 0 4px 12px rgba(224, 122, 0, .3);
                    flex-shrink: 0;
                    transition: all .3s ease;
                }
                
                .carousel-nav-button:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 6px 20px rgba(224, 122, 0, .4);
                    background: linear-gradient(135deg, #d06f00, #e07a00);
                }
                
                .carousel-prev-btn {
                    margin-right: 30px;
                }
                
                .carousel-next-btn {
                    margin-left: 30px;
                }
                
                .product-placeholder {
                    animation: pulse 1.5s ease-in-out infinite;
                }
                
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.7; }
                }
                
                .loading-spinner {
                    width: 30px;
                    height: 30px;
                    border: 3px solid #f3f3f3;
                    border-top: 3px solid #e07a00;
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                }
                
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
                
                .product-card-container {
                    flex: 0 0 250px;
                    border: 1px solid #eee;
                    border-radius: 8px;
                    overflow: hidden;
                    background: #fff;
                    transition: all .3s ease;
                    cursor: pointer;
                    min-height: 550px;
                    display: flex;
                    flex-direction: column;
                    opacity: 0;
                    animation: fadeInUp 0.5s ease forwards;
                }
                
                @keyframes fadeInUp {
                    from {
                        opacity: 0;
                        transform: translateY(20px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
                
                .product-card-container:hover {
                    border-color: #ccc;
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                }
                
                .product-image-wrapper {
                    position: relative;
                    height: 180px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 10px;
                }
                
                .product-main-image {
                    max-width: 100%;
                    max-height: 100%;
                    object-fit: contain;
                    opacity: 0;
                    transition: opacity 0.3s ease;
                }
                
                .product-main-image.loaded {
                    opacity: 1;
                }
                
                .favorite-heart-button {
                    position: absolute;
                    top: 8px;
                    right: 8px;
                    background: transparent;
                    border: none;
                    cursor: pointer;
                    padding: 2px;
                    z-index: 5;
                    transition: all .3s ease;
                }
                
                .favorite-heart-button:hover svg path {
                    stroke: #e07a00 !important;
                }
                
                .product-information-section {
                    padding: 10px 15px;
                    display: flex;
                    flex-direction: column;
                    flex-grow: 1;
                }
                
                .product-brand-name {
                    font-size: 13px;
                    color: #555;
                    margin-bottom: 3px;
                    font-family: Quicksand-Medium;
                }
                
                .product-title-text {
                    font-size: 13px;
                    color: #222;
                    margin: 0 0 8px;
                    height: 38px;
                    overflow: hidden;
                    font-family: Quicksand-Medium;
                    line-height: 1.4;
                }
                
                .product-rating-display {
                    display: flex;
                    align-items: center;
                    margin-bottom: 8px;
                    font-size: 18px;
                    gap: 12px;
                }
                
                .rating-stars-visual {
                    letter-spacing: 1px;
                }
                
                .filled-stars {
                    color: #ffc107;
                }
                
                .empty-stars {
                    color: #ddd;
                }
                
                .rating-count-text {
                    font-size: 13px;
                    color: #666;
                    font-family: Quicksand-Medium;
                }
                
                .product-pricing-section {
                    margin: 10px 0;
                    display: flex;
                    flex-direction: column;
                    gap: 5px;
                    flex-grow: 1;
                    padding-left: 12px;
                }
                
                .price-row-with-discount {
                    display: flex;
                    align-items: center;
                    margin-bottom: 5px;
                }
                
                .original-price-crossed {
                    font-size: 13px;
                    color: #999;
                    text-decoration: line-through;
                    font-family: Quicksand-Medium;
                }
                
                .discount-percentage-badge {
                    color: #00a651;
                    background: #fff;
                    font-size: 16px;
                    font-weight: bold;
                    padding: 2px 4px;
                    border-radius: 4px;
                    margin-left: 8px;
                    font-family: Quicksand-Medium;
                }
                
                .regular-product-price {
                    font-size: 20px;
                    font-weight: bold;
                    color: #333;
                    font-family: Quicksand-Medium;
                }
                
                .discounted-final-price {
                    color: #00a651;
                    font-weight: bold;
                    font-size: 20px;
                    font-family: Quicksand-Medium;
                }
                
                .add-to-cart-button {
                    width: calc(100% - 20px);
                    margin: auto 10px 12px;
                    padding: 10px 0;
                    background: rgb(252, 245, 230);
                    color: #e07a00;
                    border: none;
                    border-radius: 25px;
                    font-size: 14px;
                    font-weight: bold;
                    cursor: pointer;
                    transition: all .3s ease;
                    margin-top: auto;
                    font-family: Quicksand-Medium;
                }
                
                .add-to-cart-button:hover {
                    background: linear-gradient(135deg, #c66900, #d67300);
                    color: white;
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(224, 122, 0, .3);
                }
                
                @media (max-width: 768px) {
                    .carousel-main-title {
                        font-size: 20px;
                        padding-left: 25px;
                    }
                    
                    .product-card-container {
                        flex: 0 0 180px;
                    }
                    
                    .product-image-wrapper {
                        height: 140px;
                    }
                    
                    .carousel-nav-button {
                        width: 42px;
                        height: 42px;
                        font-size: 18px;
                    }
                }
            `;
        }
    }

    initializeProductCarouselApplication();
})();