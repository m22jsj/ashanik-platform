import Icon from "../components/Icons";
import PageHead from "../components/PageHead";
import { FormEvent, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, apiFull, waLink } from "../api";
import { METHOD_LABEL, OrderBadge, PAY_LABEL, Pagination, Pic, ProductCard } from "../components/Cards";
import { useAsync } from "../components/useAsync";
import { useAuth } from "../context/AuthContext";
import { useCurrency } from "../context/CurrencyContext";
import { useShop } from "../context/ShopContext";
import type { CartLine, District, Order, Product, Project } from "../types";

function groupByProject(lines: CartLine[]) {
  const m = new Map<number, { name: string; currency: string; lines: CartLine[] }>();
  lines.forEach((l) => {
    const p = l.product.project!;
    if (!m.has(p.id)) m.set(p.id, { name: p.name, currency: p.currency, lines: [] });
    m.get(p.id)!.lines.push(l);
  });
  return [...m.entries()];
}

export function Cart() {
  const { format, formatExact } = useCurrency();
  const { refreshCart } = useShop();
  const cart = useAsync(() => api<CartLine[]>("/cart"), []);
  const [err, setErr] = useState("");
  const change = async (id: number, qty: number) => {
    setErr("");
    try { await api(`/cart/${id}`, { method: "PUT", json: { quantity: qty } }); cart.reload(); refreshCart(); }
    catch (x) { setErr((x as Error).message); }
  };
  const remove = async (id: number) => { await api(`/cart/${id}`, { method: "DELETE" }); cart.reload(); refreshCart(); };
  const lines = cart.data ?? [];
  if (cart.data && !lines.length) return <p className="empty">سلتكِ فارغة. <Link to="/browse?tab=products">ابدئي التسوق</Link></p>;
  return (
    <>
      <PageHead title="سلة التسوق" back="/browse?tab=products" backLabel="متابعة التسوق" />
      {err && <p className="error">{err}</p>}
      {groupByProject(lines).map(([pid, g]) => (
        <article key={pid} className="panel">
          <h3><Link to={`/projects/${pid}`}>{g.name}</Link></h3>
          {g.lines.map((l) => (
            <div key={l.id} className="line">
              <Pic src={l.product.image} name={l.product.name} className="thumb" />
              <div className="grow"><Link to={`/products/${l.product.id}`}>{l.product.name}</Link>
                {!l.available && <p className="error">الكمية المطلوبة غير متوفرة</p>}</div>
              <input type="number" className="qty" min={1} value={l.quantity} onChange={(e) => change(l.id, Number(e.target.value))} aria-label="الكمية" />
              <strong>{format(l.product.price * l.quantity, g.currency)}</strong>
              <button className="link-btn danger" onClick={() => remove(l.id)} aria-label="حذف من السلة"><Icon name="trash" size={16} /> حذف</button>
            </div>
          ))}
          <p className="right">مجموع المتجر: <strong>{formatExact(g.lines.reduce((s, l) => s + l.product.price * l.quantity, 0), g.currency)}</strong></p>
        </article>
      ))}
      <p className="muted">تُحسب رسوم الشحن والخصومات عند إتمام الطلب. كل متجر يُنشئ طلبًا مستقلاً.</p>
      <Link className="btn" to="/checkout">إتمام الطلب</Link>
    </>
  );
}

