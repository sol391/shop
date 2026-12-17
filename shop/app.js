import { filterProducts } from "./search.js";
import {
  addItem,
  decreaseItem,
  removeItem,
  setQuantity,
  summarize,
} from "./cart.js";
import { loadCart, mergeCarts, saveCart } from "./storage.js";

const productList = document.querySelector("#products");
const message = document.querySelector("#message");
const count = document.querySelector("#count");
const menuToggle = document.querySelector("#menu-toggle");
const siteMenu = document.querySelector("#site-menu");
const menuNav = document.querySelector(".menu-nav");
const searchToggle = document.querySelector("#search-toggle");
const searchControls = document.querySelector("#search-controls");
const searchInput = document.querySelector("#search");
const resetButton = document.querySelector("#reset");
const searchResults = document.querySelector("#search-results");
const searchNoResults = document.querySelector("#search-no-results");
const hero = document.querySelector(".hero");
const productCatalog = document.querySelector("#product-catalog");
const productDetail = document.querySelector("#product-detail");
const detailImage = document.querySelector("#detail-image");
const detailName = document.querySelector("#detail-name");
const detailPrice = document.querySelector("#detail-price");
const detailQuantityControl = document.querySelector("#detail-quantity-control");
const detailBackButton = document.querySelector("#detail-back");
const detailAddButton = document.querySelector("#detail-add");
const cartList = document.querySelector("#cart");
const summary = document.querySelector("#summary");
const shippingNote = document.querySelector("#shipping-note");
const cartToggle = document.querySelector("#cart-toggle");
const cartBadge = document.querySelector("#cart-count");
const cartPanel = document.querySelector("#cart-panel");
const checkoutButton = document.querySelector("#checkout-button");
const orderMessage = document.querySelector("#order-message");
const orderConfirmation = document.querySelector("#order-confirmation");
const orderConfirmItems = document.querySelector("#order-confirm-items");
const orderConfirmSummary = document.querySelector("#order-confirm-summary");
const shippingForm = document.querySelector("#shipping-form");
const orderConfirmButton = document.querySelector("#order-confirm-button");
const orderConfirmCancel = document.querySelector("#order-confirm-cancel");
const orderComplete = document.querySelector("#order-complete");
const orderCompleteNumber = document.querySelector("#order-complete-number");
const orderCompleteItems = document.querySelector("#order-complete-items");
const orderCompleteSummary = document.querySelector("#order-complete-summary");
const orderCompleteClose = document.querySelector("#order-complete-close");
const ordersSection = document.querySelector("#orders-section");
const ordersMessage = document.querySelector("#orders-message");
const ordersList = document.querySelector("#orders-list");
const orderDetail = document.querySelector("#order-detail");
const orderDetailBack = document.querySelector("#order-detail-back");
const orderDetailNumber = document.querySelector("#order-detail-number");
const orderDetailStatus = document.querySelector("#order-detail-status");
const orderDetailItems = document.querySelector("#order-detail-items");
const orderDetailSummary = document.querySelector("#order-detail-summary");
const orderDetailShipping = document.querySelector("#order-detail-shipping");
const loginTab = document.querySelector("#login-tab");
const registerTab = document.querySelector("#register-tab");
const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const authLoggedOut = document.querySelector("#auth-logged-out");
const authUser = document.querySelector("#auth-user");
const authUserName = document.querySelector("#auth-user-name");
const logoutButton = document.querySelector("#logout-button");
const authMessage = document.querySelector("#auth-message");
let detailQuantity;

const state = {
  cart: [],
  products: [],
  authenticated: false,
};
let isOrdering = false;

const productImages = {
  P01: "images/mug_photo.png",
  P02: "images/pouch_photo.png",
  P03: "images/note_photo.png",
};

function formatPrice(price) {
  return `${price.toLocaleString("ko-KR")}원`;
}

