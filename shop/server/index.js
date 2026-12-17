import "dotenv/config";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import {
  createDatabase,
  ensureInitialAdmin,
  seedProducts,
} from "./db.js";

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  throw new Error("JWT_SECRET 환경 변수가 필요합니다.");
}

const dbPath = process.env.DB_PATH || "./data/shop.db";
mkdirSync(dirname(dbPath), { recursive: true });

const db = createDatabase(dbPath);
seedProducts(db);
await ensureInitialAdmin(db, process.env);

const app = createApp({
  db,
  jwtSecret,
  cookieSecure: process.env.NODE_ENV === "production",
  staticRoot: fileURLToPath(new URL("../", import.meta.url)),
});
const port = Number(process.env.PORT || 3000);

const server = app.listen(port, () => {
  console.log(`백엔드 서버: http://localhost:${port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
