import type { Product } from "@/data/products";

const API_URL = String(
  import.meta.env.VITE_API_URL || ""
).replace(/\/$/, "");

type ApiProduct = {
  id?: string;
  _id?: string;
  name?: string;
  subtitle?: string;
  description?: string;
  image?: string;
  category?: string;
  tags?: unknown;
  variants?: unknown;
  prices?: unknown;
  isVeg?: boolean;
  rating?: number;
  reviews?: number;
};

type ApiVariant = {
  weight?: string;
  price?: number;
};

function normalizeCategory(
  category?: string
): Product["category"] {
  const value = String(category || "")
    .trim()
    .toLowerCase();

  if (
    value === "pindi-vantalu" ||
    value === "pindi vantalu"
  ) {
    return "pindi-vantalu";
  }

  return "pickles";
}

function normalizeVariants(
  product: ApiProduct
): Product["variants"] {
  const source = Array.isArray(product.variants)
    ? product.variants
    : Array.isArray(product.prices)
    ? product.prices
    : [];

  return source
    .map((item) => {
      const variant = item as ApiVariant;

      return {
        weight: String(variant.weight || ""),
        price: Number(variant.price || 0),
      };
    })
    .filter(
      (variant) =>
        variant.weight.length > 0 &&
        variant.price > 0
    );
}

function normalizeProduct(
  data: ApiProduct
): Product {
  const name = String(data.name || "");

  return {
    id: String(data.id || data._id || ""),
    name,
    subtitle: String(data.subtitle || ""),
    description: String(data.description || ""),
    image: String(
      data.image || "/icon-192.png"
    ),

    category: normalizeCategory(
      data.category
    ),

    tags: Array.isArray(data.tags)
      ? data.tags.map(String)
      : [],

    variants: normalizeVariants(data),

    isVeg:
      typeof data.isVeg === "boolean"
        ? data.isVeg
        : !["chicken", "mutton", "fish"].some(
            (word) =>
              name
                .toLowerCase()
                .includes(word)
          ),

    rating:
      typeof data.rating === "number"
        ? data.rating
        : 4.5,

    reviews:
      typeof data.reviews === "number"
        ? data.reviews
        : 0,
  };
}

export async function getProducts(): Promise<Product[]> {
  const response = await fetch(
    `${API_URL}/products`
  );

  if (!response.ok) {
    throw new Error("Unable to load products");
  }

  const data = await response.json();

  if (!Array.isArray(data)) {
    return [];
  }

  return data
    .map((item) =>
      normalizeProduct(item as ApiProduct)
    )
    .filter(
      (product) =>
        product.id &&
        product.name &&
        product.variants.length > 0
    );
}

export async function getProductsByCategory(
  category: string
): Promise<Product[]> {
  const response = await fetch(
    `${API_URL}/products?category=${encodeURIComponent(
      category
    )}`
  );

  if (!response.ok) {
    throw new Error("Unable to load products");
  }

  const data = await response.json();

  if (!Array.isArray(data)) {
    return [];
  }

  return data
    .map((item) =>
      normalizeProduct(item as ApiProduct)
    )
    .filter(
      (product) =>
        product.id &&
        product.name &&
        product.variants.length > 0
    );
}

export async function getProduct(
  productId: string
): Promise<Product> {
  const response = await fetch(
    `${API_URL}/products/${encodeURIComponent(
      productId
    )}`
  );

  if (!response.ok) {
    throw new Error("Product not found");
  }

  const data = await response.json();

  return normalizeProduct(
    data as ApiProduct
  );
}