function createQuantityControl(
  id,
  productName,
  initialQuantity = 1,
  onAdjust,
  inputLabel = `${productName} 담을 수량`,
) {
  const control = document.createElement("div");
  control.className = "add-quantity-control";

  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = "수량";

  const stepper = document.createElement("div");
  stepper.className = "quantity-stepper";

  const decreaseButton = document.createElement("button");
  decreaseButton.className = "quantity-stepper-button";
  decreaseButton.id = `${id}-decrease`;
  decreaseButton.type = "button";
  decreaseButton.textContent = "-";
  decreaseButton.setAttribute("aria-label", `${productName} 수량 줄이기`);

  const input = document.createElement("input");
  input.className = "add-quantity-input";
  input.id = id;
  input.type = "number";
  input.min = "1";
  input.max = "99";
  input.step = "1";
  input.value = String(initialQuantity);
  input.setAttribute("aria-label", inputLabel);

  const increaseButton = document.createElement("button");
  increaseButton.className = "quantity-stepper-button";
  increaseButton.id = `${id}-increase`;
  increaseButton.type = "button";
  increaseButton.textContent = "+";
  increaseButton.setAttribute("aria-label", `${productName} 수량 늘리기`);

  function updateButtonStates() {
    const quantity = Number(input.value);
    decreaseButton.disabled = quantity <= 1 && !onAdjust;
    increaseButton.disabled = quantity >= 99;
  }

  function adjustQuantity(amount) {
    if (onAdjust) {
      onAdjust(amount);
      return;
    }

    const currentQuantity = Number(input.value);
    const baseQuantity = Number.isFinite(currentQuantity)
      ? Math.trunc(currentQuantity)
      : 1;
    input.value = String(Math.max(1, Math.min(99, baseQuantity + amount)));
    updateButtonStates();
  }

  decreaseButton.addEventListener("click", () => adjustQuantity(-1));
  increaseButton.addEventListener("click", () => adjustQuantity(1));
  input.addEventListener("input", updateButtonStates);
  updateButtonStates();

  stepper.append(decreaseButton, input, increaseButton);
  control.append(label, stepper);
  return { control, input };
}

function addProductWithQuantity(productId, quantityInput) {
  const quantity = Number(quantityInput.value);
  const added = update(
    () => addItem(state.cart, productId, quantity),
    () =>
      requestAuth("/api/cart/items", {
        method: "POST",
        body: JSON.stringify({ productId, quantity }),
      }),
  );
  if (added) {
    quantityInput.value = "1";
  }
}

function createProductCard(product) {
  const card = document.createElement("li");
  card.className = "product-card";

  const detailLink = document.createElement("a");
  detailLink.className = "product-detail-link";
  detailLink.href = `#product-${product.id}`;
  detailLink.setAttribute("aria-label", `${product.name} 상세 보기`);

  const image = document.createElement("div");
  image.className = "product-image";

  const photo = document.createElement("img");
  photo.className = "product-photo";
  photo.src = productImages[product.id];
  photo.alt = `${product.name} 상품 사진`;
  photo.loading = "lazy";

  const info = document.createElement("div");
  info.className = "product-info";

  const name = document.createElement("h3");
  name.className = "product-name";
  name.textContent = product.name;

  const price = document.createElement("p");
  price.className = "product-price";
  price.textContent = formatPrice(product.price);

  const quantityControl = hero
    ? null
    : createQuantityControl(`product-quantity-${product.id}`, product.name);
  const soldOut = product.stock === 0;

  const button = document.createElement("button");
  button.className = "product-action";
  button.type = "button";
  button.textContent = soldOut ? "품절" : "담기";
  button.disabled = soldOut;
  button.setAttribute("aria-label", `${product.name} 담기`);
  button.addEventListener("click", () => {
    if (quantityControl) {
      addProductWithQuantity(product.id, quantityControl.input);
    } else {
      update(
        () => addItem(state.cart, product.id),
        () =>
          requestAuth("/api/cart/items", {
            method: "POST",
            body: JSON.stringify({ productId: product.id, quantity: 1 }),
          }),
      );
    }
  });

  const action = document.createElement("div");
  action.className = "product-action-row";
  if (quantityControl) {
    quantityControl.input.disabled = soldOut;
    action.append(quantityControl.control);
  }
  action.append(button);

  image.append(photo);
  info.append(name, price);
  detailLink.append(image, info);
  card.append(detailLink, action);

  return card;
}

function renderProducts(products) {
  productList.replaceChildren(...products.map(createProductCard));
  count.textContent = `상품 ${products.length}개`;
}

