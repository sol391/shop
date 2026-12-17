import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../server/app.js";
import {
  createDatabase,
  ensureInitialAdmin,
  seedProducts,
} from "../server/db.js";

function createTestApp() {
  const db = createDatabase(":memory:");
  seedProducts(db);
  const app = createApp({
    db,
    jwtSecret: "test-secret",
    cookieSecure: false,
  });
  return { app, db };
}

const shipping = {
  recipient: "홍길동",
  phone: "010-1234-5678",
  postalCode: "01234",
  address: "서울시 강남구",
  addressDetail: "101호",
  deliveryRequest: "문 앞에 놓아 주세요",
};

test("회원가입 후 로그인 상태를 확인한다", async () => {
  const { app, db } = createTestApp();
  const agent = request.agent(app);

  const registered = await agent.post("/api/auth/register").send({
    email: "shop@example.com",
    password: "password123",
    name: "바람",
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.body.user.email, "shop@example.com");

  const me = await agent.get("/api/auth/me");
  assert.equal(me.status, 200);
  assert.equal(me.body.user.name, "바람");

  await agent.post("/api/auth/logout");
  const loggedOut = await agent.get("/api/auth/me");
  assert.equal(loggedOut.status, 401);

  const login = await agent.post("/api/auth/login").send({
    email: "shop@example.com",
    password: "password123",
  });
  assert.equal(login.status, 200);

  const wrongLogin = await request(app).post("/api/auth/login").send({
    email: "shop@example.com",
    password: "wrong-password",
  });
  assert.equal(wrongLogin.status, 401);
  db.close();
});

test("장바구니를 주문하면 서버 가격으로 합계를 계산한다", async () => {
  const { app, db } = createTestApp();
  const agent = request.agent(app);

  await agent.post("/api/auth/register").send({
    email: "order@example.com",
    password: "password123",
    name: "주문자",
  });
  const cartResult = await agent.post("/api/cart/items").send({
    productId: "P01",
    quantity: 2,
  });
  assert.equal(cartResult.status, 201);

  const cart = await agent.get("/api/cart");
  assert.equal(cart.status, 200);
  assert.deepEqual(cart.body.items, [
    { productId: "P01", name: "머그컵", price: 12000, quantity: 2 },
  ]);

  const checkout = await agent.post("/api/orders").send({ shipping });
  assert.equal(checkout.status, 201);
  assert.equal(checkout.body.order.subtotal, 24000);
  assert.equal(checkout.body.order.shipping, 3000);
  assert.equal(checkout.body.order.payable, 27000);

  const emptyCart = await agent.get("/api/cart");
  assert.deepEqual(emptyCart.body.items, []);

  const orders = await agent.get("/api/orders");
  assert.equal(orders.status, 200);
  assert.equal(orders.body.orders.length, 1);
  assert.equal(orders.body.orders[0].status, "received");

  const orderDetail = await agent.get(
    `/api/orders/${checkout.body.order.id}`,
  );
  assert.equal(orderDetail.status, 200);
  assert.equal(orderDetail.body.order.status, "received");
  assert.deepEqual(orderDetail.body.order.shippingInfo, shipping);
  assert.deepEqual(orderDetail.body.order.items, [
    {
      productId: "P01",
      name: "머그컵",
      price: 12000,
      quantity: 2,
    },
  ]);
  db.close();
});

test("로그인한 사용자의 장바구니 수량 변경과 삭제를 저장한다", async () => {
  const { app, db } = createTestApp();
  const agent = request.agent(app);

  await agent.post("/api/auth/register").send({
    email: "cart@example.com",
    password: "password123",
    name: "장바구니",
  });
  await agent.post("/api/cart/items").send({
    productId: "P01",
    quantity: 2,
  });

  const updated = await agent.put("/api/cart/items/P01").send({
    quantity: 4,
  });
  assert.equal(updated.status, 200);

  await agent.post("/api/auth/logout");
  const relogin = await agent.post("/api/auth/login").send({
    email: "cart@example.com",
    password: "password123",
  });
  assert.equal(relogin.status, 200);

  const cart = await agent.get("/api/cart");
  assert.deepEqual(cart.body.items, [
    { productId: "P01", name: "머그컵", price: 12000, quantity: 4 },
  ]);

  const deleted = await agent.delete("/api/cart/items/P01");
  assert.equal(deleted.status, 204);
  assert.deepEqual((await agent.get("/api/cart")).body.items, []);

  db.close();
});

test("빈 장바구니는 주문할 수 없고 주문을 만들지 않는다", async () => {
  const { app, db } = createTestApp();
  const agent = request.agent(app);

  await agent.post("/api/auth/register").send({
    email: "empty@example.com",
    password: "password123",
    name: "빈장바구니",
  });

  const checkout = await agent.post("/api/orders").send({ shipping });
  assert.equal(checkout.status, 400);
  assert.equal(checkout.body.error, "장바구니가 비어 있습니다.");

  const orders = await agent.get("/api/orders");
  assert.deepEqual(orders.body.orders, []);
  db.close();
});

test("필수 배송 정보가 없으면 주문을 만들지 않는다", async () => {
  const { app, db } = createTestApp();
  const agent = request.agent(app);

  await agent.post("/api/auth/register").send({
    email: "shipping@example.com",
    password: "password123",
    name: "배송지",
  });
  await agent.post("/api/cart/items").send({
    productId: "P01",
    quantity: 1,
  });

  const checkout = await agent.post("/api/orders").send({
    shipping: { ...shipping, addressDetail: "" },
  });
  assert.equal(checkout.status, 400);
  assert.equal((await agent.get("/api/orders")).body.orders.length, 0);
  assert.equal(
    db.prepare("SELECT stock FROM products WHERE id = 'P01'").get().stock,
    99,
  );
  db.close();
});

test("재고보다 많은 수량은 장바구니에 담을 수 없다", async () => {
  const { app, db } = createTestApp();
  const agent = request.agent(app);

  db.prepare("UPDATE products SET stock = 1 WHERE id = 'P01'").run();
  await agent.post("/api/auth/register").send({
    email: "stock@example.com",
    password: "password123",
    name: "재고",
  });

  const cart = await agent.post("/api/cart/items").send({
    productId: "P01",
    quantity: 2,
  });
  assert.equal(cart.status, 400);
  assert.deepEqual((await agent.get("/api/cart")).body.items, []);
  db.close();
});

test("품절 상품은 장바구니에 담을 수 없다", async () => {
  const { app, db } = createTestApp();
  const agent = request.agent(app);

  db.prepare("UPDATE products SET stock = 0 WHERE id = 'P01'").run();
  await agent.post("/api/auth/register").send({
    email: "sold-out@example.com",
    password: "password123",
    name: "품절",
  });

  const cart = await agent.post("/api/cart/items").send({
    productId: "P01",
    quantity: 1,
  });
  assert.equal(cart.status, 400);

  const products = await request(app).get("/api/products");
  assert.equal(
    products.body.products.find((item) => item.id === "P01").stock,
    0,
  );
  db.close();
});

test("동시 주문은 재고를 한 번만 차감하고 음수가 되지 않는다", async () => {
  const { app, db } = createTestApp();
  const first = request.agent(app);
  const second = request.agent(app);

  db.prepare("UPDATE products SET stock = 1 WHERE id = 'P01'").run();
  await Promise.all([
    first.post("/api/auth/register").send({
      email: "first@example.com",
      password: "password123",
      name: "첫주문",
    }),
    second.post("/api/auth/register").send({
      email: "second@example.com",
      password: "password123",
      name: "둘째주문",
    }),
  ]);
  await Promise.all([
    first.post("/api/cart/items").send({
      productId: "P01",
      quantity: 1,
    }),
    second.post("/api/cart/items").send({
      productId: "P01",
      quantity: 1,
    }),
  ]);

  const responses = await Promise.all([
    first.post("/api/orders").send({ shipping }),
    second.post("/api/orders").send({ shipping }),
  ]);
  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [201, 400],
  );
  assert.equal(
    db.prepare("SELECT stock FROM products WHERE id = 'P01'").get().stock,
    0,
  );
  assert.equal(
    db.prepare("SELECT COUNT(*) AS count FROM orders").get().count,
    1,
  );
  db.close();
});

