import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api, apiFull } from "../api";
import { useAuth } from "../context/AuthContext";
import { ORIGINAL, useCurrency } from "../context/CurrencyContext";
import { useShop } from "../context/ShopContext";
import type { Notice, Offer } from "../types";
import Brand from "./Brand";
import Icon from "./Icons";

function Ticker() {
  const [offers, setOffers] = useState<Offer[]>([]);
  useEffect(() => { api<Offer[]>("/offers").then(setOffers).catch(() => {}); }, []);
  if (!offers.length) return null;
  return (
    <div className="ticker" aria-label="العروض والخصومات">
      <div className="ticker-track">
        {[...offers, ...offers].map((o, i) => (
          <span key={i} className="ticker-item">{o.project_id ? <Link to={`/projects/${o.project_id}`}>{o.text}</Link> : o.text}</span>
        ))}
      </div>
    </div>
  );
}

function Bell() {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const load = () => apiFull<Notice[]>("/notifications").then((r) => { setItems(r.data); setUnread(r.unread ?? 0); }).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, []);
  const toggle = async () => {
    setOpen(!open);
    if (!open && unread) { await api("/notifications/read", { method: "POST", json: {} }); setUnread(0); }
  };
  return (
    <div className="bell" ref={box}>
      <button className="icon-btn" onClick={toggle} aria-label="الإشعارات" aria-expanded={open}><Icon name="bell" />{unread > 0 && <b className="dot">{unread}</b>}</button>
      {open && (
        <div className="dropdown" role="menu">
          <div className="dropdown-head">الإشعارات</div>
          {items.length === 0 && <p className="muted pad">لا توجد إشعارات حتى الآن.</p>}
          {items.map((n) => (
            <button key={n.id} className={`notice ${n.is_read ? "" : "new"}`} onClick={() => { setOpen(false); if (n.link) nav(n.link); }}>
              <strong>{n.title}</strong>{n.body && <span className="muted">{n.body}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { currency, setCurrency, labels } = useCurrency();
  const { cartCount } = useShop();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [q, setQ] = useState("");
  const isSeller = user && user.role !== "customer";

  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  const search = (e: FormEvent) => { e.preventDefault(); nav(`/browse?tab=products&q=${encodeURIComponent(q)}`); };

  return (
    <>
      <a href="#main" className="skip">تخطي إلى المحتوى</a>
      <Ticker />
      <header className="topbar">
        <div className="topbar-in">
          <Brand />
          <form onSubmit={search} className="topsearch" role="search">
            <Icon name="search" size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحثي عن منتج أو متجر…" aria-label="بحث" />
          </form>
          <nav className="mainnav" aria-label="التنقل الرئيسي">
            <NavLink to="/browse">تسوّقي</NavLink>
            {isSeller && <NavLink to="/dashboard">متجري</NavLink>}
            {user?.role === "admin" && <NavLink to="/admin">الإدارة</NavLink>}
          </nav>
          <div className="topbar-end">
            <select className="cur" aria-label="عملة عرض الأسعار" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value={ORIGINAL}>عملة المتجر</option>
              {Object.entries(labels).map(([k, v]) => <option key={k} value={k}>{k} — {v}</option>)}
            </select>
            {user ? (
              <>
                <Link to="/favorites" className="icon-btn hide-sm" aria-label="المفضلة"><Icon name="heart" /></Link>
                <Link to="/cart" className="icon-btn" aria-label="السلة"><Icon name="cart" />{cartCount > 0 && <b className="dot" key={cartCount}>{cartCount}</b>}</Link>
                <Bell />
                <Link to="/orders" className="link-btn hide-sm">طلباتي</Link>
                <Link to="/account" className="avatar hide-sm" aria-label="حسابي" title={user.name}>{user.name.trim().charAt(0)}</Link>
                <button className="btn ghost sm hide-sm" onClick={() => { logout(); nav("/"); }}><Icon name="logout" size={16} />خروج</button>
              </>
            ) : (
              <><Link to="/login" className="link-btn">دخول</Link><Link to="/register" className="btn sm">حساب جديد</Link></>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="page" key={pathname}><Outlet /></main>

      <footer className="footer">
        <div className="footer-in">
          <div><Brand size="sm" /><p className="muted">سوق عدن للمشاريع والبراندات النسائية.</p></div>
          <div><h4>للزبونات</h4><Link to="/browse">تسوّقي</Link><Link to="/favorites">المفضلة</Link><Link to="/orders">طلباتي</Link></div>
          <div><h4>لصاحبات المشاريع</h4><Link to="/register?role=owner">افتحي متجرك</Link><Link to="/dashboard">لوحة المتجر</Link></div>
        </div>
        <p className="muted copy">© {new Date().getFullYear()} عشانك</p>
      </footer>

      <nav className="tabbar" aria-label="التنقل السفلي">
        <NavLink to="/" end><Icon name="home" /><span>الرئيسية</span></NavLink>
        <NavLink to="/browse"><Icon name="shop" /><span>تسوّقي</span></NavLink>
        <NavLink to="/cart" className="cartlink"><Icon name="cart" />{cartCount > 0 && <b className="dot">{cartCount}</b>}<span>السلة</span></NavLink>
        {isSeller ? <NavLink to="/dashboard"><Icon name="store" /><span>متجري</span></NavLink> : <NavLink to="/orders"><Icon name="orders" /><span>طلباتي</span></NavLink>}
        <NavLink to={user ? "/account" : "/login"}><Icon name="user" /><span>{user ? "حسابي" : "دخول"}</span></NavLink>
      </nav>
    </>
  );
}
