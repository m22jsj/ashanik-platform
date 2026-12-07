import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { api } from "../api";

interface CurCtx {
  currency: string; setCurrency: (c: string) => void; labels: Record<string, string>;
  /** يحوّل السعر إلى عملة العرض المختارة (أو يعرضه بعملته الأصلية إن اخترتِ «عملة المتجر») */
  format: (price: number, from: string) => string;
  formatExact: (price: number, cur: string) => string;
}
const Ctx = createContext<CurCtx>(null!);
export const useCurrency = () => useContext(Ctx);

const SYMBOL: Record<string, string> = { USD: "$", SAR: "ر.س", YER: "ر.ي", AED: "د.إ", EGP: "ج.م", JOD: "د.أ", KWD: "د.ك", QAR: "ر.ق", OMR: "ر.ع", EUR: "€", GBP: "£", TRY: "₺" };
export const ORIGINAL = "ORIGINAL";

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCur] = useState<string>(localStorage.getItem("ashanik_cur") || ORIGINAL);
  const [rates, setRates] = useState<Record<string, number>>({ USD: 1 });
  const [labels, setLabels] = useState<Record<string, string>>({});
  useEffect(() => {
    api<{ rates: Record<string, number>; labels: Record<string, string> }>("/currencies")
      .then((d) => { setRates(d.rates); setLabels(d.labels); }).catch(() => {});
  }, []);
  const setCurrency = (c: string) => { localStorage.setItem("ashanik_cur", c); setCur(c); };
  const num = (v: number, cur: string) => v.toLocaleString("ar-EG", { maximumFractionDigits: ["YER", "JPY"].includes(cur) ? 0 : 2 });
  const formatExact = (price: number, cur: string) => `${num(price, cur)} ${SYMBOL[cur] ?? cur}`;
  const format = (price: number, from: string) => {
    if (currency === ORIGINAL || !rates[from] || !rates[currency]) return formatExact(price, from);
    return formatExact((price / rates[from]) * rates[currency], currency);
  };
  return <Ctx.Provider value={{ currency, setCurrency, labels, format, formatExact }}>{children}</Ctx.Provider>;
}