function renderSearchResults(products, query) {
  searchResults.replaceChildren();
  searchNoResults.hidden = true;

  if (query.trim() === "") {
    searchResults.hidden = true;
    return;
  }

  if (products.length === 0) {
    searchResults.hidden = true;
    searchNoResults.textContent = "검색 결과가 없습니다.";
    searchNoResults.hidden = false;
    return;
  }

  searchResults.hidden = false;
  for (const product of products) {
    const result = document.createElement("li");
    const link = document.createElement("a");
    link.href = `#product-${product.id}`;
    link.textContent = product.name;
    link.addEventListener("click", closeMenu);
    result.append(link);
    searchResults.append(result);
  }
}

function closeMenu() {
  siteMenu.hidden = true;
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "메뉴 열기");

  if (!searchControls.hidden) {
    searchControls.hidden = true;
    searchToggle.setAttribute("aria-expanded", "false");
    resetButton.click();
  }
}

function closeCart() {
  cartPanel.hidden = true;
  cartToggle.setAttribute("aria-expanded", "false");
}

function renderProductPage() {
  const routePrefix = "#product-";
  const isOrderPage = window.location.hash === "#orders";
  if (isOrderPage && ordersSection) {
    if (hero) {
      hero.hidden = true;
    }
    productCatalog.hidden = true;
    productDetail.hidden = true;
    ordersSection.hidden = false;
    void loadOrders();
    return;
  }

  if (ordersSection) {
    ordersSection.hidden = true;
  }

  const productId = window.location.hash.startsWith(routePrefix)
    ? window.location.hash.slice(routePrefix.length)
    : "";
  const product = state.products.find(
    (currentProduct) => currentProduct.id === productId,
  );

  if (!product) {
    if (hero) {
      hero.hidden = false;
    }
    productCatalog.hidden = false;
    productDetail.hidden = true;
    return;
  }

  closeMenu();
  if (hero) {
    hero.hidden = true;
  }
  productCatalog.hidden = true;
  productDetail.hidden = false;
  productDetail.dataset.productId = product.id;
  detailImage.src = productImages[product.id];
  detailImage.alt = `${product.name} 상품 사진`;
  detailName.textContent = product.name;
  detailPrice.textContent = formatPrice(product.price);
  const soldOut = product.stock === 0;
  detailAddButton.disabled = soldOut;
  detailAddButton.textContent = soldOut ? "품절" : "장바구니 담기";
  if (detailQuantityControl) {
    const quantityControl = createQuantityControl(
      "detail-quantity",
      product.name,
    );
    quantityControl.input.disabled = soldOut;
    detailQuantityControl.replaceChildren(quantityControl.control);
    detailQuantity = quantityControl.input;
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function createCartItem(item) {
  const product = state.products.find(
    (currentProduct) => currentProduct.id === item.productId,
  );
  const row = document.createElement("li");

  const description = document.createElement("span");
  description.textContent = `${product.name} - ${formatPrice(product.price)}`;

  const quantityControl = createQuantityControl(
    `cart-quantity-${product.id}`,
    product.name,
    item.quantity,
    (amount) => adjustCartQuantity(item.productId, amount),
    `${product.name} 수량`,
  );
  quantityControl.control.classList.add("cart-quantity-control");
  quantityControl.input.addEventListener("change", () => {
    const quantity = Number(quantityControl.input.value);
    update(
      () => setQuantity(state.cart, item.productId, quantity),
      () =>
        requestAuth(`/api/cart/items/${item.productId}`, {
          method: "PUT",
          body: JSON.stringify({ quantity }),
        }),
    );
  });

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.textContent = "삭제";
  removeButton.setAttribute("aria-label", `${product.name} 삭제`);
  removeButton.addEventListener("click", () => {
    update(
      () => removeItem(state.cart, item.productId),
      () =>
        requestAuth(`/api/cart/items/${item.productId}`, {
          method: "DELETE",
        }),
    );
  });

  row.append(description, quantityControl.control, removeButton);
  return row;
}

function adjustCartQuantity(productId, amount) {
  const item = state.cart.find(
    (currentItem) => currentItem.productId === productId,
  );
  if (!item) {
    return;
  }

  const quantity = item.quantity + amount;
  const updated = update(
    () =>
      amount < 0
        ? decreaseItem(state.cart, productId)
        : setQuantity(state.cart, productId, quantity),
    (nextCart) => {
      const nextItem = nextCart.find(
        (currentItem) => currentItem.productId === productId,
      );
      if (!nextItem) {
        return requestAuth(`/api/cart/items/${productId}`, {
          method: "DELETE",
        });
      }
      return requestAuth(`/api/cart/items/${productId}`, {
        method: "PUT",
        body: JSON.stringify({ quantity: nextItem.quantity }),
      });
    },
  );
  if (!updated) {
    return;
  }

  const inputId = `cart-quantity-${productId}`;
  const focusId =
    (amount < 0 && quantity === 1) || (amount > 0 && quantity === 99)
      ? inputId
      : `${inputId}-${amount > 0 ? "increase" : "decrease"}`;
  document.getElementById(focusId)?.focus();
}

function renderCart() {
  const itemCount = state.cart.reduce(
    (total, item) => total + item.quantity,
    0,
  );
  const hasItems = state.cart.length > 0;
  cartBadge.textContent = itemCount > 0 ? String(itemCount) : "";
  cartBadge.hidden = itemCount === 0;
  cartToggle.setAttribute(
    "aria-label",
    itemCount > 0 ? `장바구니 ${itemCount}개 상품` : "장바구니",
  );

  if (!hasItems) {
    const emptyMessage = document.createElement("li");
    emptyMessage.textContent = "장바구니가 비어 있습니다.";
    cartList.replaceChildren(emptyMessage);
    summary.textContent = "";
    shippingNote.textContent = "";
    return;
  }

  const totals = summarize(state.cart, state.products);
  summary.textContent = `소계 ${formatPrice(totals.subtotal)} · 배송비 ${formatPrice(totals.shipping)} · 합계 ${formatPrice(totals.payable)}`;
  shippingNote.textContent = "30,000원 이상 주문 시 배송비 무료";
  cartList.replaceChildren(...state.cart.map(createCartItem));
}

function renderOrderItems(container, items) {
  container.replaceChildren(
    ...items.map((item) => {
      const row = document.createElement("li");
      row.textContent = `${item.name} · ${item.quantity}개 · ${formatPrice(item.price)} · 소계 ${formatPrice(item.price * item.quantity)}`;
      return row;
    }),
  );
}

function showOrderMessage(text, isError = true) {
  orderMessage.textContent = text;
  orderMessage.classList.toggle("success", !isError);
}

function openOrderConfirmation() {
  if (!state.authenticated) {
    showOrderMessage("로그인 후 주문할 수 있습니다.");
    return;
  }

  if (state.cart.length === 0) {
    showOrderMessage("장바구니가 비어 있습니다.");
    return;
  }

  const items = state.cart.map((item) => {
    const product = state.products.find(
      (currentProduct) => currentProduct.id === item.productId,
    );
    return {
      name: product.name,
      price: product.price,
      quantity: item.quantity,
    };
  });
  const totals = summarize(state.cart, state.products);
  renderOrderItems(orderConfirmItems, items);
  orderConfirmSummary.textContent =
    `소계 ${formatPrice(totals.subtotal)} · 배송비 ${formatPrice(totals.shipping)} · 총 주문금액 ${formatPrice(totals.payable)}`;
  orderConfirmation.hidden = false;
  orderComplete.hidden = true;
  showOrderMessage("");
}

function closeOrderConfirmation() {
  orderConfirmation.hidden = true;
  showOrderMessage("");
}

function renderOrderComplete(order) {
  orderConfirmation.hidden = true;
  orderComplete.hidden = false;
  orderCompleteNumber.textContent = `주문번호 #${order.id}`;
  renderOrderItems(orderCompleteItems, order.items);
  orderCompleteSummary.textContent =
    `소계 ${formatPrice(order.subtotal)} · 배송비 ${formatPrice(order.shipping)} · 총 주문금액 ${formatPrice(order.payable)} · 주문 접수 완료`;
  showOrderMessage("주문이 접수되었습니다.", false);
}

async function confirmOrder() {
  if (isOrdering) {
    return;
  }

  isOrdering = true;
  orderConfirmButton.disabled = true;
  orderConfirmCancel.disabled = true;
  showOrderMessage("주문을 접수하고 있습니다.");

  try {
    if (!shippingForm.reportValidity()) {
      showOrderMessage("필수 배송 정보를 모두 입력하세요.");
      return;
    }
    const shipping = Object.fromEntries(new FormData(shippingForm));
    const data = await requestAuth("/api/orders", {
      method: "POST",
      body: JSON.stringify({ shipping }),
    });
    renderOrderComplete(data.order);
    state.cart = [];
    renderCart();
    await loadServerCart();
  } catch (error) {
    showOrderMessage(error.message);
  } finally {
    isOrdering = false;
    orderConfirmButton.disabled = false;
    orderConfirmCancel.disabled = false;
  }
}

function renderOrders(orders) {
  ordersList.replaceChildren(
    ...orders.map((order) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent =
        `주문번호 #${order.id} · 주문 접수 완료 · 결제 미완료 · ${formatPrice(order.payable)}`;
      button.addEventListener("click", () => loadOrderDetail(order.id));
      item.append(button);
      return item;
    }),
  );
}

async function loadOrders() {
  if (!ordersSection) {
    return;
  }

  if (!state.authenticated) {
    ordersMessage.textContent = "로그인 후 내 주문을 확인할 수 있습니다.";
    ordersList.replaceChildren();
    ordersList.hidden = false;
    orderDetail.hidden = true;
    return;
  }

  try {
    const data = await requestAuth("/api/orders");
    ordersMessage.textContent =
      data.orders.length === 0 ? "아직 접수된 주문이 없습니다." : "";
    renderOrders(data.orders);
    ordersList.hidden = false;
    orderDetail.hidden = true;
  } catch (error) {
    ordersMessage.textContent = error.message;
  }
}

async function loadOrderDetail(orderId) {
  try {
    const data = await requestAuth(`/api/orders/${orderId}`);
    const order = data.order;
    ordersList.hidden = true;
    orderDetail.hidden = false;
    orderDetailNumber.textContent = `주문번호 #${order.id}`;
    orderDetailStatus.textContent =
      "주문 접수 완료 · 결제 미완료";
    renderOrderItems(orderDetailItems, order.items);
    orderDetailSummary.textContent =
      `소계 ${formatPrice(order.subtotal)} · 배송비 ${formatPrice(order.shipping)} · 총 주문금액 ${formatPrice(order.payable)}`;
    const shipping = order.shippingInfo;
    orderDetailShipping.replaceChildren();
    if (shipping) {
      const title = document.createElement("h3");
      title.textContent = "배송 정보";
      const recipient = document.createElement("p");
      recipient.textContent =
        `받는 사람: ${shipping.recipient} · 연락처: ${shipping.phone}`;
      const address = document.createElement("p");
      address.textContent =
        `주소: (${shipping.postalCode}) ${shipping.address} ${shipping.addressDetail}`;
      const request = document.createElement("p");
      request.textContent =
        `배송 요청사항: ${shipping.deliveryRequest || "없음"}`;
      orderDetailShipping.append(title, recipient, address, request);
    } else {
      const title = document.createElement("h3");
      title.textContent = "배송 정보";
      const notice = document.createElement("p");
      notice.textContent = "이전 주문의 배송 정보가 저장되지 않았습니다.";
      orderDetailShipping.append(title, notice);
    }
  } catch (error) {
    ordersMessage.textContent = error.message;
  }
}

function setupOrders() {
  if (!checkoutButton) {
    return;
  }

  checkoutButton.addEventListener("click", openOrderConfirmation);
  orderConfirmButton.addEventListener("click", confirmOrder);
  orderConfirmCancel.addEventListener("click", closeOrderConfirmation);
  orderCompleteClose.addEventListener("click", () => {
    orderComplete.hidden = true;
    closeCart();
  });
  if (orderDetailBack) {
    orderDetailBack.addEventListener("click", () => {
      orderDetail.hidden = true;
      ordersList.hidden = false;
    });
  }
}

function update(change, serverAction) {
  try {
    const nextCart = change();
    state.cart = nextCart;
  } catch (error) {
    renderCart();
    message.textContent = `${error.message} (1~99 사이의 정수만 입력할 수 있습니다)`;
    message.classList.add("error-message");
    return false;
  }

  renderCart();
  message.textContent = "";
  message.classList.remove("error-message");

  if (state.authenticated && serverAction) {
    void persistServerCart(serverAction);
  } else {
    saveCart(localStorage, state.cart);
  }
  return true;
}

async function persistServerCart(serverAction) {
  try {
    await serverAction(state.cart);
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("error-message");
    await loadServerCart();
  }
}

async function requestAuth(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (response.status === 204) {
    return null;
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("서버 응답을 읽지 못했습니다.");
  }

  if (!response.ok) {
    throw new Error(data.error || `요청에 실패했습니다. (HTTP ${response.status})`);
  }
  return data;
}

function showAuthMessage(text, isError = true) {
  authMessage.textContent = text;
  authMessage.classList.toggle("success", !isError);
}

function showAuthUser(user) {
  const isLoggedIn = Boolean(user);
  state.authenticated = isLoggedIn;
  authLoggedOut.hidden = isLoggedIn;
  authUser.hidden = !isLoggedIn;
  authUserName.textContent = isLoggedIn ? user.name : "";
  void syncAuthCart(isLoggedIn);
  if (window.location.hash === "#orders") {
    void loadOrders();
  }
}

function setAuthMode(mode) {
  const isLogin = mode === "login";
  loginForm.hidden = !isLogin;
  registerForm.hidden = isLogin;
  loginTab.setAttribute("aria-selected", String(isLogin));
  registerTab.setAttribute("aria-selected", String(!isLogin));
  showAuthMessage("");
}

async function submitAuth(event, endpoint, successMessage) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  try {
    const body = Object.fromEntries(new FormData(form));
    const data = await requestAuth(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
    });
    showAuthUser(data.user);
    showAuthMessage(successMessage, false);
    form.reset();
  } catch (error) {
    showAuthMessage(error.message);
  } finally {
    submitButton.disabled = false;
  }
}

