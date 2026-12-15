const productList = document.querySelector("#products");
const message = document.querySelector("#message");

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

  image.append(photo, number);
  info.append(name, price, button);
  card.append(image, info);

  return card;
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

    if (validProducts.length === 0) {
      message.textContent = "등록된 상품이 없습니다.";
      return;
    }

    productList.replaceChildren(...validProducts.map(createProductCard));
  } catch (error) {
    console.error("상품 데이터를 불러오는 중 오류가 발생했습니다.", error);
    message.textContent = "상품 데이터를 불러오지 못했습니다.";
    message.className = "error-message";
  }
}

loadProducts();
