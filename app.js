import { filterProducts } from "./search.js";
import {
  addItem,
  decreaseItem,
  removeItem,
  setQuantity,
  summarize,
} from "./cart.js";
import { loadCart, saveCart } from "./storage.js";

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
let detailQuantity;

const state = {
  cart: [],
  products: [],
};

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
  const added = update(() =>
    addItem(state.cart, productId, Number(quantityInput.value)),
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

  const button = document.createElement("button");
  button.className = "product-action";
  button.type = "button";
  button.textContent = "담기";
  button.setAttribute("aria-label", `${product.name} 담기`);
  button.addEventListener("click", () => {
    if (quantityControl) {
      addProductWithQuantity(product.id, quantityControl.input);
    } else {
      update(() => addItem(state.cart, product.id));
    }
  });

  const action = document.createElement("div");
  action.className = "product-action-row";
  if (quantityControl) {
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
  if (detailQuantityControl) {
    const quantityControl = createQuantityControl(
      "detail-quantity",
      product.name,
    );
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
    update(() =>
      setQuantity(
        state.cart,
        item.productId,
        Number(quantityControl.input.value),
      ),
    );
  });

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.textContent = "삭제";
  removeButton.setAttribute("aria-label", `${product.name} 삭제`);
  removeButton.addEventListener("click", () => {
    update(() => removeItem(state.cart, item.productId));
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
  const updated = update(() =>
    amount < 0
      ? decreaseItem(state.cart, productId)
      : setQuantity(state.cart, productId, quantity),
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

function update(change) {
  try {
    state.cart = change();
  } catch (error) {
    renderCart();
    message.textContent = `${error.message} (1~99 사이의 정수만 입력할 수 있습니다)`;
    message.classList.add("error-message");
    return false;
  }

  saveCart(localStorage, state.cart);
  renderCart();
  message.textContent = "";
  message.classList.remove("error-message");
  return true;
}

async function loadProducts() {
  try {
    const response = await fetch("./products.json");
    if (!response.ok) {
      message.textContent = `상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`;
      message.className = "error-message";
      return;
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      message.textContent = "상품 데이터 형식이 올바르지 않습니다.";
      message.className = "error-message";
      return;
    }

    const validProducts = products.filter(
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
        update(() =>
          addItem(state.cart, productDetail.dataset.productId),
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

renderCart();
loadProducts();
