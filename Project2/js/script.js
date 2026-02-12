/**
 * ============================================================================
 * MINI STORE CHECKOUT SYSTEM - MAIN JAVASCRIPT
 * ============================================================================
 * 
 * ARCHITECTURAL PHILOSOPHY:
 * This application follows a "State-Driven UI" pattern, inspired by modern
 * frameworks like React and Vue, but implemented in Vanilla JavaScript.
 * 
 * THE CORE PRINCIPLE:
 * "The UI is a function of the state."
 * - All data lives in a central state object
 * - User actions MODIFY the state
 * - State changes TRIGGER a re-render of affected UI components
 * - The DOM is NEVER directly manipulated for data changes
 * 
 * WHY THIS APPROACH?
 * 1. Predictability: All state changes go through controlled functions
 * 2. Debuggability: You can log state at any point to see app status
 * 3. Testability: Business logic is separate from DOM manipulation
 * 4. Maintainability: Adding features means adding state and render logic
 * 
 * MATHEMATICAL ORDER OF OPERATIONS:
 * The checkout calculations follow a strict sequence:
 * 1. SUBTOTAL = Σ(price × quantity) for all items
 * 2. DISCOUNT = 10% of subtotal IF subtotal ≥ ₱1,000
 * 3. TAX = 12% of (subtotal - discount)
 * 4. SHIPPING = ₱80 flat rate, OR ₱0 if subtotal ≥ ₱500
 * 5. TOTAL = subtotal - discount + tax + shipping
 * 
 * This order matters! Tax is calculated AFTER discount is applied.
 * 
 * ============================================================================
 */

'use strict';

/**
 * ============================================================================
 * SECTION 1: PRODUCT CATALOG (DATA LAYER)
 * ============================================================================
 * 
 * The product catalog is our "database" of available items.
 * Each product has:
 * - id: Unique identifier for cart operations
 * - name: Display name
 * - category: For filtering/grouping (includes "School Supplies")
 * - price: In Philippine Pesos (₱)
 * - icon: Bootstrap Icon class for visual representation
 * 
 * WHY SEPARATE DATA FROM CODE?
 * In a real application, this would come from an API. By keeping it
 * as a separate data structure, we can easily:
 * - Swap to API calls later
 * - Add/remove products without touching business logic
 * - Filter/sort products dynamically
 */
const PRODUCTS = [
    {
        id: 'prod-001',
        name: 'Ballpen (Blue)',
        category: 'School Supplies',
        price: 15.00,
        icon: 'bi-pen'
    },
    {
        id: 'prod-002',
        name: 'Notebook (80 leaves)',
        category: 'School Supplies',
        price: 45.00,
        icon: 'bi-journal-text'
    },
    {
        id: 'prod-003',
        name: 'Ruler (30cm)',
        category: 'School Supplies',
        price: 25.00,
        icon: 'bi-rulers'
    },
    {
        id: 'prod-004',
        name: 'Scientific Calculator',
        category: 'School Supplies',
        price: 650.00,
        icon: 'bi-calculator'
    },
    {
        id: 'prod-005',
        name: 'Pencil Case',
        category: 'School Supplies',
        price: 85.00,
        icon: 'bi-box'
    },
    {
        id: 'prod-006',
        name: 'Stapler with Staples',
        category: 'Office Supplies',
        price: 120.00,
        icon: 'bi-paperclip'
    },
    {
        id: 'prod-007',
        name: 'Whiteboard Marker Set',
        category: 'Office Supplies',
        price: 95.00,
        icon: 'bi-brush'
    },
    {
        id: 'prod-008',
        name: 'USB Flash Drive (32GB)',
        category: 'Electronics',
        price: 350.00,
        icon: 'bi-usb-drive'
    }
];

/**
 * ============================================================================
 * SECTION 2: BUSINESS RULES (CONSTANTS)
 * ============================================================================
 * 
 * All business rules are defined as constants at the top of the file.
 * This makes them:
 * - Easy to find and modify
 * - Self-documenting (the variable names explain the rules)
 * - Impossible to accidentally change during runtime
 */
const BUSINESS_RULES = {
    // Discount: 10% off when subtotal reaches this threshold
    DISCOUNT_THRESHOLD: 1000,      // ₱1,000
    DISCOUNT_PERCENTAGE: 0.10,     // 10%
    
    // Shipping: Free when subtotal reaches this threshold
    FREE_SHIPPING_THRESHOLD: 500,  // ₱500
    SHIPPING_COST: 80,             // ₱80 flat rate
    
    // Tax: Applied after discount
    TAX_RATE: 0.12                 // 12%
};

