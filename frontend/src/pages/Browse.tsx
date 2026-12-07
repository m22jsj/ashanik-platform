import PageHead from "../components/PageHead";
import { useSearchParams } from "react-router-dom";
import { api, apiFull } from "../api";
import Icon from "../components/Icons";
import { CHIPS, QuickChips } from "../components/Storefront";
import { GridSkeleton, Pagination, ProductCard, ProjectCard } from "../components/Cards";
import { useAsync } from "../components/useAsync";
import type { Category, District, Product, Project } from "../types";

export default function Browse() {
  const [sp, setSp] = useSearchParams();
  const tab = sp.get("tab") === "products" ? "products" : "projects";
  const get = (k: string) => sp.get(k) ?? "";
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k !== "page") n.delete("page"); setSp(n); };

  const districts = useAsync(() => api<District[]>("/districts"), []);
  const cats = useAsync(() => api<Category[]>("/categories"), []);

  const qs = new URLSearchParams();
  [["q", "q"], ["district", "district_id"], ["category", "category_id"], ["min", "min_price"], ["max", "max_price"], ["sort", "sort"], ["page", "page"], ["free", "free_shipping"], ["fast", "fast_shipping"], ["deals", "deals"]]
    .forEach(([from, to]) => get(from) && qs.set(to, get(from)));
  if (get("stock") === "1") qs.set("in_stock", "1");
  const query = qs.toString();

  const list = useAsync(() => apiFull<Project[] | Product[]>(`/${tab}?${query}`), [tab, query]);

  return (
    <>
      <PageHead title="تسوّقي" back="/" crumbs={[{ label: tab === "products" ? "المنتجات" : "المتاجر" }]} />
      <QuickChips chips={CHIPS.map((c) => ({ ...c, active: c.to.split("?")[1].split("&").slice(1).every((kv) => sp.get(kv.split("=")[0]) === kv.split("=")[1]) }))} />
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "projects"} className={tab === "projects" ? "active" : ""} onClick={() => set("tab", "")}>المتاجر</button>
        <button role="tab" aria-selected={tab === "products"} className={tab === "products" ? "active" : ""} onClick={() => set("tab", "products")}>المنتجات</button>
      </div>
      <div className="shop-layout">
        <aside className="filters-side" aria-label="التصفية">
          <label>بحث<input value={get("q")} onChange={(e) => set("q", e.target.value)} placeholder="ابحثي…" /></label>
          <label>المديرية
            <select value={get("district")} onChange={(e) => set("district", e.target.value)}>
              <option value="">كل مديريات عدن</option>{districts.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
          <label>التصنيف
            <select value={get("category")} onChange={(e) => set("category", e.target.value)}>
              <option value="">كل التصنيفات</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
          {tab === "products" && (<>
            <div className="row"><label className="grow">من سعر<input type="number" min="0" value={get("min")} onChange={(e) => set("min", e.target.value)} /></label>
              <label className="grow">إلى<input type="number" min="0" value={get("max")} onChange={(e) => set("max", e.target.value)} /></label></div>
            <label>الترتيب
              <select value={get("sort")} onChange={(e) => set("sort", e.target.value)}>
                <option value="">الأحدث</option><option value="popular">الأكثر مبيعًا</option><option value="discount">الأعلى خصمًا</option><option value="rating">الأعلى تقييمًا</option>
                <option value="price_asc">السعر: الأقل أولاً</option><option value="price_desc">السعر: الأعلى أولاً</option>
              </select></label>
            <label className="radio"><input type="checkbox" checked={get("stock") === "1"} onChange={(e) => set("stock", e.target.checked ? "1" : "")} /> المتوفر فقط</label>
            <p className="muted small">الأسعار والتصفية بحسب عملة كل متجر.</p>
          </>)}
          <div className="ship-filters">
            <label className="radio"><input type="checkbox" checked={get("free") === "1"} onChange={(e) => set("free", e.target.checked ? "1" : "")} /><Icon name="truck" size={16} />شحن مجاني</label>
            <label className="radio"><input type="checkbox" checked={get("fast") === "1"} onChange={(e) => set("fast", e.target.checked ? "1" : "")} /><Icon name="bolt" size={16} />شحن سريع</label>
            {tab === "products" && <label className="radio"><input type="checkbox" checked={get("deals") === "1"} onChange={(e) => set("deals", e.target.checked ? "1" : "")} /><Icon name="percent" size={16} />عروض وخصومات</label>}
          </div>
          <button className="btn ghost" onClick={() => setSp(tab === "products" ? { tab } : {})}>مسح التصفية</button>
        </aside>
        <section>
          {list.error && <p className="error" role="alert">{list.error}</p>}
          {list.loading && !list.data && <GridSkeleton />}
          {list.data && <p className="muted">{list.data.meta?.total ?? 0} نتيجة</p>}
          {list.data?.data.length === 0 && <p className="empty">لا توجد نتائج مطابقة. جرّبي تغيير التصفية.</p>}
          <div className="grid">
            {tab === "projects"
              ? (list.data?.data as Project[] | undefined)?.map((p) => <ProjectCard key={p.id} p={p} />)
              : (list.data?.data as Product[] | undefined)?.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
          <Pagination meta={list.data?.meta} onPage={(p) => set("page", String(p))} />
        </section>
      </div>
    </>
  );
}
