import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import express from "express";
import jwt from "jsonwebtoken";

const COOKIE_NAME = "session";
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const PUBLIC_HTML_FILES = new Set([
  "/index.html",
  "/products.html",
  "/admin.html",
]);
const PUBLIC_ROOT_FILES = new Set([
  "/products.json",
  "/products-data.js",
  "/app.js",
  "/cart.js",
  "/search.js",
  "/storage.js",
  "/style.css",
  "/admin.css",
  "/admin.js",
]);

function isPublicStaticPath(pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return false;
  }

  if (
    decodedPath.includes("\\") ||
    decodedPath.includes("\0") ||
    decodedPath !== decodedPath.replace(/\/+/g, "/")
  ) {
    return false;
  }

  if (
    decodedPath === "/" ||
    PUBLIC_HTML_FILES.has(decodedPath) ||
    PUBLIC_ROOT_FILES.has(decodedPath)
  ) {
    return true;
  }

  if (decodedPath.startsWith("/images/")) {
    const fileName = decodedPath.slice("/images/".length);
    return (
      fileName.length > 0 &&
      !fileName.includes("/") &&
      /\.(?:png|jpe?g|gif|svg|webp|ico)$/i.test(fileName)
    );
  }

  return false;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidQuantity(quantity) {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 99;
}

function isValidPrice(price) {
  return Number.isInteger(price) && price >= 0;
}

function isValidStock(stock) {
  return Number.isInteger(stock) && stock >= 0;
}

const ORDER_STATUSES = new Set([
  "received",
  "preparing",
  "completed",
  "cancelled",
]);
const SHIPPING_STATUSES = new Set([
  "pending",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
]);

function publicUser(user) {
  return { id: user.id, email: user.email, name: user.name };
}

function setSessionCookie(res, token, secure) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "strict",
    secure,
    maxAge: COOKIE_MAX_AGE,
  });
}

