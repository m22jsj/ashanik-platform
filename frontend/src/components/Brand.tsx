import { ReactNode } from "react";
import { Link } from "react-router-dom";

export default function Brand({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  return (
    <Link to="/" className={`brand-lock ${size}`} aria-label="عشانك — الصفحة الرئيسية">
      <img src="/brand/mark.png" alt="" width={44} height={44} />
      <span className="brand">عشانك</span>
    </Link>
  );
}

/** إطار صفحات الدخول والتسجيل: لوحة بصرية بالشعار + النموذج */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="authshell">
      <aside className="authart" aria-hidden="true">
        <img src="/brand/hero.jpg" alt="" />
        <div className="authart-text"><strong>مشاريع نساء عدن</strong><span>سوق واحد يجمع براندات المحافظة ومديرياتها</span></div>
      </aside>
      <div className="authform">{children}</div>
    </div>
  );
}