/**
 * ============================================================================
 * SECTION 3: APPLICATION STATE
 * ============================================================================
 * 
 * THE SINGLE SOURCE OF TRUTH
 * 
 * This object holds ALL dynamic data in the application.
 * Every piece of information that can change is stored here.
 * 
 * STATE STRUCTURE:
 * - cart: Array of cart items [{productId, quantity}]
 * - orderType: 'pickup' or 'delivery'
 * - lastOrderId: Stores the generated order ID after checkout
 * 
 * WHY A SINGLE STATE OBJECT?
 * - Centralized data management
 * - Easy to save/restore (localStorage, server sync)
 * - Clear visibility into app status
 * - Enables time-travel debugging (save snapshots)
 */
const state = {
    // Cart items: each item references a product by ID and tracks quantity
    // Using productId instead of the full product object prevents data sync issues
    cart: [],
    
    // Order type affects validation and shipping
    orderType: 'pickup',
    
    // Generated after successful checkout
    lastOrderId: null
};

/**
 * ============================================================================
 * SECTION 4: DOM ELEMENT REFERENCES
 * ============================================================================
 * 
 * We cache DOM element references to avoid repeated querySelector calls.
 * This is a performance optimization and keeps the code cleaner.
 * 
 * WHY CACHE REFERENCES?
 * - querySelector is relatively slow
 * - We access these elements frequently during re-renders
 * - Prevents typo errors in selectors (caught once at startup)
 */
const DOM = {
    productsGrid: null,
    cartItems: null,
    cartBadge: null,
    summarySubtotal: null,
    summaryDiscount: null,
    summaryTax: null,
    summaryShipping: null,
    summaryTotal: null,
    discountRow: null,
    shippingRow: null,
    promoMessages: null,
    checkoutForm: null,
    placeOrderBtn: null,
    addressContainer: null,
    addressInput: null,
    orderTypeInputs: null,
    receiptModal: null,
    receiptContent: null,
    printReceiptBtn: null,
    closeReceiptBtn: null
};

/**
 * ============================================================================
 * SECTION 5: INITIALIZATION
 * ============================================================================
 * 
 * The init() function runs once when the page loads.
 * It sets up:
 * 1. DOM references
 * 2. Event listeners
 * 3. Initial state
 * 4. First render
 * 
 * WHY A DEDICATED INIT FUNCTION?
 * - Clear entry point for the application
 * - Ensures DOM is ready before we try to access it
 * - Easy to add initialization steps later
 */
function init() {
    // Cache all DOM references
    cacheDOM();
    
    // Set up all event listeners
    setupEventListeners();
    
    // Render the initial UI
    renderProducts();
    renderCart();
    renderSummary();
    
    console.log('✅ Mini Store Checkout initialized successfully!');
    console.log('📦 Products loaded:', PRODUCTS.length);
}

/**
 * Caches all DOM element references for performance.
 * Called once during initialization.
 */
function cacheDOM() {
    DOM.productsGrid = document.getElementById('products-grid');
    DOM.cartItems = document.getElementById('cart-items');
    DOM.cartBadge = document.getElementById('cart-badge');
    DOM.summarySubtotal = document.getElementById('summary-subtotal');
    DOM.summaryDiscount = document.getElementById('summary-discount');
    DOM.summaryTax = document.getElementById('summary-tax');
    DOM.summaryShipping = document.getElementById('summary-shipping');
    DOM.summaryTotal = document.getElementById('summary-total');
    DOM.discountRow = document.getElementById('discount-row');
    DOM.shippingRow = document.getElementById('shipping-row');
    DOM.promoMessages = document.getElementById('promo-messages');
    DOM.checkoutForm = document.getElementById('checkout-form');
    DOM.placeOrderBtn = document.getElementById('place-order-btn');
    DOM.addressContainer = document.getElementById('address-container');
    DOM.addressInput = document.getElementById('customer-address');
    DOM.orderTypeInputs = document.querySelectorAll('input[name="order-type"]');
    DOM.receiptModal = document.getElementById('receipt-modal');
    DOM.receiptContent = document.getElementById('receipt-content');
    DOM.printReceiptBtn = document.getElementById('print-receipt-btn');
    DOM.closeReceiptBtn = document.getElementById('close-receipt-btn');
}

