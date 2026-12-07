import Icon from "../components/Icons";
import PageHead from "../components/PageHead";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, apiFull, waLink } from "../api";
import { METHOD_LABEL, Pagination, Pic, ProductCard, StatusBadge } from "../components/Cards";
import { useAsync } from "../components/useAsync";
import { useCurrency } from "../context/CurrencyContext";
import type { Product, Project } from "../types";

const SCOPE: Record<string, string> = { district: "داخل مديرية المتجر فقط", aden: "كل مديريات عدن" };

export default function ProjectDetail() {
  const { id } = useParams();
  const [sp, setSp] = useSearchParams();
  const page = sp.get("page") ?? "1";
  const { formatExact } = useCurrency();
  const project = useAsync(() => api<Project>(`/projects/${id}`), [id]);
  const products = useAsync(() => apiFull<Product[]>(`/projects/${id}/products?page=${page}`), [id, page]);
  const p = project.data;
  if (project.error) return <p className="empty">{project.error}</p>;
  if (!p) return <p className="empty">جارٍ التحميل…</p>;
  const wa = waLink(p.whatsapp, `مرحبًا، وصلتُ إليكِ عبر منصة عشانك بخصوص متجر «${p.name}»`);
  return (
    <>
      <PageHead back="/browse" backLabel="المتاجر" crumbs={[{ label: "المتاجر", to: "/browse" }, { label: p.name }]} />
      <section className="detail">
        <Pic src={p.image} name={p.name} className="detail-pic" />
        <div>
          <h1>{p.name} {p.status !== "approved" && <StatusBadge s={p.status} />}</h1>
          <p className="muted meta"><Icon name="pin" size={15} />{p.district}، عدن{p.address ? ` — ${p.address}` : ""}{p.category ? ` — ${p.category}` : ""}</p>
          <p className="prose">{p.description}</p>
          <ul className="facts">
            <li><Icon name="truck" size={16} /> الشحن: {SCOPE[p.shipping_scope ?? "aden"]} — {p.shipping_fee ? formatExact(p.shipping_fee, p.currency) : "مجاني"}
              {p.free_shipping_over ? ` (مجاني فوق ${formatExact(p.free_shipping_over, p.currency)})` : ""}</li>
            {p.fast_shipping_fee != null && <li><Icon name="bolt" size={16} /> شحن سريع خلال {p.fast_shipping_hours} ساعة — {formatExact(p.fast_shipping_fee, p.currency)}</li>}
            <li><Icon name="wallet" size={16} /> الدفع: {p.payment_methods?.map((m) => METHOD_LABEL[m]).join("، ")}</li>
          </ul>
          <div className="actions">
            {wa && <a className="btn wa" href={wa} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18} />تواصلي عبر واتساب</a>}
            {p.instagram && <a className="btn ghost" href={`https://instagram.com/${p.instagram.replace("@", "")}`} target="_blank" rel="noreferrer"><Icon name="instagram" size={18} />إنستغرام</a>}
            {p.website && <a className="btn ghost" href={p.website} target="_blank" rel="noreferrer noopener"><Icon name="globe" size={18} />الموقع</a>}
          </div>
          {p.owner && <p className="muted">صاحبة المتجر: {p.owner.name}</p>}
        </div>
      </section>
      <h2>المنتجات</h2>
      {products.data?.data.length === 0 && <p className="empty">لم تضف صاحبة المتجر منتجات بعد.</p>}
      <div className="grid">{products.data?.data.map((x) => <ProductCard key={x.id} p={{ ...x, project: { id: p.id, name: p.name, district: p.district, currency: p.currency, free_shipping: p.free_shipping, free_over: p.free_over, fast_shipping: p.fast_shipping, fast_hours: p.fast_hours } }} />)}</div>
      <Pagination meta={products.data?.meta} onPage={(n) => setSp({ page: String(n) })} />
    </>
  );
}