async function loadAuthState() {
  try {
    const response = await fetch("/api/auth/me", {
      credentials: "include",
    });
    if (response.ok) {
      const data = await response.json();
      showAuthUser(data.user);
    } else {
      showAuthUser(null);
    }
  } catch {
    showAuthUser(null);
    showAuthMessage("로그인 상태를 확인하지 못했습니다.");
  }
}

function setupAuth() {
  loginTab.addEventListener("click", () => setAuthMode("login"));
  registerTab.addEventListener("click", () => setAuthMode("register"));
  loginForm.addEventListener("submit", (event) =>
    submitAuth(event, "/api/auth/login", "로그인되었습니다."),
  );
  registerForm.addEventListener("submit", (event) =>
    submitAuth(event, "/api/auth/register", "회원가입되었습니다."),
  );
  logoutButton.addEventListener("click", async () => {
    try {
      await requestAuth("/api/auth/logout", { method: "POST" });
      showAuthUser(null);
      showAuthMessage("로그아웃되었습니다.", false);
    } catch (error) {
      showAuthMessage(error.message);
    }
  });

  setAuthMode("login");
  loadAuthState();
}

function loadLocalCart() {
  const restoredCart = loadCart(localStorage, state.products);
  state.cart = restoredCart.cart;
  renderCart();
  if (restoredCart.warning) {
    message.textContent = restoredCart.warning;
    message.className = "error-message";
  }
}

