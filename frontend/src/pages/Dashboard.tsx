import Icon from "../components/Icons";
import PageHead from "../components/PageHead";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Pic, StatusBadge } from "../components/Cards";
import { useAsync } from "../components/useAsync";
import { useCurrency } from "../context/CurrencyContext";
import type { Product, Project } from "../types";

interface Stats { orders: number; pending: number; revenue: Record<string, number>; low_stock: { id: number; name: string; stock: number }[]; top_products: { id: number; name: string; sales: number }[]; daily: { date: string; orders: number }[] }

function Overview() {
  const { formatExact } = useCurrency();
  const s = useAsync(() => api<Stats>("/seller/stats"), []).data;
  if (!s) return null;
  const max = Math.max(1, ...s.daily.map((d) => d.orders));
  return (
    <>
      <dl className="stats">
        <div><dt>الطلبات</dt><dd>{s.orders}</dd></div>
        <div><dt>بانتظار المعالجة</dt><dd>{s.pending}</dd></div>
        <div><dt>صافي الأرباح (بعد العمولة)</dt><dd className="small-dd">{Object.keys(s.revenue).length ? Object.entries(s.revenue).map(([c, v]) => <div key={c}>{formatExact(v, c)}</div>) : "—"}</dd></div>
      </dl>
      <div className="two-col">
        <div className="panel"><h3>الطلبات آخر 14 يومًا</h3>
          <div className="bars" role="img" aria-label="رسم الطلبات اليومية">{s.daily.map((d) => <span key={d.date} title={`${d.date}: ${d.orders}`} style={{ height: `${(d.orders / max) * 100}%` }} />)}</div></div>
        <div className="panel"><h3>الأكثر مبيعًا</h3>
          {s.top_products.length === 0 ? <p className="muted">لا مبيعات بعد.</p> : <ul className="items">{s.top_products.map((p) => <li key={p.id}>{p.name}<span>{p.sales}</span></li>)}</ul>}
          {s.low_stock.length > 0 && <><h3>مخزون منخفض</h3><ul className="items">{s.low_stock.map((p) => <li key={p.id}><Link to={`/dashboard/products/${p.id}/edit`}>{p.name}</Link><span className="error">{p.stock}</span></li>)}</ul></>}
        </div>
      </div>
    </>
  );
}

function ProjectBlock({ p, onChange }: { p: Project; onChange: () => void }) {
  const { formatExact } = useCurrency();
  const products = useAsync(() => api<Product[]>(`/projects/${p.id}/products`), [p.id]);
  const delProject = async () => { if (confirm("حذف المتجر؟ (إن كانت لديه طلبات سابقة سيُوقف بدل الحذف)")) { try { await api(`/projects/${p.id}`, { method: "DELETE" }); onChange(); } catch (e) { alert((e as Error).message); } } };
  const delProduct = async (id: number) => { if (confirm("حذف المنتج؟")) { await api(`/products/${id}`, { method: "DELETE" }); products.reload(); } };
  return (
    <article className="panel">
      <header className="panel-head">
        <Pic src={p.image} name={p.name} className="thumb" />
        <div className="grow">
          <h3><Link to={`/projects/${p.id}`}>{p.name}</Link> <StatusBadge s={p.status} /></h3>
          <p className="muted">{p.district}، عدن · العملة: {p.currency}</p>
          {p.status === "rejected" && p.review_note && <p className="error">السبب: {p.review_note}</p>}
          {p.status === "pending" && <p className="muted">بانتظار مراجعة الإدارة قبل ظهوره للزوار.</p>}
        </div>
        <div className="actions">
          <Link className="btn ghost" to={`/dashboard/projects/${p.id}/edit`}><Icon name="sliders" size={16} />إعدادات المتجر</Link>
          <Link className="btn" to={`/dashboard/projects/${p.id}/products/new`}><Icon name="plus" size={16} />منتج جديد</Link>
          <button className="btn danger" onClick={delProject}><Icon name="trash" size={16} />حذف</button>
        </div>
      </header>
      {products.data?.length === 0 && <p className="empty">لا توجد منتجات. أضيفي أول منتج.</p>}
      <table className="table"><tbody>
        {products.data?.map((x) => (
          <tr key={x.id}>
            <td><Pic src={x.image} name={x.name} className="thumb sm" /></td>
            <td>{x.name}</td><td>{formatExact(x.price, x.currency)}</td>
            <td>{x.stock === null || x.stock === undefined ? "∞" : `مخزون: ${x.stock}`}</td>
            <td>{x.is_active ? (x.in_stock ? "متوفر" : "نفد") : "مخفي"}</td>
            <td className="actions"><Link className="link-btn" to={`/dashboard/products/${x.id}/edit`}><Icon name="edit" size={16} />تعديل</Link><button className="link-btn danger" onClick={() => delProduct(x.id)}><Icon name="trash" size={16} />حذف</button></td>
          </tr>
        ))}
      </tbody></table>
    </article>
  );
}

export default function Dashboard() {
  const projects = useAsync(() => api<Project[]>("/projects/mine"), []);
  return (
    <>
      <PageHead title="لوحة متجري" back="/" actions={<><Link className="btn ghost" to="/dashboard/orders"><Icon name="orders" size={18} />الطلبات</Link><Link className="btn ghost" to="/dashboard/marketing"><Icon name="tag" size={18} />الكوبونات والعروض</Link><Link className="btn" to="/dashboard/projects/new"><Icon name="plus" size={18} />متجر جديد</Link></>} />
      <Overview />
      {projects.data?.length === 0 && <p className="empty">لم تنشئي متجرًا بعد. ابدئي بإنشاء متجرك الأول.</p>}
      {projects.data?.map((p) => <ProjectBlock key={p.id} p={p} onChange={projects.reload} />)}
    </>
  );
}
