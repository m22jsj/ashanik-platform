import PageHead from "../components/PageHead";
import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import Icon, { CATEGORY_ICONS } from "../components/Icons";
import { api, apiFull, imgUrl, toForm } from "../api";
import OfferForm, { OfferTable } from "../components/OfferForm";
import { ORDER_LABEL, OrderBadge, Pagination, StatusBadge } from "../components/Cards";
import { useAsync } from "../components/useAsync";
import { useAuth } from "../context/AuthContext";
import { useCurrency } from "../context/CurrencyContext";
import type { Category, Coupon, District, Offer, Order, Project, Role, User } from "../types";

type Tab = "overview" | "projects" | "orders" | "users" | "catalog" | "promos" | "settings";
const TABS: [Tab, string][] = [["overview", "نظرة عامة"], ["projects", "المتاجر"], ["orders", "الطلبات"], ["users", "المستخدمات"], ["catalog", "التصنيفات والمديريات"], ["promos", "العروض والكوبونات"], ["settings", "الإعدادات"]];
const TAB_ICON: Record<Tab, string> = { overview: "chart", projects: "store", orders: "orders", users: "users", catalog: "grid", promos: "megaphone", settings: "sliders" };
const ROLE_LABEL: Record<Role, string> = { customer: "زبونة", owner: "صاحبة متجر", admin: "مديرة" };

function Overview() {
  const { formatExact } = useCurrency();
  const s = useAsync(() => api<Record<string, any>>("/admin/stats"), []).data;
  if (!s) return null;
  const money = (m: Record<string, number>) => Object.keys(m).length ? Object.entries(m).map(([c, v]) => <div key={c}>{formatExact(v, c)}</div>) : "—";
  return (
    <dl className="stats">
      {[["المستخدمات", s.users], ["صاحبات المتاجر", s.owners], ["المتاجر", s.projects], ["بانتظار المراجعة", s.pending], ["المنتجات", s.products], ["الطلبات", s.orders], ["التعليقات", s.comments]]
        .map(([k, v]) => <div key={k as string}><dt>{k}</dt><dd>{v as number}</dd></div>)}
      <div><dt>حجم المبيعات</dt><dd className="small-dd">{money(s.gmv)}</dd></div>
      <div><dt>عمولات محصّلة</dt><dd className="small-dd">{money(s.commission)}</dd></div>
    </dl>
  );
}

function Projects() {
  const [status, setStatus] = useState("pending"); const [page, setPage] = useState(1);
  const list = useAsync(() => apiFull<Project[]>(`/admin/projects?status=${status}&page=${page}`), [status, page]);
  const review = async (id: number, s: "approved" | "rejected") => {
    const note = s === "rejected" ? prompt("سبب الرفض (يظهر لصاحبة المتجر):") ?? "" : "";
    if (s === "rejected" && !note) return;
    await api(`/admin/projects/${id}/review`, { method: "POST", json: { status: s, note } }); list.reload();
  };
  const feature = async (p: Project) => { await api(`/admin/projects/${p.id}/feature`, { method: "POST", json: { is_featured: !p.is_featured } }); list.reload(); };
  return (<>
    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="الحالة"><option value="pending">قيد المراجعة</option><option value="approved">معتمدة</option><option value="rejected">مرفوضة</option></select>
    {list.data?.data.length === 0 && <p className="empty">لا توجد متاجر في هذه الحالة.</p>}
    {list.data?.data.map((p) => (
      <article key={p.id} className="panel">
        <h3><Link to={`/projects/${p.id}`}>{p.name}</Link> <StatusBadge s={p.status} />{p.is_featured && <span className="tag gold">مميز</span>}</h3>
        <p className="muted">{p.owner?.name} — {p.district}، عدن</p><p>{p.description}</p>
        <div className="actions">
          {p.status !== "approved" && <button className="btn" onClick={() => review(p.id, "approved")}>اعتماد</button>}
          {p.status !== "rejected" && <button className="btn danger" onClick={() => review(p.id, "rejected")}>رفض</button>}
          {p.status === "approved" && <button className="btn ghost" onClick={() => feature(p)}>{p.is_featured ? "إلغاء التمييز" : "تمييز"}</button>}
        </div>
      </article>))}
    <Pagination meta={list.data?.meta} onPage={setPage} />
  </>);
}