/**
 * ============================================================================
 * SECTION 6: EVENT LISTENERS
 * ============================================================================
 * 
 * EVENT DELEGATION PATTERN:
 * Instead of attaching listeners to each button individually, we use
 * event delegation on parent containers. This:
 * - Uses less memory (fewer listeners)
 * - Works with dynamically added elements
 * - Is easier to manage
 * 
 * HOW IT WORKS:
 * 1. Attach listener to a stable parent element
 * 2. Check event.target to see what was actually clicked
 * 3. Use data-* attributes to identify actions and data
 */
function setupEventListeners() {
    /**
     * PRODUCT GRID: Add to Cart
     * Uses event delegation to handle clicks on dynamically created buttons.
     */
    DOM.productsGrid.addEventListener('click', (e) => {
        // Find the button (might click on the icon inside)
        const addBtn = e.target.closest('.btn-add-cart');
        if (addBtn) {
            const productId = addBtn.dataset.productId;
            addToCart(productId);
        }
    });
    
    /**
     * CART: Quantity Changes and Remove
     * Handles +, -, and remove button clicks via delegation.
     */
    DOM.cartItems.addEventListener('click', (e) => {
        const target = e.target.closest('button');
        if (!target) return;
        
        const productId = target.dataset.productId;
        
        if (target.classList.contains('btn-qty-increase')) {
            updateCartQuantity(productId, 1);
        } else if (target.classList.contains('btn-qty-decrease')) {
            updateCartQuantity(productId, -1);
        } else if (target.classList.contains('btn-remove')) {
            removeFromCart(productId);
        }
    });
    
    /**
     * ORDER TYPE: Toggle Address Field
     * Shows/hides address field based on delivery selection.
     */
    DOM.orderTypeInputs.forEach(input => {
        input.addEventListener('change', (e) => {
            state.orderType = e.target.value;
            toggleAddressField();
        });
    });
    
    /**
     * CHECKOUT FORM: Submission
     * Validates form and processes order.
     */
    DOM.checkoutForm.addEventListener('submit', handleCheckout);
    
    /**
     * PRINT RECEIPT: Triggers browser print dialog
     */
    DOM.printReceiptBtn.addEventListener('click', () => {
        window.print();
    });
    
    /**
     * CLOSE RECEIPT: Reset the application for a new order
     */
    DOM.closeReceiptBtn.addEventListener('click', resetApplication);
}

/**
 * ============================================================================
 * SECTION 7: CART OPERATIONS (STATE MODIFIERS)
 * ============================================================================
 * 
 * These functions are the ONLY way to modify the cart state.
 * They follow a consistent pattern:
 * 1. Validate input
 * 2. Modify state
 * 3. Trigger re-render
 * 
 * This "single responsibility" approach makes debugging easy:
 * if the cart is wrong, the bug is in one of these functions.
 */

/**
 * Adds a product to the cart or increments its quantity if already present.
 * 
 * DEDUPLICATION LOGIC:
 * We search for an existing cart item with the same productId.
 * - If found: increment quantity (no duplicates!)
 * - If not found: add new entry with quantity 1
 * 
 * @param {string} productId - The unique product identifier
 */
function addToCart(productId) {
    // Find existing item in cart
    const existingItem = state.cart.find(item => item.productId === productId);
    
    if (existingItem) {
        // DEDUPLICATION: Item exists, just increment quantity
        existingItem.quantity += 1;
        console.log(`📦 Updated quantity for ${productId}: ${existingItem.quantity}`);
    } else {
        // New item: add to cart with quantity 1
        state.cart.push({
            productId: productId,
            quantity: 1
        });
        console.log(`🛒 Added new item to cart: ${productId}`);
    }
    
    // Re-render affected UI components
    renderCart();
    renderSummary();
    updatePlaceOrderButton();
    
    // Animate the cart badge
    animateCartBadge();
}

/**
 * Updates the quantity of a cart item by a delta value.
 * Removes the item if quantity would drop to 0 or below.
 * 
 * @param {string} productId - The product to update
 * @param {number} delta - Amount to add (positive) or subtract (negative)
 */
function updateCartQuantity(productId, delta) {
    const item = state.cart.find(item => item.productId === productId);
    
    if (!item) {
        console.warn(`⚠️ Product ${productId} not found in cart`);
        return;
    }
    
    const newQuantity = item.quantity + delta;
    
    if (newQuantity <= 0) {
        // Remove item if quantity drops to 0
        removeFromCart(productId);
    } else {
        item.quantity = newQuantity;
        renderCart();
        renderSummary();
    }
}

