import Icon from "../components/Icons";
import PageHead from "../components/PageHead";
import { FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, imgUrl, waLink } from "../api";
import { Pic, Stars } from "../components/Cards";
import { useAsync } from "../components/useAsync";
import { useAuth } from "../context/AuthContext";
import { useCurrency } from "../context/CurrencyContext";
import { useToast } from "../context/ToastContext";
import { useShop } from "../context/ShopContext";
import type { Comment, Product } from "../types";

export default function ProductDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { format } = useCurrency();
  const { addToCart, favIds, toggleFav } = useShop();
  const toast = useToast();
  const product = useAsync(() => api<Product>(`/products/${id}`), [id]);
  const comments = useAsync(() => api<Comment[]>(`/products/${id}/comments`), [id]);
  const [body, setBody] = useState(""); const [rating, setRating] = useState("");
  const [qty, setQty] = useState(1); const [active, setActive] = useState(0);
  const [err, setErr] = useState(""); const [msg, setMsg] = useState("");

  const p = product.data;
  if (product.error) return <p className="empty">{product.error}</p>;
  if (!p) return <p className="empty">جارٍ التحميل…</p>;
  const gallery = p.images?.length ? p.images.map((i) => i.filename) : p.image ? [p.image] : [];
  const wa = waLink(p.project?.whatsapp, `مرحبًا، أرغب بالاستفسار عن «${p.name}» في عشانك`);
  const off = p.compare_at_price ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;

  const add = async (goCart: boolean) => {
    setErr(""); setMsg("");
    if (!user) return nav("/login", { state: { from: `/products/${id}` } });
    try { await addToCart(p.id, qty); if (goCart) nav("/cart"); else toast("أُضيف إلى السلة", "ok", { to: "/cart", label: "عرض السلة" }); }
    catch (x) { setErr((x as Error).message); }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    try { await api(`/products/${id}/comments`, { method: "POST", json: { body, rating } }); setBody(""); setRating(""); comments.reload(); product.reload(); }
    catch (x) { setErr((x as Error).message); }
  };
  const fav = favIds.includes(p.id);

  return (
    <>
      <PageHead back={p.project ? `/projects/${p.project.id}` : "/browse"} backLabel={p.project ? p.project.name : "المنتجات"}
        crumbs={[{ label: "المنتجات", to: "/browse?tab=products" }, ...(p.project ? [{ label: p.project.name, to: `/projects/${p.project.id}` }] : []), { label: p.name }]} />
      <section className="detail">
        <div>
          {gallery.length ? <img className="pic detail-pic" src={imgUrl(gallery[active])!} alt={p.name} /> : <Pic name={p.name} className="detail-pic" />}
          {gallery.length > 1 && <div className="thumbs">{gallery.map((g, i) => (
            <button key={g} className={i === active ? "on" : ""} onClick={() => setActive(i)} aria-label={`صورة ${i + 1}`}><img src={imgUrl(g)!} alt="" /></button>))}</div>}
        </div>
        <div>
          <h1>{p.name}</h1>
          {p.rating_count > 0 && <Stars value={p.rating_avg} count={p.rating_count} />}
          <p className="price big">{format(p.price, p.currency)}{p.compare_at_price && <s className="old">{format(p.compare_at_price, p.currency)}</s>}{off > 0 && <span className="tag gold">وفّري {off}%</span>}</p>
          {p.description && <p className="prose">{p.description}</p>}
          {p.project && <p className="muted meta"><Icon name="pin" size={15} />من <Link to={`/projects/${p.project.id}`}>{p.project.name}</Link> — {p.project.district}، عدن</p>}
          <p>{p.in_stock ? <span className="ok-text">متوفر{p.stock !== null && p.stock !== undefined && p.stock <= 5 ? ` — بقي ${p.stock} فقط` : ""}</span> : <span className="error">نفدت الكمية</span>}</p>
          {p.in_stock && (
            <div className="buy">
              <input type="number" min={1} max={p.stock ?? 99} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} aria-label="الكمية" />
              <button className="btn" onClick={() => add(false)}><Icon name="cart" size={18} />أضيفي للسلة</button>
              <button className="btn ghost" onClick={() => add(true)}><Icon name="check" size={18} />اشتري الآن</button>
            </div>
          )}
          {err && <p className="error" role="alert">{err}</p>}
          <div className="actions">
            <button className="btn ghost" onClick={async () => { if (!user) return nav("/login"); const on = await toggleFav(p.id); toast(on ? "أُضيف للمفضلة" : "أُزيل من المفضلة"); }}><Icon name="heart" size={18} fill={fav} />{fav ? "في المفضلة" : "أضيفي للمفضلة"}</button>
            {wa && <a className="btn wa" href={wa} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18} />استفسري عبر واتساب</a>}
          </div>
        </div>
      </section>

      <h2>التقييمات والتعليقات</h2>
      {user ? (
        <form onSubmit={submit} className="form inline-form">
          <textarea required value={body} onChange={(e) => setBody(e.target.value)} placeholder="شاركينا رأيكِ في المنتج" />
          <select value={rating} onChange={(e) => setRating(e.target.value)} aria-label="التقييم">
            <option value="">بدون تقييم</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} من 5</option>)}
          </select>
          <button className="btn">أضيفي تعليقًا</button>
        </form>
      ) : <p className="muted"><Link to="/login">سجّلي الدخول</Link> لإضافة تعليق.</p>}
      {comments.data?.length === 0 && <p className="empty">لا توجد تعليقات بعد. كوني أول من يعلّق.</p>}
      <ul className="comments">
        {comments.data?.map((c) => (
          <li key={c.id}>
            <strong>{c.author}</strong>{c.rating && <Stars value={c.rating} />}{c.verified && <span className="tag">مشتريّة موثّقة</span>}
            <p>{c.body}</p>
            {user && (user.id === c.user_id || user.role === "admin") && <button className="link-btn danger" onClick={async () => { await api(`/comments/${c.id}`, { method: "DELETE" }); comments.reload(); product.reload(); }}>حذف</button>}
          </li>
        ))}
      </ul>
    </>
  );
}
