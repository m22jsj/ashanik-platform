import { FormEvent, useState } from "react";
import { api, imgUrl, toForm } from "../api";
import type { Offer, Product, Project } from "../types";
import { useAsync } from "./useAsync";
import Icon from "./Icons";

export const THEMES: [string, string][] = [["rose", "وردي"], ["plum", "توتي"], ["gold", "ذهبي"], ["teal", "أخضر مزرق"], ["dark", "داكن"]];

/** نموذج إنشاء عرض: عنوان + شارة + وصف + منتج (اختياري) + صورة + لون الشريحة */
export default function OfferForm({ endpoint, projects, onDone }: { endpoint: string; projects?: Project[]; onDone: () => void }) {
  const [f, setF] = useState({ project_id: "", product_id: "", text: "", badge_text: "", subtitle: "", theme: "rose" });
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const products = useAsync(() => (f.project_id ? api<Product[]>(`/projects/${f.project_id}/products`) : Promise.resolve([] as Product[])), [f.project_id]);
  const on = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value, ...(k === "project_id" ? { product_id: "" } : {}) });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    try { await api(endpoint, { method: "POST", form: toForm(f, file ? { image: [file] } : {}) }); setF({ ...f, text: "", badge_text: "", subtitle: "", product_id: "" }); setFile(null); onDone(); }
    catch (x) { setErr((x as Error).message); }
  };
  return (
    <form className="form offer-form" onSubmit={submit}>
      <div className="row">
        {projects && <label className="grow">المتجر<select required value={f.project_id} onChange={on("project_id")}><option value="">اختاري المتجر</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
        {projects && <label className="grow">المنتج (يظهر سعره وصورته)<select value={f.product_id} onChange={on("product_id")} disabled={!f.project_id}><option value="">بدون منتج محدد</option>{products.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      </div>
      <div className="row">
        <label className="grow">عنوان العرض<input required value={f.text} onChange={on("text")} placeholder="مثال: خصم حتى 30% على العطور" /></label>
        <label className="grow">الشارة الكبيرة<input value={f.badge_text} onChange={on("badge_text")} placeholder="مثال: خصم 30%" maxLength={60} /></label>
      </div>
      <label>وصف قصير<input value={f.subtitle} onChange={on("subtitle")} /></label>
      <fieldset><legend>لون الشريحة</legend>
        <div className="theme-pick" role="radiogroup" aria-label="لون الشريحة">{THEMES.map(([k, l]) => (
          <button type="button" key={k} role="radio" aria-checked={f.theme === k} className={`theme-dot theme-${k} ${f.theme === k ? "on" : ""}`} onClick={() => setF({ ...f, theme: k })}><span>{l}</span></button>))}</div>
      </fieldset>
      <label>صورة العرض (اختياري — وإلا تُستخدم صورة المنتج)<input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn"><Icon name="plus" size={18} />نشر العرض</button>
    </form>
  );
}

export function OfferTable({ offers, delPath, onChange }: { offers?: Offer[] | null; delPath: string; onChange: () => void }) {
  return (
    <table className="table"><tbody>
      {offers?.map((o) => (
        <tr key={o.id}>
          <td>{o.image ? <img className="pic thumb sm" src={imgUrl(o.image)!} alt="" /> : <span className="pic thumb sm placeholder"><Icon name="gift" size={18} /></span>}</td>
          <td><strong>{o.title}</strong>{o.badge_text && <span className="tag gold">{o.badge_text}</span>}</td>
          <td>{o.project ?? "عام"}</td>
          <td><button className="link-btn danger" onClick={async () => { await api(`${delPath}/${o.id}`, { method: "DELETE" }); onChange(); }}><Icon name="trash" size={16} />حذف</button></td>
        </tr>))}
    </tbody></table>
  );
}
