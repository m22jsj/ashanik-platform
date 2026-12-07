import PageHead from "../components/PageHead";
import { FormEvent, useState } from "react";
import { api } from "../api";
import OfferForm, { OfferTable } from "../components/OfferForm";
import { useAsync } from "../components/useAsync";
import type { Coupon, Offer, Project } from "../types";

export default function SellerMarketing() {
  const projects = useAsync(() => api<Project[]>("/projects/mine"), []);
  const coupons = useAsync(() => api<Coupon[]>("/seller/coupons"), []);
  const offers = useAsync(() => api<Offer[]>("/seller/offers"), []);
  const [c, setC] = useState({ project_id: "", code: "", kind: "percent", value: "", min_order: "", max_uses: "", expires_at: "" });
  const [o, setO] = useState({ project_id: "", text: "" });
  const [err, setErr] = useState("");
  const addCoupon = async (e: FormEvent) => { e.preventDefault(); setErr(""); try { await api("/seller/coupons", { method: "POST", json: c }); setC({ ...c, code: "", value: "" }); coupons.reload(); } catch (x) { setErr((x as Error).message); } };
  const addOffer = async (e: FormEvent) => { e.preventDefault(); setErr(""); try { await api("/seller/offers", { method: "POST", json: o }); setO({ ...o, text: "" }); offers.reload(); } catch (x) { setErr((x as Error).message); } };
  const sel = (v: string, set: (x: string) => void) => (
    <select required value={v} onChange={(e) => set(e.target.value)} aria-label="المتجر"><option value="">اختاري المتجر</option>{projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>);
  return (
    <>
      <PageHead title="الكوبونات والعروض" back="/dashboard" backLabel="لوحة المتجر" />
      {err && <p className="error">{err}</p>}
      <h2>كوبونات الخصم</h2>
      <form className="form inline-form" onSubmit={addCoupon}>
        {sel(c.project_id, (v) => setC({ ...c, project_id: v }))}
        <input required placeholder="الكود (مثال: SUMMER10)" value={c.code} onChange={(e) => setC({ ...c, code: e.target.value })} />
        <select value={c.kind} onChange={(e) => setC({ ...c, kind: e.target.value })} aria-label="النوع"><option value="percent">نسبة %</option><option value="fixed">مبلغ ثابت</option></select>
        <input required type="number" min="0" step="0.01" placeholder="القيمة" value={c.value} onChange={(e) => setC({ ...c, value: e.target.value })} />
        <input type="number" min="0" placeholder="حد أدنى للطلب" value={c.min_order} onChange={(e) => setC({ ...c, min_order: e.target.value })} />
        <input type="number" min="1" placeholder="أقصى استخدامات" value={c.max_uses} onChange={(e) => setC({ ...c, max_uses: e.target.value })} />
        <input type="date" aria-label="تاريخ الانتهاء" value={c.expires_at} onChange={(e) => setC({ ...c, expires_at: e.target.value })} />
        <button className="btn">إضافة</button>
      </form>
      <table className="table"><tbody>
        {coupons.data?.map((x) => (<tr key={x.id}><td><strong>{x.code}</strong></td><td>{x.project}</td><td>{x.kind === "percent" ? `${x.value}%` : x.value}</td><td>استُخدم {x.used_count}{x.max_uses ? `/${x.max_uses}` : ""}</td>
          <td><button className="link-btn danger" onClick={async () => { await api(`/seller/coupons/${x.id}`, { method: "DELETE" }); coupons.reload(); }}>حذف</button></td></tr>))}
      </tbody></table>
      <h2>العروض في البانر المتحرك</h2>
      <p className="muted">تظهر العروض كشرائح بصورة المنتج ونص العرض في الصفحة الرئيسية، وكنص في الشريط العلوي.</p>
      <OfferForm endpoint="/seller/offers" projects={projects.data ?? []} onDone={offers.reload} />
      <OfferTable offers={offers.data} delPath="/seller/offers" onChange={offers.reload} />
    </>
  );
}