test("다른 회원은 주문 배송 정보를 조회할 수 없다", async () => {
  const { app, db } = createTestApp();
  const owner = request.agent(app);
  const other = request.agent(app);

  await owner.post("/api/auth/register").send({
    email: "owner@example.com",
    password: "password123",
    name: "주문자",
  });
  await owner.post("/api/cart/items").send({
    productId: "P01",
    quantity: 1,
  });
  const checkout = await owner.post("/api/orders").send({ shipping });

  await other.post("/api/auth/register").send({
    email: "other@example.com",
    password: "password123",
    name: "다른회원",
  });
  const detail = await other.get(`/api/orders/${checkout.body.order.id}`);
  assert.equal(detail.status, 404);
  db.close();
});

test("배송 정보가 없는 이전 주문은 배송지 없음으로 반환한다", async () => {
  const { app, db } = createTestApp();
  const agent = request.agent(app);

  await agent.post("/api/auth/register").send({
    email: "legacy@example.com",
    password: "password123",
    name: "이전주문",
  });
  await agent.post("/api/cart/items").send({
    productId: "P01",
    quantity: 1,
  });
  const checkout = await agent.post("/api/orders").send({ shipping });
  db.prepare("DELETE FROM order_shipping WHERE order_id = ?").run(
    checkout.body.order.id,
  );

  const detail = await agent.get(`/api/orders/${checkout.body.order.id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.order.shippingInfo, null);
  db.close();
});

test("환경 변수 관리자 생성과 공개 회원가입 권한 분리를 확인한다", async () => {
  const { app, db } = createTestApp();
  const admin = request.agent(app);
  const member = request.agent(app);

  await ensureInitialAdmin(db, {
    ADMIN_EMAIL: "admin@example.com",
    ADMIN_PASSWORD: "admin123456",
    ADMIN_NAME: "관리자",
  });
  const adminLogin = await admin.post("/api/auth/login").send({
    email: "admin@example.com",
    password: "admin123456",
  });
  assert.equal(adminLogin.status, 200);
  assert.equal((await admin.get("/api/admin/me")).status, 200);

  await member.post("/api/auth/register").send({
    email: "member@example.com",
    password: "password123",
    name: "일반회원",
  });
  assert.equal((await member.get("/api/admin/me")).status, 403);
  db.close();
});

test("관리자는 상품 등록, 수정, 판매 상태와 재고를 관리한다", async () => {
  const { app, db } = createTestApp();
  const admin = request.agent(app);

  await ensureInitialAdmin(db, {
    ADMIN_EMAIL: "admin@example.com",
    ADMIN_PASSWORD: "admin123456",
    ADMIN_NAME: "관리자",
  });
  await admin.post("/api/auth/login").send({
    email: "admin@example.com",
    password: "admin123456",
  });

  const created = await admin.post("/api/admin/products").send({
    id: "P04",
    name: "에코백",
    price: 15000,
    stock: 10,
    active: true,
  });
  assert.equal(created.status, 201);

  const updated = await admin.put("/api/admin/products/P04").send({
    name: "에코백 대",
    price: 16000,
    stock: 8,
    active: true,
  });
  assert.equal(updated.status, 200);

  const stopped = await admin
    .patch("/api/admin/products/P04/status")
    .send({ active: false });
  assert.equal(stopped.status, 200);
  assert.equal((await request(app).get("/api/products/P04")).status, 404);

  const stock = await admin
    .patch("/api/admin/products/P04/stock")
    .send({ stock: 5 });
  assert.equal(stock.status, 200);

  const products = await admin.get("/api/admin/products");
  assert.equal(products.status, 200);
  assert.deepEqual(
    products.body.products.find((item) => item.id === "P04"),
    {
      id: "P04",
      name: "에코백 대",
      price: 16000,
      active: 0,
      stock: 5,
    },
  );
  db.close();
});

test("관리자는 전체 주문과 주문·배송 상태를 관리한다", async () => {
  const { app, db } = createTestApp();
  const member = request.agent(app);
  const admin = request.agent(app);

  await member.post("/api/auth/register").send({
    email: "order-member@example.com",
    password: "password123",
    name: "주문회원",
  });
  await member.post("/api/cart/items").send({
    productId: "P01",
    quantity: 1,
  });
  const checkout = await member.post("/api/orders").send({ shipping });

  await ensureInitialAdmin(db, {
    ADMIN_EMAIL: "admin@example.com",
    ADMIN_PASSWORD: "admin123456",
    ADMIN_NAME: "관리자",
  });
  await admin.post("/api/auth/login").send({
    email: "admin@example.com",
    password: "admin123456",
  });

  const orders = await admin.get("/api/admin/orders");
  assert.equal(orders.status, 200);
  assert.equal(orders.body.orders.length, 1);
  assert.equal(orders.body.orders[0].shippingInfo.recipient, shipping.recipient);

  const status = await admin
    .put(`/api/admin/orders/${checkout.body.order.id}/status`)
    .send({ status: "preparing" });
  assert.equal(status.status, 200);

  const shippingStatus = await admin
    .put(`/api/admin/orders/${checkout.body.order.id}/shipping-status`)
    .send({ shippingStatus: "shipped" });
  assert.equal(shippingStatus.status, 200);

  const detail = await admin.get(
    `/api/admin/orders/${checkout.body.order.id}`,
  );
  assert.equal(detail.body.order.status, "preparing");
  assert.equal(detail.body.order.shippingStatus, "shipped");

  const products = await admin.get("/api/admin/products");
  const orderedProduct = products.body.products.find(
    (item) => item.id === "P01",
  );
  assert.equal(orderedProduct.stock, 98);
  db.close();
});
