import Database from "better-sqlite3";
import bcrypt from "bcryptjs";

const schema = `
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price >= 0),
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
    stock INTEGER NOT NULL DEFAULT 99 CHECK (stock >= 0)
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    user_id INTEGER NOT NULL,
    product_id TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99),
    PRIMARY KEY (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    subtotal INTEGER NOT NULL,
    shipping INTEGER NOT NULL,
    payable INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'received',
    shipping_status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    order_id INTEGER NOT NULL,
    product_id TEXT NOT NULL,
    name TEXT NOT NULL,
    price INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99),
    PRIMARY KEY (order_id, product_id),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS order_shipping (
    order_id INTEGER PRIMARY KEY,
    recipient TEXT NOT NULL,
    phone TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    address TEXT NOT NULL,
    address_detail TEXT NOT NULL,
    delivery_request TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );
`;

export function createDatabase(dbPath) {
  const db = new Database(dbPath);
  db.pragma("foreign_keys = ON");
  db.exec(schema);
  ensureColumn(db, "users", "role", "TEXT NOT NULL DEFAULT 'member'");
  ensureColumn(db, "products", "active", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "products", "stock", "INTEGER NOT NULL DEFAULT 99");
  ensureColumn(
    db,
    "orders",
    "shipping_status",
    "TEXT NOT NULL DEFAULT 'pending'",
  );
  return db;
}

function ensureColumn(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((item) => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export async function ensureInitialAdmin(db, config) {
  const email = String(config.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = String(config.ADMIN_PASSWORD ?? "");
  const name = String(config.ADMIN_NAME ?? "").trim();

  if (!email && !password && !name) {
    return false;
  }

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 8 ||
    !name
  ) {
    throw new Error("ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME 설정이 올바르지 않습니다.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  db.prepare(`
    INSERT INTO users (email, password_hash, name, role)
    VALUES (?, ?, ?, 'admin')
    ON CONFLICT(email) DO UPDATE SET
      password_hash = excluded.password_hash,
      name = excluded.name,
      role = 'admin'
  `).run(email, passwordHash, name);
  return true;
}

export function seedProducts(db) {
  const insert = db.prepare(`
    INSERT INTO products (id, name, price, active, stock)
    VALUES (?, ?, ?, 1, 99)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      price = excluded.price
  `);

  const products = [
    { id: "P01", name: "머그컵", price: 12000 },
    { id: "P02", name: "파우치", price: 18000 },
    { id: "P03", name: "노트", price: 5000 },
  ];

  const seed = db.transaction(() => {
    for (const product of products) {
      insert.run(product.id, product.name, product.price);
    }
  });
  seed();
}
