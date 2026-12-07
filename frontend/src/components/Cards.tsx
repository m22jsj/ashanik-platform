import { Link, useNavigate } from "react-router-dom";
import { imgUrl } from "../api";
import { useAuth } from "../context/AuthContext";
import { useCurrency } from "../context/CurrencyContext";
import { useToast } from "../context/ToastContext";
import Icon from "./Icons";
import { useShop } from "../context/ShopContext";
import type { Meta, OrderStatus, PaymentStatus, Product, Project, Status } from "../types";

export function Pic({ src, name, className = "" }: { src?: string | null; name: string; className?: string }) {
  const url = imgUrl(src);
  return url ? <img className={`pic ${className}`} src={url} alt={name} loading="lazy" />
    : <div className={`pic placeholder ${className}`} role="img" aria-label={name}><img src="/brand/mark.png" alt="" /></div>;
}

export const Stars = ({ value, count }: { value: number; count?: number }) => (
  <span className="stars" role="img" aria-label={`التقييم ${value} من 5`}>
    {[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="star" size={15} fill={n <= Math.round(value)} />)}
    {count !== undefined && <small className="muted"> ({count})</small>}
  </span>
);

export function ProjectCard({ p }: { p: Project }) {
  return (
    <Link to={`/projects/${p.id}`} className="card">
      <Pic src={p.image} name={p.name} />
      <div className="card-body">
        <h3>{p.name}{p.is_featured && <span className="tag gold">مميز</span>}</h3>
        <p className="muted meta"><Icon name="pin" size={14} />{p.district}، عدن{p.category ? ` — ${p.category}` : ""}</p>
      </div>
    </Link>
  );
}

export function ShipBadges({ p }: { p?: Product["project"] }) {
  const { formatExact } = useCurrency();
  if (!p) return null;
  const free = p.free_shipping;
  const over = !free && p.free_over;
  if (!free && !over && !p.fast_shipping) return null;
  return (
    <div className="ship-badges">
      {free && <span className="sbadge free"><Icon name="truck" size={13} />شحن مجاني</span>}
      {over ? <span className="sbadge free soft"><Icon name="truck" size={13} />مجاني فوق {formatExact(over, p.currency)}</span> : null}
      {p.fast_shipping && <span className="sbadge fast"><Icon name="bolt" size={13} />شحن سريع{p.fast_hours ? ` · ${p.fast_hours} س` : ""}</span>}
    </div>
  );
}

export function ProductCard({ p }: { p: Product }) {
  const { format } = useCurrency();
  const { user } = useAuth();
  const { favIds, toggleFav } = useShop();
  const nav = useNavigate();
  const toast = useToast();
  const fav = favIds.includes(p.id);
  const off = p.compare_at_price ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;
  return (
    <div className="card product">
      <Link to={`/products/${p.id}`} className="card-link">
        <div className="pic-wrap">
          <Pic src={p.image} name={p.name} />
          {off > 0 && <span className="off-badge">-{off}%</span>}
          {!p.in_stock && <span className="soldout">نفدت الكمية</span>}
        </div>
        <div className="card-body">
          <h3>{p.name}</h3>
          {p.project && <p className="muted">{p.project.name} — {p.project.district}</p>}
          {p.rating_count > 0 && <Stars value={p.rating_avg} count={p.rating_count} />}
          <ShipBadges p={p.project} />
          <p className="price">{format(p.price, p.currency)}{p.compare_at_price && <s className="old">{format(p.compare_at_price, p.currency)}</s>}</p>
        </div>
      </Link>
      <button className={`heart ${fav ? "on" : ""}`} aria-label={fav ? "إزالة من المفضلة" : "إضافة للمفضلة"} aria-pressed={fav}
        onClick={async () => { if (!user) return nav("/login"); const on = await toggleFav(p.id); toast(on ? "أُضيف للمفضلة" : "أُزيل من المفضلة"); }}><Icon name="heart" size={18} /></button>
    </div>
  );
}

export const GridSkeleton = ({ n = 8 }: { n?: number }) => (
  <div className="grid" aria-busy="true" aria-label="جارٍ التحميل">{Array.from({ length: n }, (_, i) => <div key={i} className="card skel"><div className="pic skeleton" /><div className="card-body"><div className="skeleton line1" /><div className="skeleton line2" /></div></div>)}</div>
);

const STATUS_LABEL: Record<Status, string> = { pending: "قيد المراجعة", approved: "معتمد", rejected: "مرفوض" };
export const StatusBadge = ({ s }: { s: Status }) => <span className={`badge ${s}`}>{STATUS_LABEL[s]}</span>;

export const ORDER_LABEL: Record<OrderStatus, string> = { pending: "قيد الانتظار", confirmed: "تم التأكيد", preparing: "قيد التجهيز", shipped: "تم الشحن", delivered: "تم التسليم", cancelled: "ملغي" };
export const PAY_LABEL: Record<PaymentStatus, string> = { unpaid: "غير مدفوع", paid: "مدفوع", refunded: "مُسترجع" };
export const METHOD_LABEL: Record<string, string> = { cod: "الدفع عند الاستلام", bank_transfer: "تحويل بنكي" };
export const OrderBadge = ({ s }: { s: OrderStatus }) => <span className={`badge o-${s}`}>{ORDER_LABEL[s]}</span>;

export function Pagination({ meta, onPage }: { meta?: Meta; onPage: (p: number) => void }) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <nav className="pager" aria-label="التنقل بين الصفحات">
      <button className="btn ghost" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>السابق</button>
      <span>صفحة {meta.page} من {meta.pages}</span>
      <button className="btn ghost" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>التالي</button>
    </nav>
  );
}
