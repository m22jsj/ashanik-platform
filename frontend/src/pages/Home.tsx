import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { GridSkeleton, ProjectCard } from "../components/Cards";
import Icon from "../components/Icons";
import { CategoryTiles, CHIPS, OfferCards, OfferCarousel, ProductRow, QuickChips, ShipStrip } from "../components/Storefront";
import { useAsync } from "../components/useAsync";
import { useAuth } from "../context/AuthContext";
import type { District, HomeData, Project } from "../types";

export default function Home() {
  const nav = useNavigate();
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const home = useAsync(() => api<HomeData>("/home"), []);
  const districts = useAsync(() => api<District[]>("/districts"), []);
  const featured = useAsync(() => api<Project[]>("/projects?featured=1&per_page=4"), []);
  const projects = useAsync(() => api<Project[]>("/projects?per_page=8"), []);
  const submit = (e: FormEvent) => { e.preventDefault(); nav(`/browse?tab=products&q=${encodeURIComponent(q)}`); };
  const h = home.data;

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><Icon name="sparkle" size={16} />سوق المشاريع والبراندات النسائية في عدن</span>
          <h1>مشاريع نساء عدن، في سوق واحد</h1>
          <p>تسوّقي من براندات نسائية في مديريات عدن، أو افتحي متجرك وابدئي البيع اليوم.</p>
          <form onSubmit={submit} className="searchbar" role="search">
            <Icon name="search" size={20} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحثي عن منتج أو متجر…" aria-label="بحث" />
            <button className="btn">بحث</button>
          </form>
          <div className="chips" aria-label="مديريات عدن">
            {districts.data?.map((c) => <Link key={c.id} to={`/browse?district=${c.id}`} className="chip"><Icon name="pin" size={14} />{c.name}</Link>)}
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <img src="/brand/hero.jpg" alt="" width={720} height={951} fetchPriority="high" />
          <span className="spark s1"><Icon name="heart" size={22} fill /></span>
          <span className="spark s2"><Icon name="heart" size={14} fill /></span>
          <span className="spark s3"><Icon name="sparkle" size={20} /></span>
          <span className="spark s4"><Icon name="heart" size={18} fill /></span>
        </div>
      </section>

      {h && <OfferCarousel offers={h.offers} />}
      <ShipStrip />

      <div className="section-head"><h2><Icon name="grid" size={22} />التصنيفات</h2><Link to="/browse?tab=products" className="more">عرض الكل<Icon name="arrowleft" size={16} /></Link></div>
      <CategoryTiles cats={h?.categories ?? []} />

      <QuickChips chips={CHIPS} />

      {h && (
        <OfferCards cards={[
          { title: "عروض كبرى", icon: "percent", to: "/browse?tab=products&deals=1&sort=discount", tone: "rose", product: h.deals[0] },
          { title: "ترندات", icon: "fire", to: "/browse?tab=products&sort=popular", tone: "plum", product: h.trending[0] },
          { title: "عروض براند", icon: "crown", to: "/browse", tone: "gold", product: h.brands[0] },
        ]} />
      )}
      {home.loading && !h && <GridSkeleton n={4} />}
      {h && (<>
        <ProductRow title="عروض كبرى" icon="percent" products={h.deals} to="/browse?tab=products&deals=1&sort=discount" />
        <ProductRow title="شحن مجاني" icon="truck" products={h.free_shipping} to="/browse?tab=products&free=1" />
        <ProductRow title="شحن سريع" icon="bolt" products={h.fast_shipping} to="/browse?tab=products&fast=1" />
        <ProductRow title="ترندات" icon="fire" products={h.trending} to="/browse?tab=products&sort=popular" />
        <ProductRow title="وصل حديثًا" icon="sparkle" products={h.newest} to="/browse?tab=products&sort=newest" />
      </>)}

      {featured.data && featured.data.length > 0 && (<><div className="section-head"><h2><Icon name="crown" size={22} />متاجر مميزة</h2></div><div className="grid">{featured.data.map((p) => <ProjectCard key={p.id} p={p} />)}</div></>)}
      <div className="section-head"><h2><Icon name="store" size={22} />أحدث المتاجر</h2><Link to="/browse" className="more">عرض الكل<Icon name="arrowleft" size={16} /></Link></div>
      <div className="grid">{projects.data?.map((p) => <ProjectCard key={p.id} p={p} />)}</div>

      {(!user || user.role === "customer") && (
        <section className="cta">
          <img className="cta-art" src="/brand/mark.png" alt="" width={96} height={96} loading="lazy" />
          <div><h2>عندكِ مشروع؟ ابدئي البيع من أي مديرية في عدن</h2>
            <p>أنشئي متجرك، أضيفي منتجاتك، استقبلي الطلبات وتابعي مبيعاتك — بدون تكلفة اشتراك.</p></div>
          <Link className="btn light" to="/register?role=owner">افتحي متجرك</Link>
        </section>
      )}
    </>
  );
}