/**
 * Removes an item completely from the cart.
 * 
 * Uses Array.filter to create a new cart array without the item.
 * This is "immutable-style" update - we don't modify in place.
 * 
 * @param {string} productId - The product to remove
 */
function removeFromCart(productId) {
    // Filter creates a new array excluding the specified product
    state.cart = state.cart.filter(item => item.productId !== productId);
    
    console.log(`🗑️ Removed ${productId} from cart`);
    
    renderCart();
    renderSummary();
    updatePlaceOrderButton();
}

/**
 * ============================================================================
 * SECTION 8: CALCULATION ENGINE
 * ============================================================================
 * 
 * THE HEART OF THE APPLICATION
 * 
 * These functions perform all financial calculations.
 * They are PURE FUNCTIONS - given the same input (state), 
 * they always return the same output.
 * 
 * MATHEMATICAL ORDER OF OPERATIONS (CRITICAL):
 * 1. Calculate SUBTOTAL first (sum of all line items)
 * 2. Determine DISCOUNT based on subtotal threshold
 * 3. Calculate TAX on (subtotal - discount)
 * 4. Determine SHIPPING based on subtotal threshold
 * 5. Sum to get TOTAL
 * 
 * WHY THIS ORDER?
 * - Discount reduces the taxable amount (benefits customer)
 * - Shipping is based on original subtotal (before discount)
 * - This follows common e-commerce practices
 */

/**
 * Calculates the complete order summary from current cart state.
 * Returns an object with all financial values.
 * 
 * @returns {Object} Order summary with subtotal, discount, tax, shipping, total
 */
function calculateOrderSummary() {
    // STEP 1: Calculate subtotal (sum of price × quantity for all items)
    const subtotal = calculateSubtotal();
    
    // STEP 2: Calculate discount (10% if subtotal ≥ ₱1,000)
    const discount = calculateDiscount(subtotal);
    
    // STEP 3: Calculate tax (12% of subtotal AFTER discount)
    // IMPORTANT: Tax is on the discounted amount, not the original subtotal
    const taxableAmount = subtotal - discount;
    const tax = calculateTax(taxableAmount);
    
    // STEP 4: Determine shipping cost (₱80, or free if subtotal ≥ ₱500)
    // NOTE: Shipping threshold uses original subtotal, not discounted amount
    const shipping = calculateShipping(subtotal);
    
    // STEP 5: Calculate final total
    const total = subtotal - discount + tax + shipping;
    
    return {
        subtotal: subtotal,
        discount: discount,
        tax: tax,
        shipping: shipping,
        total: total,
        // Include boolean flags for UI rendering
        hasDiscount: discount > 0,
        hasFreeShipping: shipping === 0,
        // Progress towards thresholds (for promo messages)
        toFreeShipping: Math.max(0, BUSINESS_RULES.FREE_SHIPPING_THRESHOLD - subtotal),
        toDiscount: Math.max(0, BUSINESS_RULES.DISCOUNT_THRESHOLD - subtotal)
    };
}

/**
 * Calculates the subtotal (sum of all line items).
 * 
 * Uses Array.reduce for a functional, declarative approach.
 * This is more elegant and less error-prone than a for loop.
 * 
 * @returns {number} The subtotal in pesos
 */
function calculateSubtotal() {
    return state.cart.reduce((sum, cartItem) => {
        // Find the product to get its price
        const product = getProductById(cartItem.productId);
        if (!product) return sum;
        
        // Add (price × quantity) to running total
        return sum + (product.price * cartItem.quantity);
    }, 0); // Start with 0
}

/**
 * Calculates the discount amount based on subtotal.
 * 
 * BUSINESS RULE: 10% discount if subtotal ≥ ₱1,000
 * 
 * @param {number} subtotal - The order subtotal
 * @returns {number} Discount amount (0 if not eligible)
 */
function calculateDiscount(subtotal) {
    if (subtotal >= BUSINESS_RULES.DISCOUNT_THRESHOLD) {
        return subtotal * BUSINESS_RULES.DISCOUNT_PERCENTAGE;
    }
    return 0;
}

/**
 * Calculates the tax amount.
 * 
 * BUSINESS RULE: 12% tax on the taxable amount
 * The taxable amount is (subtotal - discount)
 * 
 * @param {number} taxableAmount - Amount to apply tax to
 * @returns {number} Tax amount
 */