export function Checkout() {
  const { user } = useAuth();
  const { formatExact } = useCurrency();
  const nav = useNavigate();
  const { refreshCart } = useShop();
  const cart = useAsync(() => api<CartLine[]>("/cart"), []);
  const districts = useAsync(() => api<District[]>("/districts"), []);
  const [projects, setProjects] = useState<Project[]>([]);
  const [f, setF] = useState({ ship_name: user?.name ?? "", ship_phone: user?.phone ?? "", ship_district: "", ship_address: "", notes: "", payment_method: "cod", delivery_method: "standard", coupon: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);

  useEffect(() => {
    const ids = [...new Set((cart.data ?? []).map((l) => l.product.project!.id))];
    Promise.all(ids.map((id) => api<Project>(`/projects/${id}`))).then(setProjects).catch(() => {});
  }, [cart.data]);

  const canExpress = projects.length > 0 && projects.every((p) => p.fast_shipping_fee != null);
  const methods = projects.length ? ["cod", "bank_transfer"].filter((m) => projects.every((p) => p.payment_methods?.includes(m))) : ["cod"];
  const on = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const orders = await api<Order[]>("/orders/checkout", { method: "POST", json: f });
      refreshCart(); nav("/orders", { state: { placed: orders.map((o) => o.number) } });
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  if (cart.data && !cart.data.length) return <p className="empty">سلتكِ فارغة.</p>;
  return (
    <form className="form narrow" onSubmit={submit}>
      <PageHead title="إتمام الطلب" back="/cart" backLabel="السلة" />
      <label>اسم المستلمة<input required value={f.ship_name} onChange={on("ship_name")} /></label>
      <label>رقم الهاتف<input required value={f.ship_phone} onChange={on("ship_phone")} /></label>
      <label>المديرية (التوصيل داخل عدن فقط)<select required value={f.ship_district} onChange={on("ship_district")}><option value="">اختاري المديرية</option>{districts.data?.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}</select></label>
      <label>العنوان التفصيلي<input required value={f.ship_address} onChange={on("ship_address")} /></label>
      <fieldset><legend>طريقة الشحن</legend>
        <label className="radio"><input type="radio" checked={f.delivery_method === "standard"} onChange={() => setF({ ...f, delivery_method: "standard" })} /><Icon name="truck" size={16} />شحن عادي</label>
        <label className={`radio ${canExpress ? "" : "off"}`}><input type="radio" disabled={!canExpress} checked={f.delivery_method === "express"} onChange={() => setF({ ...f, delivery_method: "express" })} /><Icon name="bolt" size={16} />شحن سريع{canExpress ? "" : " (غير متاح لكل المتاجر في سلتكِ)"}</label>
        {f.delivery_method === "express" && projects.map((p) => <p key={p.id} className="muted small">{p.name}: خلال {p.fast_shipping_hours} ساعة — {formatExact(p.fast_shipping_fee ?? 0, p.currency)}</p>)}
      </fieldset>
      <fieldset><legend>طريقة الدفع</legend>
        {methods.map((m) => <label key={m} className="radio"><input type="radio" checked={f.payment_method === m} onChange={() => setF({ ...f, payment_method: m })} /> {METHOD_LABEL[m]}</label>)}
        {methods.length === 0 && <p className="error">لا توجد طريقة دفع مشتركة بين المتاجر في سلتكِ. اطلبي من كل متجر على حدة.</p>}
        {f.payment_method === "bank_transfer" && <p className="muted">ستظهر بيانات الحساب البنكي بعد تأكيد الطلب.</p>}
      </fieldset>
      <label>كود الخصم (اختياري)<input value={f.coupon} onChange={on("coupon")} /></label>
      <label>ملاحظات<textarea rows={3} value={f.notes} onChange={on("notes")} /></label>
      {err && <p className="error">{err}</p>}
      <button className="btn" disabled={busy || methods.length === 0}>{busy ? "جارٍ الإرسال…" : "تأكيد الطلب"}</button>
    </form>
  );
}

export function MyOrders() {
  const loc = useLocation();
  const placed = (loc.state as { placed?: string[] } | null)?.placed;
  const [page, setPage] = useState(1);
  const { format } = useCurrency();
  const orders = useAsync(() => apiFull<Order[]>(`/orders?page=${page}`), [page]);
  const cancel = async (o: Order) => { if (confirm("إلغاء الطلب؟")) { await api(`/orders/${o.id}/status`, { method: "POST", json: { status: "cancelled" } }); orders.reload(); } };
  return (
    <>
      <PageHead title="طلباتي" back="/" />
      {placed && <p className="success panel">تم استلام طلبك ({placed.join("، ")}). ستصلكِ إشعارات بكل تحديث.</p>}
      {orders.data?.data.length === 0 && <p className="empty">لا توجد طلبات بعد.</p>}
      {orders.data?.data.map((o) => (
        <article key={o.id} className="panel">
          <header className="panel-head">
            <div className="grow"><h3>{o.number} — <Link to={`/projects/${o.project.id}`}>{o.project.name}</Link></h3>
              <p className="muted">{new Date(o.created_at).toLocaleDateString("ar-EG")} · {METHOD_LABEL[o.payment_method]} · {PAY_LABEL[o.payment_status]}{o.delivery_method === "express" && <span className="sbadge fast"><Icon name="bolt" size={13} />شحن سريع</span>}</p></div>
            <OrderBadge s={o.status} />
          </header>
          <ul className="items">{o.items.map((i) => <li key={i.id}>{i.name} × {i.quantity}<span>{format(i.line_total, o.currency)}</span></li>)}</ul>
          <p className="right muted">شحن: {format(o.shipping_fee, o.currency)}{o.discount > 0 && <> · خصم: −{format(o.discount, o.currency)}</>} — الإجمالي: <strong>{format(o.total, o.currency)}</strong></p>
          {o.tracking_note && <p>ملاحظة المتجر: {o.tracking_note}</p>}
          {o.payment_method === "bank_transfer" && o.payment_status === "unpaid" && o.status !== "cancelled" && o.project.bank_details &&
            <p className="notice-box">حوّلي المبلغ إلى: {o.project.bank_details} — ثم أرسلي الإيصال للمتجر عبر واتساب.</p>}
          <div className="actions">
            {waLink(o.project.whatsapp, `بخصوص طلبي ${o.number}`) && <a className="btn ghost" href={waLink(o.project.whatsapp, `بخصوص طلبي ${o.number}`)!} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18} />تواصلي مع المتجر</a>}
            {o.status === "pending" && <button className="btn danger" onClick={() => cancel(o)}><Icon name="close" size={16} />إلغاء الطلب</button>}
            {o.status === "delivered" && o.items[0]?.product_id && <Link className="btn ghost" to={`/products/${o.items[0].product_id}`}><Icon name="star" size={16} />قيّمي المنتج</Link>}
          </div>
        </article>
      ))}
      <Pagination meta={orders.data?.meta} onPage={setPage} />
    </>
  );
}

export function Favorites() {
  const favs = useAsync(() => api<Product[]>("/favorites"), []);
  const { favIds } = useShop();
  return (
    <>
      <PageHead title="المفضلة" back="/browse?tab=products" backLabel="المنتجات" />
      {favs.data?.length === 0 && <p className="empty">لم تضيفي منتجات للمفضلة بعد.</p>}
      <div className="grid">{favs.data?.filter((p) => favIds.includes(p.id)).map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </>
  );
}
