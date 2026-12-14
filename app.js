const productList = document.querySelector("#product-list");

const productImages = {
  P01: "images/mug_photo.png",
  P02: "images/pouch_photo.png",
  P03: "images/note_photo.png",
};

function formatPrice(price) {
  return `${price.toLocaleString("ko-KR")}원`;
}

function createProductCard(product) {
  const article = document.createElement("article");
  article.className = "product-card";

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

  image.append(photo, number);
  info.append(name, price);
  article.append(image, info);

  return article;
}

async function loadProducts() {
  try {
    const response = await fetch("./products.json");
    if (!response.ok) {
      throw new Error(`상품 목록을 불러오지 못했습니다. (${response.status})`);
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      throw new Error("상품 목록 형식이 올바르지 않습니다.");
    }

    productList.replaceChildren(...products.map(createProductCard));
  } catch (error) {
    console.error("상품 목록을 불러오는 중 오류가 발생했습니다.", error);
    const message = document.createElement("p");
    message.className = "error-message";
    message.textContent = "상품을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.";
    productList.replaceChildren(message);
  }
}

loadProducts();