function calculateTax(taxableAmount) {
    return taxableAmount * BUSINESS_RULES.TAX_RATE;
}

/**
 * Determines shipping cost based on subtotal.
 * 
 * BUSINESS RULE: 
 * - ₱80 flat rate shipping
 * - FREE shipping if subtotal ≥ ₱500
 * 
 * @param {number} subtotal - The order subtotal (before discount)
 * @returns {number} Shipping cost
 */
function calculateShipping(subtotal) {
    if (subtotal >= BUSINESS_RULES.FREE_SHIPPING_THRESHOLD) {
        return 0;
    }
    return BUSINESS_RULES.SHIPPING_COST;
}

/**
 * ============================================================================
 * SECTION 9: RENDERING FUNCTIONS
 * ============================================================================
 * 
 * THE UI LAYER
 * 
 * These functions take data and update the DOM.
 * They are called after state changes to reflect new data.
 * 
 * PATTERN: "Render from scratch"
 * Instead of trying to update individual elements, we often
 * clear the container and rebuild from state. This is:
 * - Simpler to reason about
 * - Less prone to sync bugs
 * - Fast enough for small UIs (with modern browsers)
 */

/**
 * Renders the product grid from the PRODUCTS catalog.
 * Called once during initialization.
 */
function renderProducts() {
    // Build HTML for each product card
    const productsHTML = PRODUCTS.map(product => `
        <div class="col-6 col-md-4">
            <div class="card product-card h-100">
                <div class="card-body text-center">
                    <i class="bi ${product.icon} product-icon mb-2"></i>
                    <h6 class="card-title">${escapeHTML(product.name)}</h6>
                    <span class="product-category">${escapeHTML(product.category)}</span>
                    <p class="product-price">${formatCurrency(product.price)}</p>
                    <button class="btn btn-primary btn-sm btn-add-cart w-100" 
                            data-product-id="${product.id}">
                        <i class="bi bi-cart-plus"></i> Add to Cart
                    </button>
                </div>
            </div>
        </div>
    `).join('');
    
    DOM.productsGrid.innerHTML = productsHTML;
}

/**
 * Renders the shopping cart from state.cart.
 * Shows empty message if cart is empty.
 */
function renderCart() {
    // Handle empty cart
    if (state.cart.length === 0) {
        DOM.cartItems.innerHTML = `
            <p class="text-muted text-center py-4">
                <i class="bi bi-cart-x fs-1 d-block mb-2"></i>
                Your cart is empty
            </p>
        `;
        DOM.cartBadge.textContent = '0 items';
        return;
    }
    
    // Calculate total items for badge
    const totalItems = state.cart.reduce((sum, item) => sum + item.quantity, 0);
    DOM.cartBadge.textContent = `${totalItems} item${totalItems !== 1 ? 's' : ''}`;
    
    // Build cart items HTML
    const cartHTML = state.cart.map(cartItem => {
        const product = getProductById(cartItem.productId);
        if (!product) return '';
        
        const lineTotal = product.price * cartItem.quantity;
        
        return `
            <div class="cart-item">
                <div class="cart-item-info">
                    <div class="cart-item-name">${escapeHTML(product.name)}</div>
                    <div class="cart-item-price">${formatCurrency(product.price)} each</div>
                </div>
                <div class="qty-controls">
                    <button class="btn btn-outline-secondary btn-qty-decrease" 
                            data-product-id="${product.id}"
                            title="Decrease quantity">
                        <i class="bi bi-dash"></i>
                    </button>
                    <span class="qty-value">${cartItem.quantity}</span>
                    <button class="btn btn-outline-secondary btn-qty-increase" 
                            data-product-id="${product.id}"
                            title="Increase quantity">
                        <i class="bi bi-plus"></i>
                    </button>
                </div>
                <div class="cart-item-total">${formatCurrency(lineTotal)}</div>
                <button class="btn btn-outline-danger btn-remove" 
                        data-product-id="${product.id}"
                        title="Remove item">
                    <i class="bi bi-trash"></i>
                </button>
            </div>
        `;
    }).join('');
    
    DOM.cartItems.innerHTML = cartHTML;
}

/**
 * Renders the order summary with all calculated values.
 * Updates visibility of discount row based on eligibility.
 */
