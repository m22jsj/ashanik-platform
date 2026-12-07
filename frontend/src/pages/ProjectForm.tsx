import Icon from "../components/Icons";
import PageHead from "../components/PageHead";
import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, toForm } from "../api";
import { useAsync } from "../components/useAsync";
import { useCurrency } from "../context/CurrencyContext";
import type { Category, District, Project } from "../types";

const empty = { name: "", description: "", category_id: "", district_id: "", currency: "YER", whatsapp: "", instagram: "", website: "", address: "",
  bank_details: "", shipping_scope: "aden", shipping_fee: "0", free_shipping_over: "", fast_shipping_fee: "", fast_shipping_hours: "24" };

export default function ProjectForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const { labels } = useCurrency();
  const districts = useAsync(() => api<District[]>("/districts"), []);
  const cats = useAsync(() => api<Category[]>("/categories"), []);
  const [f, setF] = useState(empty);
  const [methods, setMethods] = useState<string[]>(["cod"]);
  const [file, setFile] = useState<File | null>(null);
  const [fastOn, setFastOn] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!id) return;
    api<Project>(`/projects/${id}`).then((p) => {
      setF({ name: p.name, description: p.description, category_id: String(p.category_id ?? ""), district_id: String(p.district_id), currency: p.currency,
        whatsapp: p.whatsapp ?? "", instagram: p.instagram ?? "", website: p.website ?? "", address: p.address ?? "", bank_details: p.bank_details ?? "",
        shipping_scope: p.shipping_scope ?? "aden", shipping_fee: String(p.shipping_fee ?? 0), free_shipping_over: p.free_shipping_over ? String(p.free_shipping_over) : "", fast_shipping_fee: p.fast_shipping_fee != null ? String(p.fast_shipping_fee) : "", fast_shipping_hours: String(p.fast_shipping_hours ?? 24) });
      setFastOn(p.fast_shipping_fee != null);
      setMethods(p.payment_methods ?? ["cod"]);
    });
  }, [id]);

  const on = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const toggle = (m: string) => setMethods(methods.includes(m) ? methods.filter((x) => x !== m) : [...methods, m]);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (!methods.length) return setErr("اختاري طريقة دفع واحدة على الأقل");
    const rest = f;
    const form = toForm({ ...rest, payment_methods: methods.join(","), fast_shipping_fee: fastOn ? rest.fast_shipping_fee : "", fast_shipping_hours: fastOn ? rest.fast_shipping_hours : "" }, file ? { image: [file] } : {});
    try { await api(id ? `/projects/${id}` : "/projects", { method: id ? "PUT" : "POST", form }); nav("/dashboard"); }
    catch (x) { setErr((x as Error).message); }
  };

  return (
    <form className="form narrow wide" onSubmit={submit}>
      <PageHead title={id ? "إعدادات المتجر" : "متجر جديد"} back="/dashboard" backLabel="لوحة المتجر" />
      <h2>المعلومات الأساسية</h2>
      <label>اسم المتجر<input required value={f.name} onChange={on("name")} /></label>
      <label>وصف المتجر<textarea required rows={4} value={f.description} onChange={on("description")} /></label>
      <label>التصنيف<select value={f.category_id} onChange={on("category_id")}><option value="">اختاري</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>{id ? "تغيير الشعار / الصورة" : "الشعار / الصورة"}<input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>

      <h2>الموقع في عدن</h2>
      <label>المديرية<select required value={f.district_id} onChange={on("district_id")}><option value="">اختاري المديرية</option>{districts.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>العنوان التفصيلي<input value={f.address} onChange={on("address")} /></label>

      <h2>التواصل</h2>
      <label>واتساب (بالرمز الدولي)<input value={f.whatsapp} onChange={on("whatsapp")} placeholder="967771234567" /></label>
      <div className="row"><label className="grow">إنستغرام<input value={f.instagram} onChange={on("instagram")} placeholder="@mystore" /></label>
        <label className="grow">الموقع<input type="url" value={f.website} onChange={on("website")} placeholder="https://" /></label></div>

      <h2>البيع والدفع</h2>
      <label>عملة المتجر (أسعار منتجاتك بها)<select value={f.currency} onChange={on("currency")} required><option value="">اختاري</option>{Object.entries(labels).map(([k, v]) => <option key={k} value={k}>{k} — {v}</option>)}</select></label>
      <fieldset><legend>طرق الدفع المقبولة</legend>
        <label className="radio"><input type="checkbox" checked={methods.includes("cod")} onChange={() => toggle("cod")} /> الدفع عند الاستلام</label>
        <label className="radio"><input type="checkbox" checked={methods.includes("bank_transfer")} onChange={() => toggle("bank_transfer")} /> تحويل بنكي</label></fieldset>
      {methods.includes("bank_transfer") && <label>بيانات الحساب البنكي (تظهر للزبونة بعد الطلب)<textarea rows={2} value={f.bank_details} onChange={on("bank_details")} /></label>}

      <h2>الشحن</h2>
      <label>نطاق التوصيل<select value={f.shipping_scope} onChange={on("shipping_scope")}><option value="aden">كل مديريات عدن</option><option value="district">داخل مديريتي فقط</option></select></label>
      <div className="row"><label className="grow">رسوم الشحن<input type="number" min="0" step="0.01" value={f.shipping_fee} onChange={on("shipping_fee")} /></label>
        <label className="grow">شحن مجاني للطلبات فوق<input type="number" min="0" step="0.01" value={f.free_shipping_over} onChange={on("free_shipping_over")} /></label></div>
      <label className="radio"><input type="checkbox" checked={fastOn} onChange={(e) => setFastOn(e.target.checked)} /><Icon name="bolt" size={16} />أوفّر خدمة الشحن السريع (يختارها الزبون عند الطلب برسوم أعلى)</label>
      {fastOn && <div className="row"><label className="grow">رسوم الشحن السريع<input type="number" min="0" step="0.01" required value={f.fast_shipping_fee} onChange={on("fast_shipping_fee")} /></label>
        <label className="grow">مدة التوصيل (بالساعات)<input type="number" min="1" max="72" required value={f.fast_shipping_hours} onChange={on("fast_shipping_hours")} /></label></div>}
      <p className="muted">يُراجع المتجر من الإدارة قبل ظهوره، وتعديل الاسم أو الوصف أو الصورة يعيده للمراجعة.</p>
      {err && <p className="error">{err}</p>}
      <button className="btn">{id ? "حفظ التعديلات" : "إرسال للمراجعة"}</button>
    </form>
  );
}
