export interface CartItem {
  name: string;
  weight: string;
  qty: number;
  price: number;
  total: number;
  image: string;
}

export function getCart(): CartItem[] {
  try {
    return JSON.parse(localStorage.getItem("cart") || "[]");
  } catch {
    return [];
  }
}

export function saveCart(cart: CartItem[]) {
  localStorage.setItem("cart", JSON.stringify(cart));
}

export function addToCart(item: Omit<CartItem, "total">) {
  const cart = getCart();
  const existing = cart.find(c => c.name === item.name && c.weight === item.weight);
  if (existing) {
    existing.qty += item.qty;
    existing.total = existing.qty * existing.price;
  } else {
    cart.push({ ...item, total: item.qty * item.price });
  }
  saveCart(cart);
  return cart;
}

export function removeFromCart(index: number) {
  const cart = getCart();
  cart.splice(index, 1);
  saveCart(cart);
  return cart;
}

export function getCartCount(): number {
  return getCart().reduce((sum, item) => sum + item.qty, 0);
}

export function getCartTotal(): number {
  return getCart().reduce((sum, item) => sum + item.total, 0);
}