function renderSummary() {
    const summary = calculateOrderSummary();
    
    // Update summary values
    DOM.summarySubtotal.textContent = formatCurrency(summary.subtotal);
    DOM.summaryDiscount.textContent = `-${formatCurrency(summary.discount)}`;
    DOM.summaryTax.textContent = formatCurrency(summary.tax);
    DOM.summaryShipping.textContent = summary.hasFreeShipping 
        ? 'FREE!' 
        : formatCurrency(summary.shipping);
    DOM.summaryTotal.textContent = formatCurrency(summary.total);
    
    // Show/hide discount row
    DOM.discountRow.style.display = summary.hasDiscount ? '' : 'none';
    
    // Style shipping row based on free shipping
    if (summary.hasFreeShipping) {
        DOM.shippingRow.classList.add('text-success');
    } else {
        DOM.shippingRow.classList.remove('text-success');
    }
    
    // Render promo messages
    renderPromoMessages(summary);
}

/**
 * Renders promotional messages based on order status.
 * Shows:
 * - How much more to spend for free shipping
 * - How much more to spend for discount
 * - Confirmation when benefits are applied
 */
function renderPromoMessages(summary) {
    const messages = [];
    
    // Free shipping message
    if (summary.hasFreeShipping) {
        messages.push({
            type: 'success',
            icon: 'bi-truck',
            text: 'Your order qualifies for FREE shipping!'
        });
    } else if (summary.subtotal > 0) {
        messages.push({
            type: 'info',
            icon: 'bi-info-circle',
            text: `Add ${formatCurrency(summary.toFreeShipping)} more for FREE shipping!`
        });
    }
    
    // Discount message
    if (summary.hasDiscount) {
        messages.push({
            type: 'success',
            icon: 'bi-tag',
            text: `10% discount applied! You saved ${formatCurrency(summary.discount)}`
        });
    } else if (summary.subtotal > 0 && summary.toDiscount > 0) {
        messages.push({
            type: 'info',
            icon: 'bi-percent',
            text: `Add ${formatCurrency(summary.toDiscount)} more for a 10% discount!`
        });
    }
    
    // Build HTML
    const messagesHTML = messages.map(msg => `
        <div class="promo-message promo-${msg.type}">
            <i class="bi ${msg.icon}"></i> ${msg.text}
        </div>
    `).join('');
    
    DOM.promoMessages.innerHTML = messagesHTML;
}

/**
 * ============================================================================
 * SECTION 10: FORM HANDLING
 * ============================================================================
 * 
 * The checkout form uses Bootstrap's validation system combined
 * with custom JavaScript validation for dynamic fields.
 */

/**
 * Toggles the address field visibility based on order type.
 * Also manages the 'required' attribute for validation.
 * 
 * DYNAMIC VALIDATION LOGIC:
 * - Delivery: Address is REQUIRED and VISIBLE
 * - Pickup: Address is OPTIONAL and HIDDEN
 */
function toggleAddressField() {
    const isDelivery = state.orderType === 'delivery';
    
    // Show/hide the address container
    DOM.addressContainer.style.display = isDelivery ? 'block' : 'none';
    
    // Toggle required attribute
    // This ensures Bootstrap validation only applies when needed
    if (isDelivery) {
        DOM.addressInput.setAttribute('required', '');
    } else {
        DOM.addressInput.removeAttribute('required');
        // Clear any validation state when hidden
        DOM.addressInput.classList.remove('is-invalid', 'is-valid');
        DOM.addressInput.value = '';
    }
}

/**
 * Updates the Place Order button state.
 * Disabled when cart is empty, enabled otherwise.
 */
function updatePlaceOrderButton() {
    DOM.placeOrderBtn.disabled = state.cart.length === 0;
}

/**
 * Handles form submission.
 * Validates form, processes order, and shows receipt.
 * 
 * @param {Event} e - Form submit event
 */
function handleCheckout(e) {
    e.preventDefault();
    e.stopPropagation();
    
    // Trigger Bootstrap validation
    DOM.checkoutForm.classList.add('was-validated');
    
    // Check if form is valid
    if (!DOM.checkoutForm.checkValidity()) {
        console.log('⚠️ Form validation failed');
        return;
    }
    
    // Form is valid - process the order
    console.log('✅ Form validated successfully!');
    processOrder();
}

/**
 * Processes a valid order.
 * Generates order ID and shows receipt modal.
 */
