import type { Product } from "@/data/products";
import { API } from "@/lib/api";

type ApiProduct = {
  id?: string;
  _id?: string;
  name?: string;
  subtitle?: string;
  description?: string;
  image?: string;
  images?: unknown;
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

function normalizeCategory(category?: string): Product["category"] {
  const value = String(category || "").trim().toLowerCase();
  if (value === "pindi-vantalu" || value === "pindi vantalu") {
    return "pindi-vantalu";
  }
  return "pickles";
}

function normalizeVariants(product: ApiProduct): Product["variants"] {
  const source = Array.isArray(product.variants) && product.variants.length
    ? product.variants
    : Array.isArray(product.prices)
    ? product.prices
    : product.prices && typeof product.prices === "object"
    ? Object.entries(product.prices as Record<string, unknown>).map(([weight, price]) => ({ weight, price }))
    : [];

  return source
    .map((item) => {
      const variant = item as ApiVariant;
      return {
        weight: String(variant.weight || ""),
        price: Number(variant.price || 0),
      };
    })
    .filter((variant) => variant.weight.length > 0 && variant.price > 0);
}

function normalizeProduct(data: ApiProduct): Product {
  const name = String(data.name || "");
  return {
    id: String(data.id || data._id || ""),
    name,
    subtitle: String(data.subtitle || ""),
    description: String(data.description || ""),
    image: String(
      data.image ||
      (Array.isArray(data.images) ? data.images.find((value) => typeof value === "string" && value.trim()) : "") ||
      "/icon-192.png"
    ),
    category: normalizeCategory(data.category),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    variants: normalizeVariants(data),
    isVeg:
      typeof data.isVeg === "boolean"
        ? data.isVeg
        : !["chicken", "mutton", "fish"].some((word) => name.toLowerCase().includes(word)),
    rating: typeof data.rating === "number" ? data.rating : 4.5,
    reviews: typeof data.reviews === "number" ? data.reviews : 0,
  };
}

export async function getProducts(): Promise<Product[]> {
  const response = await fetch(`${API}/products`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Unable to load products");
  }
  const data = await response.json();
  if (!Array.isArray(data)) {
    return [];
  }
  return data
    .map((item) => normalizeProduct(item as ApiProduct))
    .filter((product) => product.id && product.name && product.variants.length > 0);
}

export async function getNewArrivals(): Promise<Product[]> {
  const response = await fetch(`${API}/products/new-arrivals?limit=8`, { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load new arrivals");
  const data = await response.json();
  if (!Array.isArray(data)) return [];
  return data.map((item) => normalizeProduct(item as ApiProduct))
    .filter((product) => product.id && product.name && product.variants.length > 0);
}

export async function getProductsByCategory(category: string): Promise<Product[]> {
  const response = await fetch(
    `${API}/products?category=${encodeURIComponent(category)}`
  );
  if (!response.ok) {
    throw new Error("Unable to load products");
  }
  const data = await response.json();
  if (!Array.isArray(data)) {
    return [];
  }
  return data
    .map((item) => normalizeProduct(item as ApiProduct))
    .filter((product) => product.id && product.name && product.variants.length > 0);
}

function slugifyProductName(name: string): string {
  return name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function getProduct(productId: string): Promise<Product> {
  const response = await fetch(
    `${API}/products/${encodeURIComponent(productId)}`
  );

  if (response.ok) {
    return normalizeProduct((await response.json()) as ApiProduct);
  }

  // Older product cards can still navigate with a readable slug (for example,
  // "amla-pickle"). Resolve that slug against the canonical product list when
  // the backend detail endpoint only accepts its database ID.
  if (response.status === 404) {
    const products = await getProducts();
    const match = products.find(
      (product) =>
        product.id === productId ||
        slugifyProductName(product.name) === productId
    );
    if (match) {
      return match;
    }
  }

  throw new Error("Product not found");
}
