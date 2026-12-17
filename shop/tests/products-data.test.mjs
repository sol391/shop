import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadProductsData } from "../products-data.js";

function response(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

test("API가 없으면 정적 products.json을 사용한다", async () => {
  const requests = [];
  const products = JSON.parse(
    await readFile(new URL("../products.json", import.meta.url), "utf8"),
  );
  const fetcher = async (path) => {
    requests.push(path);
    return path === "/api/products"
      ? response(404, {})
      : response(200, products);
  };

  assert.deepEqual(await loadProductsData(fetcher), products);
  assert.deepEqual(requests, ["/api/products", "./products.json"]);
});

test("API 응답이 있으면 API 상품 배열을 사용한다", async () => {
  const products = [{ id: "P01", name: "머그컵", price: 12000 }];
  const fetcher = async (path) =>
    path === "/api/products"
      ? response(200, { products })
      : response(404, {});

  assert.deepEqual(await loadProductsData(fetcher), products);
});