function processOrder() {
    // Generate unique order ID
    state.lastOrderId = generateOrderId();
    
    // Collect form data
    const customerData = {
        name: document.getElementById('customer-name').value,
        email: document.getElementById('customer-email').value,
        phone: document.getElementById('customer-phone').value,
        orderType: state.orderType,
        address: state.orderType === 'delivery' 
            ? DOM.addressInput.value 
            : 'N/A (Pickup)',
        paymentMethod: getPaymentMethodLabel(document.getElementById('payment-method').value)
    };
    
    // Get order summary
    const summary = calculateOrderSummary();
    
    // Generate receipt HTML
    const receiptHTML = generateReceiptHTML(customerData, summary);
    DOM.receiptContent.innerHTML = receiptHTML;
    
    // Show the modal
    const modal = new bootstrap.Modal(DOM.receiptModal);
    modal.show();
    
    console.log('🎉 Order processed successfully!');
    console.log('Order ID:', state.lastOrderId);
}

/**
 * ============================================================================
 * SECTION 11: RECEIPT GENERATION
 * ============================================================================
 */

/**
 * Generates a unique order ID.
 * Format: ORD-2026-XXXX where XXXX is a random 4-digit number.
 * 
 * @returns {string} Unique order ID
 */
function generateOrderId() {
    const year = new Date().getFullYear();
    const random = Math.floor(1000 + Math.random() * 9000); // 1000-9999
    return `ORD-${year}-${random}`;
}

/**
 * Generates the receipt HTML for the modal.
 * Creates a professional, print-ready receipt layout.
 * 
 * @param {Object} customer - Customer information
 * @param {Object} summary - Order summary calculations
 * @returns {string} Receipt HTML
 */
function generateReceiptHTML(customer, summary) {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-PH', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
    const timeStr = now.toLocaleTimeString('en-PH', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    
    // Generate items list
    const itemsHTML = state.cart.map(cartItem => {
        const product = getProductById(cartItem.productId);
        if (!product) return '';
        
        const lineTotal = product.price * cartItem.quantity;
        
        return `
            <div class="receipt-item">
                <span>${escapeHTML(product.name)} × ${cartItem.quantity}</span>
                <span>${formatCurrency(lineTotal)}</span>
            </div>
        `;
    }).join('');
    
    return `
        <div class="receipt-header">
            <h4><i class="bi bi-shop"></i> Mini Store</h4>
            <p class="mb-1">School Supplies & Office Essentials</p>
            <div class="order-id">${state.lastOrderId}</div>
            <p class="mt-2 mb-0 text-muted">${dateStr} at ${timeStr}</p>
        </div>
        
        <div class="receipt-section">
            <h6>Customer Information</h6>
            <p class="mb-1"><strong>Name:</strong> ${escapeHTML(customer.name)}</p>
            <p class="mb-1"><strong>Email:</strong> ${escapeHTML(customer.email)}</p>
            <p class="mb-1"><strong>Phone:</strong> ${escapeHTML(customer.phone)}</p>
            <p class="mb-1"><strong>Order Type:</strong> ${customer.orderType === 'delivery' ? 'Delivery' : 'Pickup'}</p>
            ${customer.orderType === 'delivery' 
                ? `<p class="mb-0"><strong>Address:</strong> ${escapeHTML(customer.address)}</p>` 
                : ''}
            <p class="mb-0"><strong>Payment:</strong> ${escapeHTML(customer.paymentMethod)}</p>
        </div>
        
        <div class="receipt-section">
            <h6>Order Items</h6>
            <div class="receipt-items">
                ${itemsHTML}
            </div>
        </div>
        
        <div class="receipt-totals">
            <div class="receipt-total-row">
                <span>Subtotal:</span>
                <span>${formatCurrency(summary.subtotal)}</span>
            </div>
            ${summary.hasDiscount ? `
                <div class="receipt-total-row text-success">
                    <span>Discount (10%):</span>
                    <span>-${formatCurrency(summary.discount)}</span>
                </div>
            ` : ''}
            <div class="receipt-total-row">
                <span>Tax (12%):</span>
                <span>${formatCurrency(summary.tax)}</span>
            </div>
            <div class="receipt-total-row">
                <span>Shipping:</span>
                <span>${summary.hasFreeShipping ? 'FREE' : formatCurrency(summary.shipping)}</span>
            </div>
            <div class="receipt-total-row grand-total">
                <span>TOTAL:</span>
                <span>${formatCurrency(summary.total)}</span>
            </div>
        </div>
        
        <div class="receipt-footer">
            <p class="mb-1">Thank you for your order!</p>
            <p class="mb-0">Questions? Contact us at support@ministore.ph</p>
        </div>
    `;
}

/**
 * ============================================================================
 * SECTION 12: UTILITY FUNCTIONS
 * ============================================================================
 * 
 * Helper functions used throughout the application.
 * These are kept separate for reusability and testing.
 */

/**
 * Finds a product by its ID.
 * 
 * @param {string} productId - The product ID to find
 * @returns {Object|undefined} The product object or undefined
 */
function getProductById(productId) {
    return PRODUCTS.find(product => product.id === productId);
}

/**
 * Formats a number as Philippine Peso currency.
 * 
 * Uses Intl.NumberFormat for proper localization.
 * This handles thousands separators and decimal places correctly.
 * 
 * @param {number} amount - The amount to format
 * @returns {string} Formatted currency string (e.g., "₱1,234.56")
 */
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount);
}