export function createApp({
  db,
  jwtSecret,
  cookieSecure = false,
  staticRoot,
}) {
  if (!db || !jwtSecret) {
    throw new Error("db와 jwtSecret이 필요합니다.");
  }

  const app = express();
  app.use(express.json({ limit: "50kb" }));
  app.use(cookieParser());

  if (staticRoot) {
    const staticMiddleware = express.static(staticRoot);
    app.use((req, res, next) => {
      if (
        req.path === "/api" ||
        req.path.startsWith("/api/")
      ) {
        next();
        return;
      }

      if (!isPublicStaticPath(req.path)) {
        res.status(404).end();
        return;
      }
      staticMiddleware(req, res, next);
    });
  }

  const findUserById = db.prepare(`
    SELECT id, email, name, role
    FROM users
    WHERE id = ?
  `);
  const findUserByEmail = db.prepare(`
    SELECT id, email, password_hash, name, role
    FROM users
    WHERE email = ?
  `);
  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, name)
    VALUES (?, ?, ?)
  `);

  function requireAuth(req, res, next) {
    const token = req.cookies[COOKIE_NAME];
    if (!token) {
      res.status(401).json({ error: "로그인이 필요합니다." });
      return;
    }

    try {
      const payload = jwt.verify(token, jwtSecret);
      const user = findUserById.get(payload.userId);
      if (!user) {
        res.status(401).json({ error: "유효하지 않은 로그인입니다." });
        return;
      }

      req.user = user;
      next();
    } catch {
      res.status(401).json({ error: "유효하지 않은 로그인입니다." });
    }
  }

  function requireAdmin(req, res, next) {
    if (req.user.role !== "admin") {
      res.status(403).json({ error: "관리자 권한이 필요합니다." });
      return;
    }
    next();
  }

  app.post("/api/auth/register", async (req, res) => {
    const email = String(req.body.email ?? "").trim().toLowerCase();
    const password = String(req.body.password ?? "");
    const name = String(req.body.name ?? "").trim();

    if (!isValidEmail(email) || password.length < 8 || name.length === 0) {
      res.status(400).json({
        error: "올바른 이메일, 8자 이상 비밀번호, 이름을 입력하세요.",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    let result;
    try {
      result = insertUser.run(email, passwordHash, name);
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        res.status(409).json({ error: "이미 사용 중인 이메일입니다." });
        return;
      }
      throw error;
    }

    const user = findUserById.get(result.lastInsertRowid);
    const token = jwt.sign({ userId: user.id }, jwtSecret, {
      expiresIn: "7d",
    });
    setSessionCookie(res, token, cookieSecure);
    res.status(201).json({ user: publicUser(user) });
  });

  app.post("/api/auth/login", async (req, res) => {
    const email = String(req.body.email ?? "").trim().toLowerCase();
    const password = String(req.body.password ?? "");
    const user = findUserByEmail.get(email);

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      res.status(401).json({ error: "이메일 또는 비밀번호가 올바르지 않습니다." });
      return;
    }

    const token = jwt.sign({ userId: user.id }, jwtSecret, {
      expiresIn: "7d",
    });
    setSessionCookie(res, token, cookieSecure);
    res.json({ user: publicUser(user) });
  });

  app.post("/api/auth/logout", (_req, res) => {
    res.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      sameSite: "strict",
      secure: cookieSecure,
    });
    res.status(204).end();
  });

  app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({ user: publicUser(req.user) });
  });

  app.get("/api/admin/me", requireAuth, requireAdmin, (req, res) => {
    res.json({ user: publicUser(req.user) });
  });

  app.get("/api/products", (_req, res) => {
    const products = db
      .prepare(`
        SELECT id, name, price, stock
        FROM products
        WHERE active = 1
        ORDER BY id
      `)
      .all();
    res.json({ products });
  });

  app.get("/api/products/:id", (req, res) => {
    const product = db
      .prepare(`
        SELECT id, name, price, stock
        FROM products
        WHERE id = ? AND active = 1
      `)
      .get(req.params.id);
    if (!product) {
      res.status(404).json({ error: "상품을 찾을 수 없습니다." });
      return;
    }
    res.json({ product });
  });

  app.get("/api/cart", requireAuth, (req, res) => {
    const items = db
      .prepare(`
        SELECT c.product_id AS productId, p.name, p.price, c.quantity
        FROM cart_items c
        JOIN products p ON p.id = c.product_id
        WHERE c.user_id = ?
        ORDER BY c.product_id
      `)
      .all(req.user.id);
    res.json({ items });
  });

  app.post("/api/cart/items", requireAuth, (req, res) => {
    const productId = String(req.body.productId ?? "");
    const quantity = req.body.quantity;
    if (!isValidQuantity(quantity)) {
      res.status(400).json({ error: "수량은 1~99 사이의 정수여야 합니다." });
      return;
    }

    const product = db
      .prepare(`
        SELECT id, active, stock
        FROM products
        WHERE id = ?
      `)
      .get(productId);
    if (!product || product.active !== 1) {
      res.status(404).json({ error: "상품을 찾을 수 없습니다." });
      return;
    }

    const current = db
      .prepare(`
        SELECT quantity
        FROM cart_items
        WHERE user_id = ? AND product_id = ?
      `)
      .get(req.user.id, productId);
    const nextQuantity = (current?.quantity ?? 0) + quantity;
    if (!isValidQuantity(nextQuantity) || nextQuantity > product.stock) {
      res.status(400).json({ error: "장바구니 수량은 99개를 넘을 수 없습니다." });
      return;
    }

    db.prepare(`
      INSERT INTO cart_items (user_id, product_id, quantity)
      VALUES (?, ?, ?)
      ON CONFLICT(user_id, product_id)
      DO UPDATE SET quantity = excluded.quantity
    `).run(req.user.id, productId, nextQuantity);
    res.status(201).json({ productId, quantity: nextQuantity });
  });

  app.put("/api/cart/items/:id", requireAuth, (req, res) => {
    const quantity = req.body.quantity;
    if (!isValidQuantity(quantity)) {
      res.status(400).json({ error: "수량은 1~99 사이의 정수여야 합니다." });
      return;
    }

    const product = db.prepare(`
      SELECT active, stock
      FROM products
      WHERE id = ?
    `).get(req.params.id);
    if (!product || product.active !== 1 || quantity > product.stock) {
      res.status(400).json({ error: "상품 재고가 부족합니다." });
      return;
    }

    const result = db.prepare(`
      UPDATE cart_items
      SET quantity = ?
      WHERE user_id = ? AND product_id = ?
    `).run(quantity, req.user.id, req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: "장바구니에 상품이 없습니다." });
      return;
    }
    res.json({ productId: req.params.id, quantity });
  });

  app.delete("/api/cart/items/:id", requireAuth, (req, res) => {
    db.prepare(`
      DELETE FROM cart_items
      WHERE user_id = ? AND product_id = ?
    `).run(req.user.id, req.params.id);
    res.status(204).end();
  });

  app.post("/api/orders", requireAuth, (req, res) => {
    const shippingInfo = req.body.shipping;
    const recipient = String(shippingInfo?.recipient ?? "").trim();
    const phone = String(shippingInfo?.phone ?? "").trim();
    const postalCode = String(shippingInfo?.postalCode ?? "").trim();
    const address = String(shippingInfo?.address ?? "").trim();
    const addressDetail = String(shippingInfo?.addressDetail ?? "").trim();
    const deliveryRequest = String(shippingInfo?.deliveryRequest ?? "").trim();

    if (
      !recipient ||
      !phone ||
      !postalCode ||
      !address ||
      !addressDetail
    ) {
      res.status(400).json({
        error: "받는 사람, 연락처, 우편번호, 기본 주소, 상세 주소를 입력하세요.",
      });
      return;
    }

    const items = db.prepare(`
      SELECT c.product_id AS productId, p.name, p.price, p.stock, c.quantity
      FROM cart_items c
      JOIN products p ON p.id = c.product_id
      WHERE c.user_id = ?
      ORDER BY c.product_id
    `).all(req.user.id);

    if (items.length === 0) {
      res.status(400).json({ error: "장바구니가 비어 있습니다." });
      return;
    }

    const subtotal = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    const shipping = subtotal >= 30000 ? 0 : 3000;
    const payable = subtotal + shipping;

    const createOrder = db.transaction(() => {
      const orderResult = db.prepare(`
        INSERT INTO orders (user_id, subtotal, shipping, payable)
        VALUES (?, ?, ?, ?)
      `).run(req.user.id, subtotal, shipping, payable);
      const insertItem = db.prepare(`
        INSERT INTO order_items (order_id, product_id, name, price, quantity)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const item of items) {
        insertItem.run(
          orderResult.lastInsertRowid,
          item.productId,
          item.name,
          item.price,
          item.quantity,
        );
        const stockResult = db.prepare(`
          UPDATE products
          SET stock = stock - ?
          WHERE id = ? AND active = 1 AND stock >= ?
        `).run(item.quantity, item.productId, item.quantity);
        if (stockResult.changes !== 1) {
          throw new RangeError("상품 재고가 부족합니다.");
        }
      }
      db.prepare(`
        INSERT INTO order_shipping (
          order_id,
          recipient,
          phone,
          postal_code,
          address,
          address_detail,
          delivery_request
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        orderResult.lastInsertRowid,
        recipient,
        phone,
        postalCode,
        address,
        addressDetail,
        deliveryRequest,
      );
      db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(req.user.id);
      return orderResult.lastInsertRowid;
    });

    let orderId;
    try {
      orderId = createOrder();
    } catch (error) {
      if (error instanceof RangeError) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
    res.status(201).json({
      order: {
        id: orderId,
        subtotal,
        shipping,
        payable,
        status: "received",
        shippingStatus: "pending",
        items,
        shippingInfo: {
          recipient,
          phone,
          postalCode,
          address,
          addressDetail,
          deliveryRequest,
        },
      },
    });
  });

  app.get("/api/orders", requireAuth, (req, res) => {
    const orders = db.prepare(`
      SELECT
        id,
        subtotal,
        shipping,
        payable,
        status,
        shipping_status AS shippingStatus,
        created_at AS createdAt
      FROM orders
      WHERE user_id = ?
      ORDER BY id DESC
    `).all(req.user.id);
    res.json({ orders });
  });

  app.get("/api/orders/:id", requireAuth, (req, res) => {
    const order = db.prepare(`
      SELECT
        id,
        subtotal,
        shipping,
        payable,
        status,
        shipping_status AS shippingStatus,
        created_at AS createdAt
      FROM orders
      WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.id);
    if (!order) {
      res.status(404).json({ error: "주문을 찾을 수 없습니다." });
      return;
    }

    const items = db.prepare(`
      SELECT product_id AS productId, name, price, quantity
      FROM order_items
      WHERE order_id = ?
      ORDER BY product_id
    `).all(order.id);
    const shippingInfo = db.prepare(`
      SELECT
        recipient,
        phone,
        postal_code AS postalCode,
        address,
        address_detail AS addressDetail,
        delivery_request AS deliveryRequest
      FROM order_shipping
      WHERE order_id = ?
    `).get(order.id);
    res.json({
      order: { ...order, items, shippingInfo: shippingInfo ?? null },
    });
  });

  app.get("/api/admin/products", requireAuth, requireAdmin, (_req, res) => {
    const products = db.prepare(`
      SELECT id, name, price, active, stock
      FROM products
      ORDER BY id
    `).all();
    res.json({ products });
  });

  app.post("/api/admin/products", requireAuth, requireAdmin, (req, res) => {
    const id = String(req.body.id ?? "").trim();
    const name = String(req.body.name ?? "").trim();
    const price = req.body.price;
    const stock = req.body.stock;
    const active = req.body.active ?? true;

    if (
      !id ||
      !name ||
      !isValidPrice(price) ||
      !isValidStock(stock) ||
      typeof active !== "boolean"
    ) {
      res.status(400).json({
        error: "상품 ID, 이름, 가격, 재고, 판매 상태를 올바르게 입력하세요.",
      });
      return;
    }

    try {
      db.prepare(`
        INSERT INTO products (id, name, price, active, stock)
        VALUES (?, ?, ?, ?, ?)
      `).run(id, name, price, active ? 1 : 0, stock);
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_PRIMARYKEY") {
        res.status(409).json({ error: "이미 사용 중인 상품 ID입니다." });
        return;
      }
      throw error;
    }
    res.status(201).json({
      product: { id, name, price, active, stock },
    });
  });

  app.put("/api/admin/products/:id", requireAuth, requireAdmin, (req, res) => {
    const name = String(req.body.name ?? "").trim();
    const price = req.body.price;
    const stock = req.body.stock;
    const active = req.body.active;

    if (
      !name ||
      !isValidPrice(price) ||
      !isValidStock(stock) ||
      typeof active !== "boolean"
    ) {
      res.status(400).json({
        error: "상품 이름, 가격, 재고, 판매 상태를 올바르게 입력하세요.",
      });
      return;
    }

    const result = db.prepare(`
      UPDATE products
      SET name = ?, price = ?, active = ?, stock = ?
      WHERE id = ?
    `).run(name, price, active ? 1 : 0, stock, req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: "상품을 찾을 수 없습니다." });
      return;
    }
    res.json({
      product: {
        id: req.params.id,
        name,
        price,
        active,
        stock,
      },
    });
  });

  app.patch(
    "/api/admin/products/:id/status",
    requireAuth,
    requireAdmin,
    (req, res) => {
      const active = req.body.active;
      if (typeof active !== "boolean") {
        res.status(400).json({ error: "판매 상태는 true 또는 false여야 합니다." });
        return;
      }
      const result = db.prepare(`
        UPDATE products
        SET active = ?
        WHERE id = ?
      `).run(active ? 1 : 0, req.params.id);
      if (result.changes === 0) {
        res.status(404).json({ error: "상품을 찾을 수 없습니다." });
        return;
      }
      res.json({ productId: req.params.id, active });
    },
  );

  app.patch(
    "/api/admin/products/:id/stock",
    requireAuth,
    requireAdmin,
    (req, res) => {
      const stock = req.body.stock;
      if (!isValidStock(stock)) {
        res.status(400).json({ error: "재고는 0 이상의 정수여야 합니다." });
        return;
      }
      const result = db.prepare(`
        UPDATE products
        SET stock = ?
        WHERE id = ?
      `).run(stock, req.params.id);
      if (result.changes === 0) {
        res.status(404).json({ error: "상품을 찾을 수 없습니다." });
        return;
      }
      res.json({ productId: req.params.id, stock });
    },
  );

  function getAdminOrder(orderId) {
    const order = db.prepare(`
      SELECT
        o.id,
        o.user_id AS userId,
        u.email AS userEmail,
        u.name AS userName,
        o.subtotal,
        o.shipping,
        o.payable,
        o.status,
        o.shipping_status AS shippingStatus,
        o.created_at AS createdAt
      FROM orders o
      JOIN users u ON u.id = o.user_id
      WHERE o.id = ?
    `).get(orderId);
    if (!order) {
      return null;
    }

    const items = db.prepare(`
      SELECT product_id AS productId, name, price, quantity
      FROM order_items
      WHERE order_id = ?
      ORDER BY product_id
    `).all(order.id);
    const shippingInfo = db.prepare(`
      SELECT
        recipient,
        phone,
        postal_code AS postalCode,
        address,
        address_detail AS addressDetail,
        delivery_request AS deliveryRequest
      FROM order_shipping
      WHERE order_id = ?
    `).get(order.id);
    return { ...order, items, shippingInfo: shippingInfo ?? null };
  }

  app.get("/api/admin/orders", requireAuth, requireAdmin, (_req, res) => {
    const orders = db.prepare(`
      SELECT id
      FROM orders
      ORDER BY id DESC
    `).all();
    res.json({ orders: orders.map((item) => getAdminOrder(item.id)) });
  });

  app.get(
    "/api/admin/orders/:id",
    requireAuth,
    requireAdmin,
    (req, res) => {
      const order = getAdminOrder(req.params.id);
      if (!order) {
        res.status(404).json({ error: "주문을 찾을 수 없습니다." });
        return;
      }
      res.json({ order });
    },
  );

  app.put(
    "/api/admin/orders/:id/status",
    requireAuth,
    requireAdmin,
    (req, res) => {
      const status = String(req.body.status ?? "");
      if (!ORDER_STATUSES.has(status)) {
        res.status(400).json({ error: "올바른 주문 상태가 아닙니다." });
        return;
      }
      const result = db.prepare(`
        UPDATE orders
        SET status = ?
        WHERE id = ?
      `).run(status, req.params.id);
      if (result.changes === 0) {
        res.status(404).json({ error: "주문을 찾을 수 없습니다." });
        return;
      }
      res.json({ orderId: Number(req.params.id), status });
    },
  );

  app.put(
    "/api/admin/orders/:id/shipping-status",
    requireAuth,
    requireAdmin,
    (req, res) => {
      const shippingStatus = String(req.body.shippingStatus ?? "");
      if (!SHIPPING_STATUSES.has(shippingStatus)) {
        res.status(400).json({ error: "올바른 배송 상태가 아닙니다." });
        return;
      }
      const result = db.prepare(`
        UPDATE orders
        SET shipping_status = ?
        WHERE id = ?
      `).run(shippingStatus, req.params.id);
      if (result.changes === 0) {
        res.status(404).json({ error: "주문을 찾을 수 없습니다." });
        return;
      }
      res.json({
        orderId: Number(req.params.id),
        shippingStatus,
      });
    },
  );

  app.use((_req, res) => {
    res.status(404).json({ error: "API 경로를 찾을 수 없습니다." });
  });

  app.use((error, _req, res, _next) => {
    console.error("요청 처리 오류:", error.stack || error.name);
    res.status(500).json({ error: "서버 내부 오류가 발생했습니다." });
  });

  return app;
}
