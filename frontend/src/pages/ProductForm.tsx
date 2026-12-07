import Icon from "../components/Icons";
import PageHead from "../components/PageHead";
import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, imgUrl, toForm } from "../api";
import { useAsync } from "../components/useAsync";
import type { Category, Product } from "../types";

export default function ProductForm() {
  const { id, projectId } = useParams();
  const nav = useNavigate();
  const cats = useAsync(() => api<Category[]>("/categories"), []);
  const [f, setF] = useState({ name: "", description: "", sku: "", price: "", compare_at_price: "", stock: "0", track_stock: true, is_active: true, category_id: "" });
  const [files, setFiles] = useState<File[]>([]);
  const [existing, setExisting] = useState<{ id: number; filename: string }[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!id) return;
    api<Product>(`/products/${id}`).then((p) => {
      setF({ name: p.name, description: p.description ?? "", sku: p.sku ?? "", price: String(p.price), compare_at_price: p.compare_at_price ? String(p.compare_at_price) : "",
        stock: String(p.stock ?? 0), track_stock: p.track_stock ?? true, is_active: p.is_active, category_id: String(p.category_id ?? "") });
      setExisting(p.images ?? []);
    });
  }, [id]);

  const on = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const delImage = async (imgId: number) => { await api(`/products/${id}/images/${imgId}`, { method: "DELETE" }); setExisting(existing.filter((i) => i.id !== imgId)); };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    const form = toForm(f, { images: files });
    try { await api(id ? `/products/${id}` : `/projects/${projectId}/products`, { method: id ? "PUT" : "POST", form }); nav("/dashboard"); }
    catch (x) { setErr((x as Error).message); }
  };

  return (
    <form className="form narrow" onSubmit={submit}>
      <PageHead title={id ? "تعديل المنتج" : "منتج جديد"} back="/dashboard" backLabel="لوحة المتجر" />
      <label>اسم المنتج<input required value={f.name} onChange={on("name")} /></label>
      <label>الوصف<textarea rows={4} value={f.description} onChange={on("description")} /></label>
      <label>التصنيف<select value={f.category_id} onChange={on("category_id")}><option value="">بحسب تصنيف المتجر</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <div className="row">
        <label className="grow">السعر (بعملة المتجر)<input type="number" min="0" step="0.01" required value={f.price} onChange={on("price")} /></label>
        <label className="grow">السعر قبل الخصم (اختياري)<input type="number" min="0" step="0.01" value={f.compare_at_price} onChange={on("compare_at_price")} /></label>
      </div>
      <div className="row">
        <label className="grow">رمز المنتج SKU<input value={f.sku} onChange={on("sku")} /></label>
        <label className="grow">الكمية في المخزون<input type="number" min="0" disabled={!f.track_stock} value={f.stock} onChange={on("stock")} /></label>
      </div>
      <label className="radio"><input type="checkbox" checked={f.track_stock} onChange={(e) => setF({ ...f, track_stock: e.target.checked })} /> تتبّع المخزون (عطّليه للمنتجات/الخدمات غير المحدودة)</label>
      <label className="radio"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> ظاهر للزبائن</label>
      {existing.length > 0 && <div className="thumbs">{existing.map((i) => (
        <span key={i.id} className="thumb-edit"><img src={imgUrl(i.filename)!} alt="" /><button type="button" onClick={() => delImage(i.id)} aria-label="حذف الصورة"><Icon name="close" size={14} /></button></span>))}</div>}
      <label>صور المنتج (حتى 6، الأولى هي الرئيسية)<input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} /></label>
      {err && <p className="error">{err}</p>}
      <button className="btn">{id ? "حفظ التعديلات" : "إضافة المنتج"}</button>
    </form>
  );
}
