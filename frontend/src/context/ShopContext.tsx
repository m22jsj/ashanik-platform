import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "./AuthContext";
import type { CartLine } from "../types";

interface ShopCtx {
  cartCount: number; favIds: number[];
  refreshCart: () => void;
  addToCart: (productId: number, qty?: number) => Promise<void>;
  toggleFav: (productId: number) => Promise<boolean>;
}
const Ctx = createContext<ShopCtx>(null!);
export const useShop = () => useContext(Ctx);

export function ShopProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [cartCount, setCartCount] = useState(0);
  const [favIds, setFavIds] = useState<number[]>([]);

  const refreshCart = useCallback(() => {
    if (!user) return setCartCount(0);
    api<CartLine[]>("/cart").then((l) => setCartCount(l.reduce((s, x) => s + x.quantity, 0))).catch(() => {});
  }, [user]);

  useEffect(() => {
    refreshCart();
    if (user) api<number[]>("/favorites/ids").then(setFavIds).catch(() => {}); else setFavIds([]);
  }, [user, refreshCart]);

  const addToCart = async (productId: number, qty = 1) => {
    await api("/cart", { method: "POST", json: { product_id: productId, quantity: qty } });
    refreshCart();
  };
  const toggleFav = async (productId: number) => {
    const r = await api<{ favorite: boolean }>(`/favorites/${productId}`, { method: "POST" });
    setFavIds((ids) => (r.favorite ? [...ids, productId] : ids.filter((i) => i !== productId)));
    return r.favorite;
  };
  return <Ctx.Provider value={{ cartCount, favIds, refreshCart, addToCart, toggleFav }}>{children}</Ctx.Provider>;
}
