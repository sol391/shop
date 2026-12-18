import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { createApp } from "../server/app.js";
import { createDatabase } from "../server/db.js";

function createStaticTestApp() {
  const staticRoot = mkdtempSync(join(tmpdir(), "baram-static-test-"));
  const files = [
    "index.html",
    "products.html",
    "admin.html",
    "style.css",
    "app.js",
    "products-data.js",
    "products.json",
  ];
  const sensitiveFiles = [
    ".env",
    ".env.local",
    "data/shop.db",
    "server/app.js",
    "tests/server.test.mjs",
    "node_modules/example/index.js",
    ".git/config",
    ".github/workflows/ci.yml",
    "package.json",
    "package-lock.json",
  ];

  for (const file of [...files, ...sensitiveFiles]) {
    const path = join(staticRoot, file);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, file === "products.json" ? "[]" : file);
  }

  mkdirSync(join(staticRoot, "images"), { recursive: true });
  writeFileSync(join(staticRoot, "images", "mug_photo.png"), "image");

  const db = createDatabase(":memory:");
  const app = createApp({
    db,
    jwtSecret: "test-secret",
    staticRoot,
  });

  return {
    app,
    db,
    cleanup() {
      db.close();
      rmSync(staticRoot, { recursive: true, force: true });
    },
  };
}

test("프론트엔드 정적 파일은 계속 제공한다", async () => {
  const { app, cleanup } = createStaticTestApp();
  try {
    for (const path of [
      "/",
      "/index.html",
      "/products.html",
      "/admin.html",
      "/style.css",
      "/app.js",
      "/products-data.js",
      "/products.json",
      "/images/mug_photo.png",
    ]) {
      const response = await request(app).get(path);
      assert.equal(response.status, 200, path);
    }
  } finally {
    cleanup();
  }
});

test("민감한 프로젝트 파일과 폴더는 HTTP로 접근할 수 없다", async () => {
  const { app, cleanup } = createStaticTestApp();
  try {
    for (const path of [
      "/data/shop.db",
      "/server/app.js",
      "/api/%2e%2e/server/app.js",
      "/.env",
      "/.env.local",
      "/node_modules/example/index.js",
      "/tests/server.test.mjs",
      "/.git/config",
      "/.github/workflows/ci.yml",
      "/package.json",
      "/package-lock.json",
    ]) {
      const response = await request(app).get(path);
      assert.ok([403, 404].includes(response.status), path);
    }
  } finally {
    cleanup();
  }
});