async function loadServerCart() {
  try {
    const data = await requestAuth("/api/cart");
    state.cart = data.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
    }));
    renderCart();
  } catch (error) {
    message.textContent = error.message;
    message.className = "error-message";
  }
}

async function mergeLocalCartToServer() {
  const local = loadCart(localStorage, state.products);
  const server = await requestAuth("/api/cart");
  const serverCart = server.items.map((item) => ({
    productId: item.productId,
    quantity: item.quantity,
  }));
  const mergedCart = mergeCarts(serverCart, local.cart, state.products);
  const serverIds = new Set(serverCart.map((item) => item.productId));

  for (const item of mergedCart) {
    const path = `/api/cart/items/${item.productId}`;
    if (serverIds.has(item.productId)) {
      await requestAuth(path, {
        method: "PUT",
        body: JSON.stringify({ quantity: item.quantity }),
      });
    } else {
      await requestAuth("/api/cart/items", {
        method: "POST",
        body: JSON.stringify({
          productId: item.productId,
          quantity: item.quantity,
        }),
      });
    }
  }

  saveCart(localStorage, []);
  await loadServerCart();
}

async function syncAuthCart(isLoggedIn) {
  if (!isLoggedIn) {
    loadLocalCart();
    return;
  }

  try {
    await mergeLocalCartToServer();
  } catch (error) {
    showAuthMessage(error.message);
    await loadServerCart();
  }
}