/**
 * Escapes HTML special characters to prevent XSS attacks.
 * 
 * SECURITY: Always escape user-generated content before inserting into DOM.
 * This prevents malicious scripts from being executed.
 * 
 * @param {string} str - String to escape
 * @returns {string} Escaped string safe for HTML insertion
 */
function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

/**
 * Gets a human-readable label for payment method codes.
 * 
 * @param {string} code - Payment method code
 * @returns {string} Human-readable label
 */
function getPaymentMethodLabel(code) {
    const labels = {
        'cod': 'Cash on Delivery/Pickup',
        'gcash': 'GCash',
        'bank': 'Bank Transfer'
    };
    return labels[code] || code;
}

/**
 * Animates the cart badge when items are added.
 * Uses CSS keyframe animation for a "pulse" effect.
 */
function animateCartBadge() {
    DOM.cartBadge.classList.remove('badge-pulse');
    // Force reflow to restart animation
    void DOM.cartBadge.offsetWidth;
    DOM.cartBadge.classList.add('badge-pulse');
}

/**
 * Resets the application to its initial state.
 * Called after closing the receipt modal to start fresh.
 */
function resetApplication() {
    // Clear cart
    state.cart = [];
    state.orderType = 'pickup';
    state.lastOrderId = null;
    
    // Reset form
    DOM.checkoutForm.reset();
    DOM.checkoutForm.classList.remove('was-validated');
    
    // Reset address field
    toggleAddressField();
    
    // Re-render UI
    renderCart();
    renderSummary();
    updatePlaceOrderButton();
    
    console.log('🔄 Application reset to initial state');
}

/**
 * ============================================================================
 * SECTION 13: APPLICATION BOOTSTRAP
 * ============================================================================
 * 
 * Start the application when the DOM is fully loaded.
 * 
 * WHY DOMContentLoaded?
 * We need to ensure all HTML elements exist before we try to:
 * - Cache DOM references
 * - Attach event listeners
 * - Render initial content
 * 
 * Without this, we'd get null references and the app would crash.
 */
document.addEventListener('DOMContentLoaded', init);

/**
 * ============================================================================
 * END OF SCRIPT
 * ============================================================================
 * 
 * SUMMARY OF ARCHITECTURE:
 * 
 * ┌─────────────────────────────────────────────────────────────┐
 * │                    APPLICATION FLOW                         │
 * ├─────────────────────────────────────────────────────────────┤
 * │                                                             │
 * │  [User Action] ──► [State Modifier] ──► [State Update]      │
 * │                                              │               │
 * │                                              ▼               │
 * │                                    [Render Functions]        │
 * │                                              │               │
 * │                                              ▼               │
 * │                                      [DOM Updates]           │
 * │                                              │               │
 * │                                              ▼               │
 * │                                   [User Sees Changes]        │
 * │                                                             │
 * └─────────────────────────────────────────────────────────────┘
 * 
 * KEY PRINCIPLES APPLIED:
 * 1. Single Source of Truth (state object)
 * 2. Unidirectional Data Flow (actions → state → UI)
 * 3. Separation of Concerns (data, logic, rendering)
 * 4. Pure Functions (calculations return consistent results)
 * 5. Event Delegation (efficient event handling)
 * 6. XSS Prevention (HTML escaping)
 * 7. Progressive Enhancement (works without JS for static content)
 * 
 * This architecture scales well and serves as a foundation
 * for understanding modern frameworks like React and Vue.
 */
