import { filterProducts } from "./search.js";
import { addItem, removeItem, setQuantity, summarize } from "./cart.js";
import { loadCart, saveCart } from "./storage.js";

const productList = document.querySelector("#products");
const message = document.querySelector("#message");
const count = document.querySelector("#count");
const searchInput = document.querySelector("#search");
const resetButton = document.querySelector("#reset");
const cartList = document.querySelector("#cart");
const summary = document.querySelector("#summary");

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

function createProductCard(product) {
  const card = document.createElement("li");
  card.className = "product-card";

  const image = document.createElement("div");
  image.className = "product-image";

  const photo = document.createElement("img");
  photo.className = "product-photo";
  photo.src = productImages[product.id];
  photo.alt = `${product.name} 상품 사진`;
  photo.loading = "lazy";

  const number = document.createElement("span");
  number.className = "product-number";
  number.textContent = product.id;

  const info = document.createElement("div");
  info.className = "product-info";

  const name = document.createElement("h3");
  name.className = "product-name";
  name.textContent = product.name;

  const price = document.createElement("p");
  price.className = "product-price";
  price.textContent = formatPrice(product.price);

  const button = document.createElement("button");
  button.className = "product-action";
  button.type = "button";
  button.textContent = `${product.name} 담기`;
  button.addEventListener("click", () => {
    update(() => addItem(state.cart, product.id));
  });

  image.append(photo, number);
  info.append(name, price, button);
  card.append(image, info);

  return card;
}

function renderProducts(products) {
  productList.replaceChildren(...products.map(createProductCard));
  count.textContent = `상품 ${products.length}개`;
}

function createCartItem(item) {
  const product = state.products.find(
    (currentProduct) => currentProduct.id === item.productId,
  );
  const row = document.createElement("li");

  const description = document.createElement("span");
  description.textContent = `${product.name} - ${formatPrice(product.price)}`;

  const quantityLabel = document.createElement("label");
  const quantityInput = document.createElement("input");
  quantityInput.id = `cart-quantity-${product.id}`;
  quantityInput.type = "number";
  quantityInput.min = "1";
  quantityInput.max = "99";
  quantityInput.step = "1";
  quantityInput.value = item.quantity;
  quantityLabel.htmlFor = quantityInput.id;
  quantityLabel.textContent = `${product.name} 수량`;
  quantityInput.addEventListener("change", () => {
    update(() => {
      item.quantity = parseInt(quantityInput.value, 10);
      return state.cart;
    });
  });

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.textContent = `${product.name} 삭제`;
  removeButton.addEventListener("click", () => {
    update(() => removeItem(state.cart, item.productId));
  });

  row.append(description, quantityLabel, quantityInput, removeButton);
  return row;
}

function renderCart() {
  const totals = summarize(state.cart, state.products);
  summary.textContent = `소계 ${formatPrice(totals.subtotal)} · 배송비 ${formatPrice(totals.shipping)} · 합계 ${formatPrice(totals.payable)}`;

  if (state.cart.length === 0) {
    const emptyMessage = document.createElement("li");
    emptyMessage.textContent = "장바구니가 비어 있습니다.";
    cartList.replaceChildren(emptyMessage);
    return;
  }

  cartList.replaceChildren(...state.cart.map(createCartItem));
}

function update(change) {
  try {
    state.cart = change();
  } catch (error) {
    renderCart();
    message.textContent = `${error.message} (1~99 사이의 정수만 입력할 수 있습니다)`;
    message.className = "error-message";
    return;
  }

  saveCart(localStorage, state.cart);
  renderCart();
  message.textContent = "";
  message.className = "";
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
      renderProducts(originalProducts);
    });

    renderCart();
  } catch (error) {
    console.error("상품 데이터를 불러오는 중 오류가 발생했습니다.", error);
    message.textContent = "상품 데이터를 불러오지 못했습니다.";
    message.className = "error-message";
  }
}

renderCart();
loadProducts();