function Orders() {
  const { formatExact } = useCurrency();
  const [status, setStatus] = useState(""); const [page, setPage] = useState(1);
  const list = useAsync(() => apiFull<Order[]>(`/admin/orders?page=${page}${status ? `&status=${status}` : ""}`), [status, page]);
  return (<>
    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="الحالة"><option value="">كل الحالات</option>{Object.entries(ORDER_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    <table className="table"><tbody>{list.data?.data.map((o) => (
      <tr key={o.id}><td>{o.number}</td><td>{o.project.name}</td><td>{o.customer?.name}</td><td>{formatExact(o.total, o.currency)}</td><td>عمولة {formatExact(o.commission ?? 0, o.currency)}</td><td><OrderBadge s={o.status} /></td></tr>))}</tbody></table>
    <Pagination meta={list.data?.meta} onPage={setPage} />
  </>);
}

function Users() {
  const { user: me } = useAuth();
  const [q, setQ] = useState(""); const [page, setPage] = useState(1); const [err, setErr] = useState("");
  const list = useAsync(() => apiFull<User[]>(`/admin/users?page=${page}&q=${encodeURIComponent(q)}`), [page, q]);
  const patch = async (id: number, body: object) => { setErr(""); try { await api(`/admin/users/${id}`, { method: "PUT", json: body }); list.reload(); } catch (x) { setErr((x as Error).message); } };
  return (<>
    <input placeholder="بحث بالاسم أو البريد" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />{err && <p className="error">{err}</p>}
    <table className="table"><tbody>{list.data?.data.map((u) => (
      <tr key={u.id}><td>{u.name}<br /><span className="muted">{u.email}</span></td>
        <td><select value={u.role} disabled={u.id === me?.id} onChange={(e) => patch(u.id, { role: e.target.value })} aria-label="الصلاحية">{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></td>
        <td>{u.id !== me?.id && <button className="link-btn" onClick={() => patch(u.id, { is_active: !u.is_active })}>{u.is_active ? "إيقاف" : "تفعيل"}</button>}</td></tr>))}</tbody></table>
    <Pagination meta={list.data?.meta} onPage={setPage} />
  </>);
}

function Catalog() {
  const cats = useAsync(() => api<Category[]>("/admin/categories"), []);
  const districts = useAsync(() => api<District[]>("/districts"), []);
  const [c, setC] = useState({ name: "", icon: "" }); const [dn, setDn] = useState(""); const [cimg, setCimg] = useState<File | null>(null); const [err, setErr] = useState("");
  const run = (fn: () => Promise<unknown>) => async (e: FormEvent) => { e.preventDefault(); setErr(""); try { await fn(); } catch (x) { setErr((x as Error).message); } };
  return (<>
    {err && <p className="error">{err}</p>}
    <h2>التصنيفات</h2>
    <form className="form inline-form" onSubmit={run(async () => { await api("/admin/categories", { method: "POST", form: toForm({ name: c.name, icon: c.icon }, cimg ? { image: [cimg] } : {}) }); setC({ name: "", icon: "" }); setCimg(null); cats.reload(); })}>
      <input required placeholder="اسم التصنيف" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /><div className="iconpick" role="radiogroup" aria-label="أيقونة التصنيف">{CATEGORY_ICONS.map((k) => <button type="button" key={k} role="radio" aria-checked={c.icon === k} aria-label={k} className={c.icon === k ? "on" : ""} onClick={() => setC({ ...c, icon: k })}><Icon name={k} size={20} /></button>)}</div><label className="grow">صورة التصنيف (اختياري)<input type="file" accept="image/*" onChange={(e) => setCimg(e.target.files?.[0] ?? null)} /></label><button className="btn">إضافة</button></form>
    <table className="table"><tbody>{cats.data?.map((x) => (<tr key={x.id}><td>{x.image ? <img className="pic thumb sm" src={imgUrl(x.image)!} alt="" /> : <Icon name={x.icon} size={18} />} {x.name}</td><td><label className="link-btn"><Icon name="image" size={16} />صورة التصنيف<input type="file" accept="image/*" hidden onChange={async (e) => { const fl = e.target.files?.[0]; if (!fl) return; await api(`/admin/categories/${x.id}`, { method: "PUT", form: toForm({}, { image: [fl] }) }); cats.reload(); }} /></label></td><td><button className="link-btn" onClick={async () => { await api(`/admin/categories/${x.id}`, { method: "PUT", json: { is_active: !x.is_active } }); cats.reload(); }}>{x.is_active ? "إخفاء" : "إظهار"}</button></td></tr>))}</tbody></table>
    <h2>مديريات محافظة عدن</h2>
    <form className="form inline-form" onSubmit={run(async () => { await api("/admin/districts", { method: "POST", json: { name: dn } }); setDn(""); districts.reload(); })}>
      <input required placeholder="اسم المديرية" value={dn} onChange={(e) => setDn(e.target.value)} /><button className="btn">إضافة مديرية</button></form>
    <table className="table"><tbody>{districts.data?.map((x) => (<tr key={x.id}><td><Icon name="pin" size={18} /> {x.name}</td><td><button className="link-btn danger" onClick={run(async () => { await api(`/admin/districts/${x.id}`, { method: "DELETE" }); districts.reload(); })}><Icon name="trash" size={16} />حذف</button></td></tr>))}</tbody></table>
  </>);
}

function Promos() {
  const offers = useAsync(() => api<Offer[]>("/admin/offers"), []);
  const coupons = useAsync(() => api<Coupon[]>("/admin/coupons"), []);
  const [text, setText] = useState(""); const [c, setC] = useState({ code: "", kind: "percent", value: "", min_order: "", max_uses: "" }); const [err, setErr] = useState("");
  return (<>
    {err && <p className="error">{err}</p>}
    <h2>العروض في البانر المتحرك</h2>
    <OfferForm endpoint="/admin/offers" onDone={offers.reload} />
    <OfferTable offers={offers.data} delPath="/admin/offers" onChange={offers.reload} />
    <h2>كوبونات المنصة (تنطبق على كل المتاجر)</h2>
    <form className="form inline-form" onSubmit={async (e) => { e.preventDefault(); setErr(""); try { await api("/admin/coupons", { method: "POST", json: c }); setC({ ...c, code: "", value: "" }); coupons.reload(); } catch (x) { setErr((x as Error).message); } }}>
      <input required placeholder="الكود" value={c.code} onChange={(e) => setC({ ...c, code: e.target.value })} />
      <select value={c.kind} onChange={(e) => setC({ ...c, kind: e.target.value })} aria-label="النوع"><option value="percent">نسبة %</option><option value="fixed">مبلغ ثابت</option></select>
      <input required type="number" min="0" step="0.01" placeholder="القيمة" value={c.value} onChange={(e) => setC({ ...c, value: e.target.value })} />
      <input type="number" min="1" placeholder="أقصى استخدامات" value={c.max_uses} onChange={(e) => setC({ ...c, max_uses: e.target.value })} /><button className="btn">إضافة</button></form>
    <table className="table"><tbody>{coupons.data?.map((x) => (<tr key={x.id}><td><strong>{x.code}</strong></td><td>{x.project}</td><td>{x.kind === "percent" ? `${x.value}%` : x.value}</td><td>استُخدم {x.used_count}</td><td><button className="link-btn danger" onClick={async () => { await api(`/admin/coupons/${x.id}`, { method: "DELETE" }); coupons.reload(); }}>حذف</button></td></tr>))}</tbody></table>
  </>);
}

function Settings() {
  const s = useAsync(() => api<{ rates: Record<string, number>; commission: number }>("/admin/settings"), []);
  const [rates, setRates] = useState<Record<string, number> | null>(null); const [commission, setCommission] = useState<string | null>(null);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  if (!s.data) return null;
  const r = rates ?? s.data.rates; const cm = commission ?? String(s.data.commission);
  const save = async (e: FormEvent) => { e.preventDefault(); setErr(""); setMsg(""); try { await api("/admin/settings", { method: "PUT", json: { rates: r, commission: cm } }); setMsg("تم الحفظ"); } catch (x) { setErr((x as Error).message); } };
  return (
    <form className="form narrow" onSubmit={save}>
      <label>عمولة المنصة على المبيعات (%)<input type="number" min="0" max="50" step="0.1" value={cm} onChange={(e) => setCommission(e.target.value)} /></label>
      <h3>أسعار الصرف (كم وحدة = 1 دولار)</h3>
      <div className="rates">{Object.entries(r).map(([k, v]) => <label key={k}>{k}<input type="number" step="any" min="0" value={v} onChange={(e) => setRates({ ...r, [k]: Number(e.target.value) })} /></label>)}</div>
      <p className="muted">الأسعار تُستخدم لعرض الأسعار بعملة الزائرة فقط؛ الطلبات تُسجَّل بعملة المتجر.</p>
      {err && <p className="error">{err}</p>}{msg && <p className="success">{msg}</p>}<button className="btn">حفظ</button>
    </form>
  );
}

export default function Admin() {
  const [tab, setTab] = useState<Tab>("overview");
  const view = { overview: <Overview />, projects: <Projects />, orders: <Orders />, users: <Users />, catalog: <Catalog />, promos: <Promos />, settings: <Settings /> }[tab];
  return (
    <>
      <PageHead title="لوحة الإدارة" back="/" />
      <div className="tabs" role="tablist">{TABS.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}><Icon name={TAB_ICON[k]} size={18} />{label}</button>)}</div>
      {view}
    </>
  );
}
