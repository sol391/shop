const loginSection = document.querySelector("#admin-login");
const loginForm = document.querySelector("#admin-login-form");
const loginMessage = document.querySelector("#admin-login-message");
const panel = document.querySelector("#admin-panel");
const adminMessage = document.querySelector("#admin-message");
const logoutButton = document.querySelector("#admin-logout");
const productForm = document.querySelector("#product-form");
const productId = document.querySelector("#product-id");
const productName = document.querySelector("#product-name");
const productPrice = document.querySelector("#product-price");
const productStock = document.querySelector("#product-stock");
const productActive = document.querySelector("#product-active");
const productCancel = document.querySelector("#product-form-cancel");
const productTable = document.querySelector("#admin-products");
const orderTable = document.querySelector("#admin-orders");

let editingProductId = null;

function formatPrice(price) {
  return `${price.toLocaleString("ko-KR")}원`;
}

function showMessage(element, text, isError = true) {
  element.textContent = text;
  element.classList.toggle("success", !isError);
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    throw new Error(data.error || `요청에 실패했습니다. (HTTP ${response.status})`);
  }
  return data;
}

function setAdminLoggedIn(isLoggedIn) {
  loginSection.hidden = isLoggedIn;
  panel.hidden = !isLoggedIn;
  if (isLoggedIn) {
    void loadAdminData();
  }
}

async function checkAdmin() {
  try {
    await request("/api/admin/me");
    setAdminLoggedIn(true);
  } catch {
    setAdminLoggedIn(false);
  }
}

function resetProductForm() {
  editingProductId = null;
  productForm.reset();
  productActive.checked = true;
  productId.readOnly = false;
  productCancel.hidden = true;
}

async function loadProducts() {
  const data = await request("/api/admin/products");
  productTable.replaceChildren(
    ...data.products.map((product) => {
      const row = document.createElement("tr");

      const id = document.createElement("td");
      id.textContent = product.id;

      const name = document.createElement("td");
      const nameInput = document.createElement("input");
      nameInput.value = product.name;
      name.append(nameInput);

      const price = document.createElement("td");
      const priceInput = document.createElement("input");
      priceInput.type = "number";
      priceInput.min = "0";
      priceInput.step = "1";
      priceInput.value = String(product.price);
      price.append(priceInput);

      const stock = document.createElement("td");
      const stockInput = document.createElement("input");
      stockInput.type = "number";
      stockInput.min = "0";
      stockInput.step = "1";
      stockInput.value = String(product.stock);
      if (product.stock === 0) {
        stockInput.setAttribute("aria-label", "품절");
        stockInput.title = "품절";
      }
      stock.append(stockInput);

      const status = document.createElement("td");
      const statusButton = document.createElement("button");
      statusButton.type = "button";
      statusButton.textContent = product.active ? "판매 중지" : "판매 재개";
      statusButton.addEventListener("click", async () => {
        try {
          await request(`/api/admin/products/${product.id}/status`, {
            method: "PATCH",
            body: JSON.stringify({ active: !product.active }),
          });
          await loadProducts();
        } catch (error) {
          showMessage(adminMessage, error.message);
        }
      });
      status.append(statusButton);

      const actions = document.createElement("td");
      const saveInfo = document.createElement("button");
      saveInfo.type = "button";
      saveInfo.textContent = "상품 정보 저장";
      saveInfo.addEventListener("click", async () => {
        try {
          await request(`/api/admin/products/${product.id}`, {
            method: "PUT",
            body: JSON.stringify({
              name: nameInput.value,
              price: Number(priceInput.value),
              stock: Number(stockInput.value),
              active: product.active,
            }),
          });
          showMessage(adminMessage, "상품 정보가 수정되었습니다.", false);
          await loadProducts();
        } catch (error) {
          showMessage(adminMessage, error.message);
        }
      });
      const saveStock = document.createElement("button");
      saveStock.type = "button";
      saveStock.textContent = "재고 저장";
      saveStock.addEventListener("click", async () => {
        try {
          await request(`/api/admin/products/${product.id}/stock`, {
            method: "PATCH",
            body: JSON.stringify({ stock: Number(stockInput.value) }),
          });
          showMessage(adminMessage, "재고가 수정되었습니다.", false);
          await loadProducts();
        } catch (error) {
          showMessage(adminMessage, error.message);
        }
      });
      actions.append(saveInfo, saveStock);

      row.append(id, name, price, stock, status, actions);
      return row;
    }),
  );
}

