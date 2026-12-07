import { ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { imgUrl } from "../api";
import { useCurrency } from "../context/CurrencyContext";
import type { Category, Offer, Product } from "../types";
import { ProductCard } from "./Cards";
import Icon from "./Icons";

export const offerLink = (o: Offer) =>
  o.product_id ? `/products/${o.product_id}` : o.project_id ? `/projects/${o.project_id}` : "/browse?tab=products&deals=1&sort=discount";

/** بانر العروض المتحرك: صورة المنتج + نص العرض، تشغيل تلقائي، أسهم، نقاط، وسحب باللمس. */
export function OfferCarousel({ offers }: { offers: Offer[] }) {
  const { format } = useCurrency();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<number | null>(null);
  const n = offers.length;
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (n < 2 || paused || reduce) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 5500);
    return () => clearInterval(t);
  }, [n, paused, reduce]);
  useEffect(() => { if (i >= n) setI(0); }, [n, i]);
  if (!n) return null;

  const go = (d: number) => setI((x) => (x + d + n) % n);
  return (
    <section className="carousel" aria-roledescription="carousel" aria-label="العروض والخصومات"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { if (touch.current === null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
      <div className="carousel-track" style={{ transform: `translateX(${i * 100}%)` }} aria-live={paused ? "polite" : "off"}>
        {offers.map((o, idx) => {
          const p = o.product;
          const off = p?.compare_at_price ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;
          return (
            <Link key={o.id} to={offerLink(o)} className={`slide theme-${o.theme} ${idx === i ? "on" : ""}`}
              tabIndex={idx === i ? 0 : -1} aria-hidden={idx !== i} aria-roledescription="slide" aria-label={`${idx + 1} من ${n}: ${o.title}`}>
              <div className="slide-copy">
                {o.project && <span className="slide-eyebrow"><Icon name="store" size={14} />{o.project}</span>}
                {o.badge_text && <strong className="slide-badge">{o.badge_text}</strong>}
                <h2 className="slide-title">{o.title}</h2>
                {o.subtitle && <p className="slide-sub">{o.subtitle}</p>}
                {p && <p className="slide-price"><b>{format(p.price, p.currency)}</b>{p.compare_at_price ? <s>{format(p.compare_at_price, p.currency)}</s> : null}{off > 0 && <em>-{off}%</em>}</p>}
                <span className="slide-cta">تسوّقي الآن<Icon name="arrowleft" size={16} /></span>
              </div>
              <div className="slide-art" aria-hidden="true">
                <span className="blob b1" /><span className="blob b2" />
                {o.image ? <img className="slide-img" src={imgUrl(o.image)!} alt="" loading={idx === 0 ? "eager" : "lazy"} /> : <img className="slide-mark" src="/brand/mark.png" alt="" />}
                <span className="confetti c1"><Icon name="sparkle" size={20} /></span><span className="confetti c2"><Icon name="heart" size={14} fill /></span><span className="confetti c3"><Icon name="gift" size={22} /></span>
              </div>
            </Link>
          );
        })}
      </div>
      {n > 1 && (<>
        <button className="car-btn next" onClick={() => go(1)} aria-label="العرض التالي"><Icon name="chevron" size={22} /></button>
        <button className="car-btn prev" onClick={() => go(-1)} aria-label="العرض السابق"><Icon name="chevron" size={22} /></button>
        <div className="dots" role="tablist" aria-label="اختيار العرض">
          {offers.map((o, idx) => <button key={o.id} role="tab" aria-selected={idx === i} aria-label={`العرض ${idx + 1}`} className={idx === i ? "on" : ""} onClick={() => setI(idx)} />)}
        </div>
      </>)}
    </section>
  );
}

/** شريط معلومات الشحن (مجاني / سريع) */
export function ShipStrip() {
  return (
    <div className="ship-strip">
      <Link to="/browse?tab=products&free=1" className="ship-cell"><span className="ship-ico free"><Icon name="truck" size={22} /></span>
        <div><strong>شحن مجاني</strong><span>من متاجر مختارة — أو فوق حدّ كل متجر</span></div></Link>
      <Link to="/browse?tab=products&fast=1" className="ship-cell"><span className="ship-ico fast"><Icon name="bolt" size={22} /></span>
        <div><strong>شحن سريع</strong><span>توصيل خلال ساعات داخل عدن</span></div></Link>
    </div>
  );
}

/** تصنيفات بصور (صفّان قابلان للتمرير أفقيًا) */
export function CategoryTiles({ cats }: { cats: Category[] }) {
  if (!cats.length) return null;
  return (
    <div className="cat-tiles" role="list" aria-label="التصنيفات">
      {cats.map((c) => (
        <Link key={c.id} to={`/browse?tab=products&category=${c.id}`} className="cat-tile" role="listitem">
          <span className="cat-img">
            {c.image ? <img src={imgUrl(c.image)!} alt="" loading="lazy" /> : <span className="cat-fallback"><Icon name={c.icon} size={34} /></span>}
          </span>
          <span className="cat-name">{c.name}</span>
        </Link>
      ))}
    </div>
  );
}

export interface Chip { label: string; icon: string; to: string; active?: boolean }
export function QuickChips({ chips }: { chips: Chip[] }) {
  return (
    <div className="quick-chips" role="list">
      {chips.map((c) => <Link key={c.label} to={c.to} role="listitem" className={`qchip ${c.active ? "on" : ""}`} aria-current={c.active ? "true" : undefined}><Icon name={c.icon} size={16} />{c.label}</Link>)}
    </div>
  );
}

export const CHIPS: Omit<Chip, "active">[] = [
  { label: "الأكثر مبيعًا", icon: "fire", to: "/browse?tab=products&sort=popular" },
  { label: "خصومات", icon: "percent", to: "/browse?tab=products&deals=1&sort=discount" },
  { label: "وصل حديثًا", icon: "sparkle", to: "/browse?tab=products&sort=newest" },
  { label: "شحن مجاني", icon: "truck", to: "/browse?tab=products&free=1" },
  { label: "شحن سريع", icon: "bolt", to: "/browse?tab=products&fast=1" },
];

/** بطاقات تصنيفات العروض (عروض كبرى / ترندات / عروض براند) */
export function OfferCards({ cards }: { cards: { title: string; icon: string; to: string; tone: string; product?: Product }[] }) {
  const { format } = useCurrency();
  return (
    <div className="offer-cards">
      {cards.map((c) => {
        const p = c.product;
        const off = p?.compare_at_price ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;
        return (
          <Link key={c.title} to={c.to} className={`ocard tone-${c.tone}`}>
            <h3><Icon name={c.icon} size={18} />{c.title}</h3>
            <div className="ocard-img">{p?.image ? <img src={imgUrl(p.image)!} alt="" loading="lazy" /> : <img className="ocard-mark" src="/brand/mark.png" alt="" loading="lazy" />}</div>
            {p ? <p className="ocard-price"><b>{format(p.price, p.currency)}</b>{off > 0 && <em>-{off}%</em>}</p> : <p className="ocard-price muted">قريبًا</p>}
          </Link>
        );
      })}
    </div>
  );
}

/** صف منتجات أفقي قابل للتمرير */
export function ProductRow({ title, icon, products, to }: { title: string; icon: string; products: Product[]; to: string }) {
  if (!products.length) return null;
  return (
    <section className="prow-wrap">
      <div className="section-head"><h2><Icon name={icon} size={22} />{title}</h2><Link to={to} className="more">عرض الكل<Icon name="arrowleft" size={16} /></Link></div>
      <div className="prow">{products.map((p) => <div key={p.id} className="prow-item"><ProductCard p={p} /></div>)}</div>
    </section>
  );
}

export const Section = ({ children }: { children: ReactNode }) => <div className="home-section">{children}</div>;
