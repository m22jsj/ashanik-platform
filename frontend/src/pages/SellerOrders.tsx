import Icon from "../components/Icons";
import PageHead from "../components/PageHead";
import { useState } from "react";
import { api, apiFull } from "../api";
import { METHOD_LABEL, ORDER_LABEL, OrderBadge, PAY_LABEL, Pagination } from "../components/Cards";
import { useAsync } from "../components/useAsync";
import { useCurrency } from "../context/CurrencyContext";
import type { Order, OrderStatus } from "../types";

const NEXT: Record<OrderStatus, OrderStatus[]> = { pending: ["confirmed", "cancelled"], confirmed: ["preparing", "cancelled"], preparing: ["shipped", "cancelled"], shipped: ["delivered"], delivered: [], cancelled: [] };

export default function SellerOrders() {
  const { formatExact } = useCurrency();
  const [status, setStatus] = useState(""); const [page, setPage] = useState(1);
  const orders = useAsync(() => apiFull<Order[]>(`/seller/orders?page=${page}${status ? `&status=${status}` : ""}`), [status, page]);
  const [err, setErr] = useState("");
  const move = async (o: Order, s: OrderStatus) => {
    const note = s === "shipped" ? prompt("ملاحظة التتبع (رقم الشحنة/شركة الشحن) — اختياري:") ?? undefined : undefined;
    setErr("");
    try { await api(`/orders/${o.id}/status`, { method: "POST", json: { status: s, note } }); orders.reload(); } catch (x) { setErr((x as Error).message); }
  };
  const pay = async (o: Order, s: string) => { await api(`/seller/orders/${o.id}/payment`, { method: "POST", json: { payment_status: s } }); orders.reload(); };
  return (
    <>
      <PageHead title="طلبات متجري" back="/dashboard" backLabel="لوحة المتجر" />
      <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="الحالة">
        <option value="">كل الحالات</option>{Object.entries(ORDER_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {err && <p className="error">{err}</p>}
      {orders.data?.data.length === 0 && <p className="empty">لا توجد طلبات.</p>}
      {orders.data?.data.map((o) => (
        <article key={o.id} className="panel">
          <header className="panel-head">
            <div className="grow"><h3>{o.number} — {o.project.name}</h3>
              <p className="muted">{o.customer?.name} · {new Date(o.created_at).toLocaleString("ar-EG")} · {METHOD_LABEL[o.payment_method]} · {PAY_LABEL[o.payment_status]}{o.delivery_method === "express" && <span className="sbadge fast"><Icon name="bolt" size={13} />شحن سريع</span>}</p></div>
            <OrderBadge s={o.status} />
          </header>
          <ul className="items">{o.items.map((i) => <li key={i.id}>{i.name} × {i.quantity}<span>{formatExact(i.line_total, o.currency)}</span></li>)}</ul>
          <p className="muted">التوصيل إلى: {o.ship.name} — {o.ship.phone} — {o.ship.address}، {o.ship.district}، عدن</p>
          {o.notes && <p>ملاحظات الزبونة: {o.notes}</p>}
          <p className="right">الإجمالي <strong>{formatExact(o.total, o.currency)}</strong> · عمولة المنصة {formatExact(o.commission ?? 0, o.currency)} · صافيك <strong>{formatExact(o.net ?? 0, o.currency)}</strong></p>
          <div className="actions">
            {NEXT[o.status].map((s) => <button key={s} className={`btn ${s === "cancelled" ? "danger" : ""}`} onClick={() => move(o, s)}>{s === "cancelled" ? <><Icon name="close" size={16} />إلغاء</> : <>{ORDER_LABEL[s]}<Icon name="arrowleft" size={16} /></>}</button>)}
            {o.payment_status === "unpaid" && o.status !== "cancelled" && <button className="btn ghost" onClick={() => pay(o, "paid")}><Icon name="wallet" size={16} />تأكيد استلام الدفع</button>}
          </div>
        </article>
      ))}
      <Pagination meta={orders.data?.meta} onPage={setPage} />
    </>
  );
}
