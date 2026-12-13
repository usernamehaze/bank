import type { PosSale, Product } from './types';

export const isLowStock = (p: Product) => p.stock <= p.reorderLevel;
export const lowStock = (products: Product[]) => products.filter(isLowStock).sort((a, b) => a.stock / Math.max(1, a.reorderLevel) - b.stock / Math.max(1, b.reorderLevel));
export const inventoryValue = (products: Product[]) => products.reduce((a, p) => a + Math.max(0, p.stock) * p.cost, 0);
export const retailValue = (products: Product[]) => products.reduce((a, p) => a + Math.max(0, p.stock) * p.price, 0);
export const margin = (p: Product) => (p.price > 0 ? (p.price - p.cost) / p.price : 0);

export interface ItemPerformance {
  productId: string;
  name: string;
  qty: number;
  revenue: number;
  profit: number;
}

/** Units sold, revenue and profit per product from POS sales (optionally since a date). */
export function itemPerformance(sales: PosSale[], sinceIso?: string): ItemPerformance[] {
  const m = new Map<string, ItemPerformance>();
  for (const s of sales) {
    if (sinceIso && s.time < sinceIso) continue;
    for (const it of s.items) {
      const r = m.get(it.productId) ?? { productId: it.productId, name: it.name, qty: 0, revenue: 0, profit: 0 };
      r.qty += it.qty;
      r.revenue += it.qty * it.price;
      r.profit += it.qty * (it.price - it.cost);
      m.set(it.productId, r);
    }
  }
  return [...m.values()].sort((a, b) => b.profit - a.profit);
}

/** Average units sold per day over the window → days of stock left. */
export function daysOfStock(p: Product, sales: PosSale[], windowDays = 14, now = Date.now()): number | null {
  const since = new Date(now - windowDays * 86_400_000).toISOString();
  const sold = sales.filter((s) => s.time >= since).flatMap((s) => s.items).filter((i) => i.productId === p.id).reduce((a, i) => a + i.qty, 0);
  if (sold === 0) return null;
  return p.stock / (sold / windowDays);
}

export interface CartLine {
  product: Product;
  qty: number;
}

export const cartTotal = (cart: CartLine[]) => cart.reduce((a, l) => a + l.qty * l.product.price, 0);

/** Lines asking for more than is in stock. */
export const stockProblems = (cart: CartLine[]) => cart.filter((l) => l.qty > l.product.stock);
