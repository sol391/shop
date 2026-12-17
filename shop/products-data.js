export async function loadProductsData(fetcher = fetch) {
  let apiResponse;
  try {
    apiResponse = await fetcher("/api/products");
  } catch {
    apiResponse = null;
  }

  if (apiResponse?.ok) {
    const data = await apiResponse.json();
    if (!data || !Array.isArray(data.products)) {
      throw new Error("상품 데이터 형식이 올바르지 않습니다.");
    }
    return data.products;
  }

  let staticResponse;
  try {
    staticResponse = await fetcher("./products.json");
  } catch {
    throw new Error("상품 데이터를 불러오지 못했습니다.");
  }

  if (!staticResponse.ok) {
    throw new Error(
      `상품 데이터를 불러오지 못했습니다. (HTTP ${staticResponse.status})`,
    );
  }

  const products = await staticResponse.json();
  if (!Array.isArray(products)) {
    throw new Error("상품 데이터 형식이 올바르지 않습니다.");
  }
  return products;
}