async function loadOrders() {
  const data = await request("/api/admin/orders");
  orderTable.replaceChildren(
    ...data.orders.map((order) => {
      const row = document.createElement("tr");
      const values = [
        `#${order.id}`,
        `${order.userName} (${order.userEmail})`,
        order.items
          .map((item) => `${item.name} ${item.quantity}개`)
          .join(", "),
        formatPrice(order.payable),
        order.shippingInfo
          ? `${order.shippingInfo.recipient} · ${order.shippingInfo.phone} · (${order.shippingInfo.postalCode}) ${order.shippingInfo.address} ${order.shippingInfo.addressDetail}`
          : "배송 정보 없음",
      ];
      for (const value of values) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }

      const orderStatusCell = document.createElement("td");
      const orderStatus = document.createElement("select");
      for (const value of ["received", "preparing", "completed", "cancelled"]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value;
        option.selected = value === order.status;
        orderStatus.append(option);
      }
      orderStatusCell.append(orderStatus);

      const shippingStatusCell = document.createElement("td");
      const shippingStatus = document.createElement("select");
      for (const value of [
        "pending",
        "preparing",
        "shipped",
        "delivered",
        "cancelled",
      ]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value;
        option.selected = value === order.shippingStatus;
        shippingStatus.append(option);
      }
      shippingStatusCell.append(shippingStatus);

      const actions = document.createElement("td");
      const save = document.createElement("button");
      save.type = "button";
      save.textContent = "상태 저장";
      save.addEventListener("click", async () => {
        try {
          await request(`/api/admin/orders/${order.id}/status`, {
            method: "PUT",
            body: JSON.stringify({ status: orderStatus.value }),
          });
          await request(`/api/admin/orders/${order.id}/shipping-status`, {
            method: "PUT",
            body: JSON.stringify({ shippingStatus: shippingStatus.value }),
          });
          showMessage(adminMessage, "주문 상태가 저장되었습니다.", false);
          await loadOrders();
        } catch (error) {
          showMessage(adminMessage, error.message);
        }
      });
      actions.append(save);

      row.append(orderStatusCell, shippingStatusCell, actions);
      return row;
    }),
  );
}

async function loadAdminData() {
  try {
    await Promise.all([loadProducts(), loadOrders()]);
  } catch (error) {
    showMessage(adminMessage, error.message);
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const body = Object.fromEntries(new FormData(loginForm));
    await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
    await request("/api/admin/me");
    setAdminLoggedIn(true);
    showMessage(loginMessage, "");
  } catch (error) {
    showMessage(loginMessage, error.message);
  }
});

logoutButton.addEventListener("click", async () => {
  try {
    await request("/api/auth/logout", { method: "POST" });
    setAdminLoggedIn(false);
  } catch (error) {
    showMessage(adminMessage, error.message);
  }
});

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = {
    id: productId.value,
    name: productName.value,
    price: Number(productPrice.value),
    stock: Number(productStock.value),
    active: productActive.checked,
  };
  try {
    if (editingProductId) {
      await request(`/api/admin/products/${editingProductId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      showMessage(adminMessage, "상품 정보가 수정되었습니다.", false);
    } else {
      await request("/api/admin/products", {
        method: "POST",
        body: JSON.stringify(body),
      });
      showMessage(adminMessage, "상품이 등록되었습니다.", false);
    }
    resetProductForm();
    await loadProducts();
  } catch (error) {
    showMessage(adminMessage, error.message);
  }
});

productCancel.addEventListener("click", resetProductForm);

checkAdmin();
