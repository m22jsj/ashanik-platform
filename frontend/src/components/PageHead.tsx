import { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Icon from "./Icons";

/** زر رجوع ذكي: يعود للصفحة السابقة في السجل، وإن لم توجد يذهب للمسار الاحتياطي. */
export function BackButton({ to = "/", label = "رجوع" }: { to?: string; label?: string }) {
  const nav = useNavigate();
  const loc = useLocation();
  const go = () => (loc.key !== "default" ? nav(-1) : nav(to));
  return (
    <button type="button" className="back-btn" onClick={go} aria-label={label}>
      <Icon name="back" size={18} /> <span>{label}</span>
    </button>
  );
}

export interface Crumb { label: string; to?: string }

export default function PageHead({ title, back, backLabel, crumbs, actions, sub }: {
  title?: string; back?: string; backLabel?: string; crumbs?: Crumb[]; actions?: ReactNode; sub?: string;
}) {
  return (
    <div className="pagehead">
      <div className="pagehead-top">
        {back !== undefined && <BackButton to={back} label={backLabel} />}
        {crumbs && (
          <nav className="crumbs" aria-label="مسار التنقل">
            <ol>
              <li><Link to="/">الرئيسية</Link></li>
              {crumbs.map((c, i) => (
                <li key={i} aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c.to ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}</li>
              ))}
            </ol>
          </nav>
        )}
      </div>
      {(title || actions) && (
        <div className="pagehead-main">
          <div>{title && <h1>{title}</h1>}{sub && <p className="muted">{sub}</p>}</div>
          {actions && <div className="actions">{actions}</div>}
        </div>
      )}
    </div>
  );
}
