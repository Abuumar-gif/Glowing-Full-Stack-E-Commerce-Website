'use strict';

/**
 * Store logic: products, cart, wishlist, compare, search, login, checkout, orders, newsletter.
 * Wrapped in a function so it never clashes with names used in script.js.
 */
(function () {

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const EMPTY_CART = { items: [], itemCount: 0, subtotal: 0, shipping: 0, total: 0, freeShippingMin: 250 };

  const state = {
    user: null,
    cart: EMPTY_CART,
    wishIds: new Set(),
    products: new Map(),   // id -> product (for compare / search)
    compare: [],           // up to 3 product ids
    pendingView: null,     // opened after login
    pendingAdd: null,      // { id, quantity } added to cart right after login
  };

  const money = (n) => '₹' + (Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(2));

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const imgSrc = (p) => esc(encodeURI(p.image || ''));

  const remember = (products) => products.forEach((p) => state.products.set(p._id, p));



  /*-----------------------------------*\
    #TOAST
  \*-----------------------------------*/

  let toastTimer;
  function toast(message) {
    let el = $('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }



  /*-----------------------------------*\
    #HEADER COUNTERS
  \*-----------------------------------*/

  const cartBtn = $('.cart-btn');
  const wishlistBtn = $('.wishlist-btn');
  const userBtn = $('.user-btn');

  function bump(btn) {
    if (!btn) return;
    btn.classList.remove('bump');
    void btn.offsetWidth;
    btn.classList.add('bump');
  }

  function setCart(cart, animate = false) {
    state.cart = cart || EMPTY_CART;
    if (!cartBtn) return;
    $('.btn-badge', cartBtn).textContent = state.cart.itemCount;
    const text = $('.btn-text', cartBtn);
    text.textContent = '₹' + Number(state.cart.subtotal).toFixed(2);
    text.value = state.cart.subtotal;
    if (animate) bump(cartBtn);
  }

  function refreshWishUI() {
    if (wishlistBtn) $('.btn-badge', wishlistBtn).textContent = state.wishIds.size;
    $$('[data-action="wish"]').forEach((btn) => btn.classList.toggle('active', state.wishIds.has(btn.dataset.id)));
  }



  /*-----------------------------------*\
    #PRODUCT CARDS (from MongoDB via API)
  \*-----------------------------------*/

  function productCard(p) {
    const discount = p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
    const stars = Math.max(0, Math.min(5, Math.round(p.ratingAvg)));
    const starIcons = Array.from({ length: 5 }, (_, i) =>
      `<ion-icon name="${i < stars ? 'star' : 'star-outline'}" aria-hidden="true"></ion-icon>`).join('');

    return `
      <li class="scrollbar-item">
        <div class="shop-card">
          <div class="card-banner img-holder" style="--width: 540; --height: 720;">
            <img src="${imgSrc(p)}" width="540" height="720" loading="lazy" alt="${esc(p.name)}" class="img-cover" data-fallback data-action="detail" data-id="${p._id}">
            ${discount ? `<span class="badge" aria-label="${discount}% off">-${discount}%</span>` : ''}
            <div class="card-actions">
              <button class="action-btn" aria-label="add to cart" data-action="cart" data-id="${p._id}">
                <ion-icon name="bag-handle-outline" aria-hidden="true"></ion-icon>
              </button>
              <button class="action-btn" aria-label="add to wishlist" data-action="wish" data-id="${p._id}">
                <ion-icon name="star-outline" aria-hidden="true"></ion-icon>
              </button>
              <button class="action-btn" aria-label="compare" data-action="compare" data-id="${p._id}">
                <ion-icon name="repeat-outline" aria-hidden="true"></ion-icon>
              </button>
            </div>
          </div>
          <div class="card-content">
            <div class="price">
              ${discount ? `<del class="del">${money(p.oldPrice)}</del>` : ''}
              <span class="span">${money(p.price)}</span>
            </div>
            <h3><a href="#" class="card-title" data-action="detail" data-id="${p._id}">${esc(p.name)}</a></h3>
            <div class="card-rating">
              <div class="rating-wrapper" aria-label="${stars} star rating">${starIcons}</div>
              <p class="rating-text">${p.reviewCount} reviews</p>
            </div>
          </div>
        </div>
      </li>`;
  }

  async function loadProducts() {
    for (const list of $$('[data-product-list]')) {
      try {
        const { products } = await api(`/products?section=${encodeURIComponent(list.dataset.productList)}`);
        remember(products);
        list.innerHTML = products.length
          ? products.map(productCard).join('')
          : '<li class="scrollbar-item">No products yet. Run: npm run seed</li>';
      } catch (e) {
        list.innerHTML = `<li class="scrollbar-item">${esc(e.message)}</li>`;
      }
    }
    refreshWishUI();

    // special-offer button
    const offerBtn = $('[data-offer-btn]');
    if (offerBtn) {
      try {
        const { products } = await api('/products?section=offer');
        if (products[0]) {
          remember(products);
          offerBtn.dataset.action = 'cart';
          offerBtn.dataset.id = products[0]._id;
          offerBtn.textContent = `Get Only ${money(products[0].price)}`;
        }
      } catch { /* offer button stays inactive */ }
    }
  }



  /*-----------------------------------*\
    #DRAWER (cart / wishlist / checkout / orders / account / compare / search)
  \*-----------------------------------*/

  const drawer = $('[data-drawer]');
  const drawerTitle = $('[data-drawer-title]');
  const drawerBody = $('[data-drawer-body]');
  let currentView = null;

  const LOGIN_VIEWS = ['cart', 'wishlist', 'checkout', 'orders', 'account'];

  function closeDrawer() {
    currentView = null;
    drawer.classList.remove('active');
    document.body.style.overflow = '';
  }

  const emptyState = (title, text) => `
    <div class="drawer-empty">
      <p class="drawer-empty-title">${esc(title)}</p>
      <p>${esc(text)}</p>
      <a href="#shop" class="btn btn-primary" data-drawer-close>Continue shopping</a>
    </div>`;

  const lineImg = (p) => `<img src="${imgSrc(p)}" alt="${esc(p.name)}" width="72" height="96" class="line-img" data-fallback data-action="detail" data-id="${p._id}">`;

  const STATUS = { placed: 'Order placed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };

  const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  function summaryHtml(c) {
    const need = Math.max(0, c.freeShippingMin - c.subtotal);
    return `
      <div class="summary">
        <p class="summary-row"><span>Subtotal</span><span>${money(c.subtotal)}</span></p>
        <p class="summary-row"><span>Shipping</span><span>${c.shipping ? money(c.shipping) : 'Free'}</span></p>
        ${need > 0 && c.subtotal > 0 ? `<p class="summary-hint">Add ${money(need)} more for free shipping</p>` : ''}
        <p class="summary-row summary-total"><span>Total</span><span>${money(c.total)}</span></p>
      </div>`;
  }

  function orderHtml(o) {
    return `
      <li class="order">
        <div class="order-head">
          <div>
            <p class="order-no">#${esc(o.orderNumber)}</p>
            <p class="order-date">${fmtDate(o.createdAt)}</p>
          </div>
          <span class="order-status status-${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span>
        </div>
        <ul class="order-items">
          ${o.items.map((i) => `<li>${esc(i.name)} × ${i.quantity}<span>${money(i.price * i.quantity)}</span></li>`).join('')}
        </ul>
        <p class="summary-row summary-total"><span>Total (${o.paymentMethod === 'cod' ? 'Cash on Delivery' : esc(o.paymentMethod)})</span><span>${money(o.total)}</span></p>
        <p class="order-address">${esc(o.address.fullName)}, ${esc(o.address.line1)}, ${esc(o.address.city)}, ${esc(o.address.state)} - ${esc(o.address.pincode)}</p>
        ${o.status === 'placed' ? `<button class="btn btn-secondary" data-d="cancel-order" data-id="${o._id}">Cancel order</button>` : ''}
      </li>`;
  }

  const ADDRESS_KEY = 'glowing_address';
  const ADDRESS_FIELDS = ['fullName', 'phone', 'line1', 'city', 'pincode', 'state'];

  function savedAddress() {
    try { return JSON.parse(localStorage.getItem(ADDRESS_KEY)) || {}; } catch { return {}; }
  }

  function saveAddress(address) {
    try { localStorage.setItem(ADDRESS_KEY, JSON.stringify(address)); } catch { /* storage blocked */ }
  }

  // the "place order" form shown under the items in the order panel
  function orderFormHtml(cart) {
    const a = savedAddress();
    const v = (k, fallback = '') => esc(a[k] || fallback);
    return `
      <form class="checkout-form" data-checkout-form>
        <h3 class="drawer-sub">Delivery details</h3>
        <input class="auth-field" name="fullName" placeholder="Full name" autocomplete="name" required maxlength="80" value="${v('fullName', state.user ? state.user.name : '')}">
        <input class="auth-field" name="phone" placeholder="Mobile number (10 digits)" autocomplete="tel" inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="10" required value="${v('phone')}">
        <input class="auth-field" name="line1" placeholder="House no., street, area" autocomplete="address-line1" required maxlength="200" value="${v('line1')}">
        <div class="row-2">
          <input class="auth-field" name="city" placeholder="City" autocomplete="address-level2" required maxlength="60" value="${v('city')}">
          <input class="auth-field" name="pincode" placeholder="Pincode" autocomplete="postal-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required value="${v('pincode')}">
        </div>
        <input class="auth-field" name="state" placeholder="State" autocomplete="address-level1" required maxlength="60" value="${v('state')}">

        <h3 class="drawer-sub">Payment</h3>
        <p class="pay-option">Cash on Delivery</p>

        ${summaryHtml(cart)}

        <p class="auth-error" data-checkout-error role="alert"></p>
        <button type="submit" class="btn btn-primary btn-block">Place order · ${money(cart.total)}</button>
      </form>`;
  }

  const views = {
    async cart() {
      const { cart } = await api('/cart');
      setCart(cart);
      if (!cart.items.length) return { title: 'Your order', html: emptyState('Your cart is empty', 'Add something you love to place an order.') };

      const rows = cart.items.map(({ product: p, quantity: q }) => `
        <li class="line">
          ${lineImg(p)}
          <div class="line-info">
            <p class="line-name" data-action="detail" data-id="${p._id}">${esc(p.name)}</p>
            <p class="line-price">${money(p.price)}</p>
            <div class="qty">
              <button type="button" data-d="qty" data-id="${p._id}" data-q="${q - 1}" aria-label="decrease quantity">−</button>
              <span aria-live="polite">${q}</span>
              <button type="button" data-d="qty" data-id="${p._id}" data-q="${q + 1}" aria-label="increase quantity" ${q >= 10 ? 'disabled' : ''}>+</button>
            </div>
          </div>
          <button type="button" class="line-remove" data-d="remove" data-id="${p._id}">Remove</button>
        </li>`).join('');

      return {
        title: `Your order (${cart.itemCount})`,
        html: `<ul class="lines">${rows}</ul>${orderFormHtml(cart)}`,
      };
    },

    async wishlist() {
      const { wishlist } = await api('/wishlist');
      state.wishIds = new Set(wishlist.map((p) => p._id));
      refreshWishUI();
      remember(wishlist);
      if (!wishlist.length) return { title: 'Your wishlist', html: emptyState('Your wishlist is empty', 'Tap the star on a product to save it here.') };

      const rows = wishlist.map((p) => `
        <li class="line">
          ${lineImg(p)}
          <div class="line-info">
            <p class="line-name" data-action="detail" data-id="${p._id}">${esc(p.name)}</p>
            <p class="line-price">${money(p.price)}</p>
            <button type="button" class="btn btn-primary btn-small" data-d="wish-to-cart" data-id="${p._id}">Move to cart</button>
          </div>
          <button type="button" class="line-remove" data-d="wish-remove" data-id="${p._id}">Remove</button>
        </li>`).join('');

      return { title: `Your wishlist (${wishlist.length})`, html: `<ul class="lines">${rows}</ul>` };
    },

    checkout() { return views.cart(); },

    success(order) {
      return {
        title: 'Order placed',
        html: `
          <div class="drawer-empty">
            <p class="drawer-empty-title">Thank you, your order is confirmed!</p>
            <p>Order number <strong>#${esc(order.orderNumber)}</strong></p>
            <p>Total to pay on delivery: <strong>${money(order.total)}</strong></p>
            <button type="button" class="btn btn-primary" data-d="orders">View my orders</button>
            <a href="#shop" class="btn-link" data-drawer-close>Continue shopping</a>
          </div>`,
      };
    },

    async orders() {
      const { orders } = await api('/orders');
      if (!orders.length) return { title: 'My orders', html: emptyState('No orders yet', 'Your orders will show up here.') };
      return { title: 'My orders', html: `<ul class="orders">${orders.map(orderHtml).join('')}</ul>` };
    },

    account() {
      return {
        title: 'My account',
        html: `
          <div class="account">
            <p class="account-name">${esc(state.user.name)}</p>
            <p>${esc(state.user.email)}</p>
            <button type="button" class="btn btn-primary" data-d="orders">My orders</button>
            <button type="button" class="btn btn-secondary" data-d="logout">Log out</button>
          </div>`,
      };
    },

    compare() {
      const items = state.compare.map((id) => state.products.get(id)).filter(Boolean);
      if (!items.length) return { title: 'Compare', html: emptyState('Nothing to compare', 'Tap the compare icon on up to 3 products.') };

      const col = (fn) => items.map((p) => `<td>${fn(p)}</td>`).join('');
      return {
        title: 'Compare products',
        html: `
          ${items.length < 2 ? '<p class="summary-hint">Add one more product to compare side by side.</p>' : ''}
          <div class="compare-wrap">
            <table class="compare">
              <tr><th></th>${col((p) => `${lineImg(p)}<button type="button" class="line-remove" data-d="compare-remove" data-id="${p._id}">Remove</button>`)}</tr>
              <tr><th>Name</th>${col((p) => esc(p.name))}</tr>
              <tr><th>Price</th>${col((p) => `<strong>${money(p.price)}</strong>${p.oldPrice ? ` <del>${money(p.oldPrice)}</del>` : ''}`)}</tr>
              <tr><th>Rating</th>${col((p) => `${Number(p.ratingAvg).toFixed(1)} / 5 (${p.reviewCount})`)}</tr>
              <tr><th></th>${col((p) => `<button type="button" class="btn btn-primary btn-small" data-action="cart" data-id="${p._id}">Add to cart</button>`)}</tr>
            </table>
          </div>`,
      };
    },

    async product(id) {
      const { product: p } = await api(`/products/${encodeURIComponent(id)}`);
      remember([p]);
      const discount = p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
      const stars = Math.max(0, Math.min(5, Math.round(p.ratingAvg)));
      const starIcons = Array.from({ length: 5 }, (_, i) =>
        `<ion-icon name="${i < stars ? 'star' : 'star-outline'}" aria-hidden="true"></ion-icon>`).join('');
      const wished = state.wishIds.has(p._id);
      const list = (arr) => (arr && arr.length ? `<ul class="pd-list">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
      const block = (title, body) => (body ? `<section class="pd-block"><h3 class="drawer-sub">${title}</h3>${body}</section>` : '');

      return {
        title: 'Product details',
        html: `
          <div class="pd">
            <div class="pd-image">
              <img src="${imgSrc(p)}" alt="${esc(p.name)}" width="540" height="720" data-fallback>
              ${discount ? `<span class="badge">-${discount}%</span>` : ''}
            </div>

            <h2 class="pd-name">${esc(p.name)}</h2>

            <div class="card-rating pd-rating">
              <div class="rating-wrapper" aria-label="${stars} star rating">${starIcons}</div>
              <p class="rating-text">${p.reviewCount} reviews</p>
            </div>

            <p class="pd-price">
              <strong>${money(p.price)}</strong>
              ${discount ? `<del>${money(p.oldPrice)}</del><span class="pd-save">You save ${money(p.oldPrice - p.price)}</span>` : ''}
            </p>
            ${p.size ? `<p class="pd-size">Size: ${esc(p.size)}</p>` : ''}

            <div class="pd-buy">
              <div class="qty">
                <button type="button" data-d="pd-qty" data-delta="-1" aria-label="decrease quantity">−</button>
                <span data-pd-qty aria-live="polite">1</span>
                <button type="button" data-d="pd-qty" data-delta="1" aria-label="increase quantity">+</button>
              </div>
              <button type="button" class="btn btn-primary pd-add" data-d="pd-add" data-id="${p._id}">Add to cart</button>
              <button type="button" class="btn btn-secondary pd-wish ${wished ? 'active' : ''}" data-action="wish" data-id="${p._id}" aria-label="add to wishlist">★</button>
            </div>

            ${block('About this product', p.description ? `<p>${esc(p.description)}</p>` : '')}
            ${block('Benefits', list(p.benefits))}
            ${block('Ingredients', p.ingredients ? `<p>${esc(p.ingredients)}</p>` : '')}
            ${block('How to use', p.howToUse ? `<p>${esc(p.howToUse)}</p>` : '')}
            ${block('Delivery', '<p>Cash on Delivery available. Free shipping on orders of ₹250 and above.</p>')}
          </div>`,
      };
    },

    async search(query) {
      const { products } = await api(`/products?q=${encodeURIComponent(query)}`);
      remember(products);
      const title = `Results for "${query}"`;
      if (!products.length) return { title, html: emptyState('No products found', 'Try a different word, like "serum" or "cleanser".') };

      const rows = products.map((p) => `
        <li class="line">
          ${lineImg(p)}
          <div class="line-info">
            <p class="line-name" data-action="detail" data-id="${p._id}">${esc(p.name)}</p>
            <p class="line-price">${money(p.price)}</p>
            <div class="line-actions">
              <button type="button" class="btn btn-primary btn-small" data-action="cart" data-id="${p._id}">Add to cart</button>
              <button type="button" class="btn btn-secondary btn-small" data-action="wish" data-id="${p._id}" aria-label="add to wishlist">★</button>
            </div>
          </div>
        </li>`).join('');
      return { title, html: `<ul class="lines">${rows}</ul>` };
    },
  };

  async function show(name, arg) {
    if (LOGIN_VIEWS.includes(name) && !state.user) {
      state.pendingView = name;
      toast('Please log in to continue');
      return openAuth('login');
    }

    // remember typed form values so changing quantity doesn't wipe the form
    const oldForm = name === 'cart' ? $('[data-checkout-form]', drawerBody) : null;
    const typed = oldForm ? Object.fromEntries(new FormData(oldForm).entries()) : null;

    currentView = name;
    drawer.classList.add('active');
    document.body.style.overflow = 'hidden';
    drawerBody.innerHTML = '<p class="drawer-loading">Loading...</p>';

    try {
      const v = await views[name](arg);
      if (currentView !== name) return;   // user switched views meanwhile
      drawerTitle.textContent = v.title;
      drawerBody.innerHTML = v.html;
      if (typed) {
        ADDRESS_FIELDS.forEach((k) => {
          const input = $(`[data-checkout-form] [name=${k}]`, drawerBody);
          if (input && typed[k]) input.value = typed[k];
        });
      }
      refreshWishUI();
    } catch (err) {
      if (err.status === 401) {
        closeDrawer();
        logoutLocal();
        state.pendingView = name;
        toast('Please log in to continue');
        return openAuth('login');
      }
      drawerTitle.textContent = 'Something went wrong';
      drawerBody.innerHTML = `<p class="auth-error">${esc(err.message)}</p>`;
    }
  }

  // actions inside the drawer
  drawer.addEventListener('click', async (e) => {
    if (e.target.closest('[data-drawer-close]')) return closeDrawer();

    const btn = e.target.closest('[data-d]');
    if (!btn) return;
    const { d, id } = btn.dataset;

    try {
      if (d === 'qty') {
        const q = Number(btn.dataset.q);
        const { cart } = await api(`/cart/items/${id}`, { method: 'PATCH', body: { quantity: q } });
        setCart(cart);
        return show('cart');
      }
      if (d === 'remove') {
        const { cart } = await api(`/cart/items/${id}`, { method: 'DELETE' });
        setCart(cart);
        toast('Removed from cart');
        return show('cart');
      }
      if (d === 'pd-qty') {
        const el = $('[data-pd-qty]', drawer);
        el.textContent = Math.min(10, Math.max(1, Number(el.textContent) + Number(btn.dataset.delta)));
        return;
      }
      if (d === 'pd-add') {
        const quantity = Number($('[data-pd-qty]', drawer).textContent) || 1;
        state.pendingAdd = { id, quantity };
        const { cart } = await api('/cart/items', { method: 'POST', body: { productId: id, quantity } });
        state.pendingAdd = null;
        setCart(cart, true);
        toast(`Added ${quantity} to cart`);
        return show('cart');
      }
      if (d === 'checkout') return show('checkout');
      if (d === 'back-cart') return show('cart');
      if (d === 'orders') return show('orders');

      if (d === 'wish-remove') {
        const res = await api(`/wishlist/${id}`, { method: 'POST' });
        state.wishIds = new Set(res.ids);
        return show('wishlist');
      }
      if (d === 'wish-to-cart') {
        const { cart } = await api('/cart/items', { method: 'POST', body: { productId: id, quantity: 1 } });
        setCart(cart, true);
        const res = await api(`/wishlist/${id}`, { method: 'POST' });
        if (!res.wished) state.wishIds = new Set(res.ids);
        toast('Moved to cart');
        return show('wishlist');
      }

      if (d === 'cancel-order') {
        if (!confirm('Cancel this order?')) return;
        await api(`/orders/${id}/cancel`, { method: 'PATCH' });
        toast('Order cancelled');
        return show('orders');
      }

      if (d === 'compare-remove') {
        state.compare = state.compare.filter((x) => x !== id);
        return show('compare');
      }

      if (d === 'logout') {
        logoutLocal();
        closeDrawer();
        toast('Logged out');
      }
    } catch (err) {
      if (err.status === 401) { logoutLocal(); closeDrawer(); return openAuth('login'); }
      toast(err.message);
    }
  });

  // place order
  drawer.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-checkout-form]');
    if (!form) return;
    e.preventDefault();

    const errorEl = $('[data-checkout-error]', form);
    const submit = $('[type=submit]', form);
    errorEl.textContent = '';
    submit.disabled = true;   // stops double orders on double-click

    try {
      const address = Object.fromEntries(new FormData(form).entries());
      const { order } = await api('/orders', { method: 'POST', body: { address, paymentMethod: 'cod' } });
      saveAddress(address);
      setCart(EMPTY_CART, true);
      toast('Order placed successfully');
      currentView = 'success';
      const v = views.success(order);
      drawerTitle.textContent = v.title;
      drawerBody.innerHTML = v.html;
    } catch (err) {
      submit.disabled = false;
      errorEl.textContent = err.message;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeDrawer(); state.pendingAdd = null; state.pendingView = null; closeAuth(); }
  });

  if (cartBtn) cartBtn.addEventListener('click', () => show('cart'));
  if (wishlistBtn) wishlistBtn.addEventListener('click', () => show('wishlist'));



  /*-----------------------------------*\
    #PRODUCT BUTTONS (cart / wishlist / compare)
  \*-----------------------------------*/

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    e.preventDefault();

    const { action, id } = btn.dataset;

    if (action === 'detail') return show('product', id);

    if (action === 'compare') {
      if (state.compare.includes(id)) {
        toast('Already in compare');
      } else if (state.compare.length >= 3) {
        toast('You can compare up to 3 products');
      } else {
        state.compare.push(id);
        toast(state.compare.length < 2 ? 'Added to compare. Pick one more product.' : `Added to compare (${state.compare.length}/3)`);
      }
      // the comparison opens once there are at least 2 products to compare
      return state.compare.length >= 2 ? show('compare') : undefined;
    }

    if (!id) return;

    try {
      if (action === 'cart') {
        state.pendingAdd = { id, quantity: 1 };   // replayed after login if the user is logged out
        const { cart } = await api('/cart/items', { method: 'POST', body: { productId: id, quantity: 1 } });
        state.pendingAdd = null;
        setCart(cart, true);
        toast('Added to cart');
        show('cart');   // order panel: items + place-order form
      }

      if (action === 'wish') {
        const res = await api(`/wishlist/${id}`, { method: 'POST' });
        state.wishIds = new Set(res.ids);
        refreshWishUI();
        bump(wishlistBtn);
        toast(res.wished ? 'Added to wishlist' : 'Removed from wishlist');
      }
    } catch (err) {
      if (err.status === 401) {
        logoutLocal();
        toast('Please log in to continue');
        openAuth('login');
      } else {
        toast(err.message);
      }
    }
  });



  /*-----------------------------------*\
    #SEARCH
  \*-----------------------------------*/

  const searchField = $('.search-field');
  const searchSubmit = $('.search-submit');

  function runSearch() {
    const q = (searchField ? searchField.value : '').trim();
    if (q) show('search', q);
  }

  if (searchField) searchField.addEventListener('keydown', (e) => { if (e.key === 'Enter') runSearch(); });
  if (searchSubmit) searchSubmit.addEventListener('click', runSearch);



  /*-----------------------------------*\
    #LOGIN / REGISTER
  \*-----------------------------------*/

  const authModal = $('[data-auth-modal]');
  const authForm = $('[data-auth-form]');
  const authTitle = $('[data-auth-title]');
  const authSwitch = $('[data-auth-switch]');
  const authError = $('[data-auth-error]');
  const authNameField = $('[data-auth-name]');
  let authMode = 'login';

  function setAuthMode(mode) {
    authMode = mode;
    const isLogin = mode === 'login';
    authTitle.textContent = isLogin ? 'Welcome back' : 'Create account';
    authSwitch.textContent = isLogin ? 'New here? Create an account' : 'Already have an account? Log in';
    $('[type=submit]', authForm).textContent = isLogin ? 'Log in' : 'Sign up';
    authNameField.hidden = isLogin;
    $('input', authNameField).required = !isLogin;
    $('[name=password]', authForm).autocomplete = isLogin ? 'current-password' : 'new-password';
    authError.textContent = '';
  }

  function openAuth(mode = 'login') {
    closeDrawer();
    setAuthMode(mode);
    authModal.classList.add('active');
    const first = authMode === 'login' ? $('[name=email]', authForm) : $('[name=name]', authForm);
    setTimeout(() => first.focus(), 50);
  }

  function closeAuth() {
    authModal.classList.remove('active');
    authForm.reset();
    authError.textContent = '';
  }

  authSwitch.addEventListener('click', () => setAuthMode(authMode === 'login' ? 'register' : 'login'));
  $$('[data-auth-close]').forEach((el) => el.addEventListener('click', () => { state.pendingAdd = null; state.pendingView = null; closeAuth(); }));

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = new FormData(authForm);
    const body = { email: form.get('email'), password: form.get('password') };
    if (authMode === 'register') body.name = form.get('name');

    const submit = $('[type=submit]', authForm);
    submit.disabled = true;
    try {
      const { token, user } = await api(`/auth/${authMode}`, { method: 'POST', body });
      localStorage.setItem('token', token);
      state.user = user;
      closeAuth();
      toast(`Welcome, ${user.name}!`);
      await loadSession();
      if (state.pendingAdd) {
        const { id, quantity } = state.pendingAdd;
        state.pendingAdd = null;
        state.pendingView = null;
        try {
          const { cart } = await api('/cart/items', { method: 'POST', body: { productId: id, quantity } });
          setCart(cart, true);
          toast('Added to cart');
        } catch (err) { toast(err.message); }
        show('cart');
      } else if (state.pendingView) {
        const v = state.pendingView;
        state.pendingView = null;
        show(v);
      }
    } catch (err) {
      authError.textContent = err.message;
    } finally {
      submit.disabled = false;
    }
  });

  function logoutLocal() {
    localStorage.removeItem('token');
    state.user = null;
    state.wishIds = new Set();
    setCart(EMPTY_CART);
    refreshWishUI();
    if (userBtn) userBtn.setAttribute('aria-label', 'login or account');
  }

  if (userBtn) userBtn.addEventListener('click', () => (state.user ? show('account') : openAuth('login')));



  /*-----------------------------------*\
    #SESSION RESTORE
  \*-----------------------------------*/

  async function loadSession() {
    if (!localStorage.getItem('token')) return;

    try {
      const { user } = await api('/auth/me');
      state.user = user;
      if (userBtn) userBtn.setAttribute('aria-label', `account: ${user.name}`);

      const [{ cart }, { wishlist }] = await Promise.all([api('/cart'), api('/wishlist')]);
      setCart(cart);
      state.wishIds = new Set(wishlist.map((p) => p._id));
      refreshWishUI();
    } catch (err) {
      if (err.status === 401) logoutLocal();
    }
  }



  /*-----------------------------------*\
    #NEWSLETTER
  \*-----------------------------------*/

  const newsletterForm = $('[data-newsletter-form]');

  if (newsletterForm) {
    newsletterForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $('input[type=email]', newsletterForm);
      try {
        const { message } = await api('/newsletter', { method: 'POST', body: { email: input.value } });
        toast(message);
        newsletterForm.reset();
      } catch (err) {
        toast(err.message);
      }
    });
  }



  /*-----------------------------------*\
    #OFFER COUNTDOWN
  \*-----------------------------------*/

  const cdEls = $$('[data-cd]');

  if (cdEls.length) {
    const KEY = 'glowing_offer_end';
    let end = 0;
    try { end = Number(localStorage.getItem(KEY)) || 0; } catch { /* storage blocked */ }

    if (end < Date.now()) {
      end = Date.now() + (((15 * 24 + 21) * 60 + 46) * 60 + 8) * 1000;
      try { localStorage.setItem(KEY, String(end)); } catch { /* storage blocked */ }
    }

    const pad = (n) => String(n).padStart(2, '0');
    const tick = () => {
      const left = Math.max(0, Math.floor((end - Date.now()) / 1000));
      const parts = {
        days: Math.floor(left / 86400),
        hours: Math.floor((left % 86400) / 3600),
        minutes: Math.floor((left % 3600) / 60),
        seconds: left % 60,
      };
      cdEls.forEach((el) => { el.textContent = pad(parts[el.dataset.cd]); });
    };
    tick();
    setInterval(tick, 1000);
  }



  // any product image that fails to load shows a neutral placeholder instead of a broken icon
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img.tagName === 'IMG' && img.hasAttribute('data-fallback') && !img.dataset.failed) {
      img.dataset.failed = '1';
      img.src = './placeholder.svg';
    }
  }, true);

  loadProducts();
  loadSession();

})();
