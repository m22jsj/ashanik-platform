import { createContext, ReactNode, useCallback, useContext, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icons";

interface Toast { id: number; text: string; kind: "ok" | "err"; link?: { to: string; label: string } }
const Ctx = createContext<(text: string, kind?: "ok" | "err", link?: Toast["link"]) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const id = useRef(0);
  const show = useCallback((text: string, kind: "ok" | "err" = "ok", link?: Toast["link"]) => {
    const n = ++id.current;
    setItems((l) => [...l.slice(-2), { id: n, text, kind, link }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== n)), 4200);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            <Icon name={t.kind === "ok" ? "check" : "close"} size={18} />
            <span>{t.text}</span>
            {t.link && <Link to={t.link.to}>{t.link.label}</Link>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