async function loadProducts() {
  try {
    const response = await fetch("/api/products");
    if (!response.ok) {
      message.textContent = `상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`;
      message.className = "error-message";
      return;
    }

    const data = await response.json();
    if (!data || !Array.isArray(data.products)) {
      message.textContent = "상품 데이터 형식이 올바르지 않습니다.";
      message.className = "error-message";
      return;
    }

    const validProducts = data.products.filter(
      (product) => product && Number.isInteger(product.price) && product.price >= 0,
    );
    const originalProducts = validProducts;
    state.products = originalProducts;
    const restoredCart = loadCart(localStorage, originalProducts);
    state.cart = restoredCart.cart;

    if (originalProducts.length === 0) {
      message.textContent = "등록된 상품이 없습니다.";
    } else {
      renderProducts(originalProducts);
    }

    if (restoredCart.warning) {
      message.textContent = restoredCart.warning;
      message.className = "error-message";
    }

    searchInput.addEventListener("input", () => {
      const filteredProducts = filterProducts(originalProducts, searchInput.value);
      renderProducts(filteredProducts);
      renderSearchResults(filteredProducts, searchInput.value);

      if (filteredProducts.length === 0) {
        message.textContent =
          "검색 결과가 없습니다. 검색 초기화를 눌러 전체 상품을 보세요.";
        message.className = "error-message";
      } else {
        message.textContent = "";
        message.className = "";
      }
    });

    resetButton.addEventListener("click", () => {
      searchInput.value = "";
      message.textContent = "";
      message.className = "";
      searchResults.replaceChildren();
      searchResults.hidden = true;
      searchNoResults.textContent = "";
      searchNoResults.hidden = true;
      renderProducts(originalProducts);
    });

    menuToggle.addEventListener("click", () => {
      if (siteMenu.hidden) {
        closeCart();
        siteMenu.hidden = false;
        menuToggle.setAttribute("aria-expanded", "true");
        menuToggle.setAttribute("aria-label", "메뉴 닫기");
      } else {
        closeMenu();
      }
    });

    cartToggle.addEventListener("click", () => {
      if (cartPanel.hidden) {
        closeMenu();
        cartPanel.hidden = false;
        cartToggle.setAttribute("aria-expanded", "true");
      } else {
        closeCart();
      }
    });

    menuNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    searchToggle.addEventListener("click", () => {
      const opening = searchControls.hidden;
      searchControls.hidden = !opening;
      searchToggle.setAttribute("aria-expanded", String(opening));

      if (opening) {
        searchInput.focus();
      } else {
        resetButton.click();
      }
    });

    siteMenu.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeMenu();
        menuToggle.focus();
      }
    });

    cartPanel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeCart();
        cartToggle.focus();
      }
    });

    document.addEventListener("click", (event) => {
      const clickPath = event.composedPath();

      if (
        !siteMenu.hidden &&
        !siteMenu.contains(event.target) &&
        !menuToggle.contains(event.target)
      ) {
        closeMenu();
      }

      if (
        !cartPanel.hidden &&
        !cartPanel.contains(event.target) &&
        !clickPath.includes(cartPanel) &&
        !cartToggle.contains(event.target)
      ) {
        closeCart();
      }
    });

    detailBackButton.addEventListener("click", () => {
      window.location.hash = "#products";
    });

    detailAddButton.addEventListener("click", () => {
      if (detailQuantity) {
        addProductWithQuantity(
          productDetail.dataset.productId,
          detailQuantity,
        );
      } else {
        update(
          () =>
            addItem(state.cart, productDetail.dataset.productId),
          () =>
            requestAuth("/api/cart/items", {
              method: "POST",
              body: JSON.stringify({
                productId: productDetail.dataset.productId,
                quantity: 1,
              }),
            }),
        );
      }
    });

    window.addEventListener("hashchange", renderProductPage);
    renderCart();
    renderProductPage();
  } catch (error) {
    console.error("상품 데이터를 불러오는 중 오류가 발생했습니다.", error);
    message.textContent = "상품 데이터를 불러오지 못했습니다.";
    message.className = "error-message";
  }
}

async function initialize() {
  renderCart();
  await loadProducts();
  setupOrders();
  setupAuth();
}

initialize();
