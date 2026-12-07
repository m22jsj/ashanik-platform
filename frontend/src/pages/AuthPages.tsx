import PageHead from "../components/PageHead";
import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { AuthShell } from "../components/Brand";
import { useAuth } from "../context/AuthContext";

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/";
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [err, setErr] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    try { const u = await login(email, password); nav(u.role === "admin" ? "/admin" : from); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <AuthShell><form className="form narrow" onSubmit={submit}>
      <PageHead back="/" backLabel="الرئيسية" title="تسجيل الدخول" />
      <label>البريد الإلكتروني<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>كلمة المرور<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {err && <p className="error">{err}</p>}
      <button className="btn">دخول</button>
      <p className="muted"><Link to="/forgot-password">نسيتِ كلمة المرور؟</Link> · <Link to="/register">إنشاء حساب</Link></p>
    </form></AuthShell>
  );
}

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "", role: sp.get("role") === "owner" ? "owner" : "customer" });
  const [err, setErr] = useState("");
  const on = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    try { const u = await register(f); nav(u.role === "owner" ? "/dashboard/projects/new" : "/"); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <AuthShell><form className="form narrow" onSubmit={submit}>
      <PageHead back="/" backLabel="الرئيسية" title="إنشاء حساب" />
      <label>الاسم<input required value={f.name} onChange={on("name")} /></label>
      <label>البريد الإلكتروني<input type="email" required value={f.email} onChange={on("email")} /></label>
      <label>الهاتف / واتساب (بالرمز الدولي)<input value={f.phone} onChange={on("phone")} placeholder="967771234567" /></label>
      <label>كلمة المرور (8 أحرف على الأقل)<input type="password" minLength={8} required value={f.password} onChange={on("password")} /></label>
      <fieldset><legend>أريد أن</legend>
        <label className="radio"><input type="radio" checked={f.role === "customer"} onChange={() => setF({ ...f, role: "customer" })} /> أتسوّق من المتاجر</label>
        <label className="radio"><input type="radio" checked={f.role === "owner"} onChange={() => setF({ ...f, role: "owner" })} /> أفتح متجري وأبيع</label>
      </fieldset>
      {err && <p className="error">{err}</p>}
      <button className="btn">إنشاء الحساب</button>
    </form></AuthShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState(""); const [sent, setSent] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); await api("/auth/forgot-password", { method: "POST", json: { email } }); setSent(true); };
  return (
    <AuthShell><form className="form narrow" onSubmit={submit}>
      <PageHead back="/login" backLabel="تسجيل الدخول" title="استعادة كلمة المرور" />
      {sent ? <p className="success">إن كان البريد مسجلًا فقد أرسلنا إليه رابط الاستعادة.</p> : <>
        <label>البريد الإلكتروني<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button className="btn">إرسال الرابط</button></>}
    </form></AuthShell>
  );
}

export function ResetPassword() {
  const [sp] = useSearchParams(); const nav = useNavigate();
  const [password, setPassword] = useState(""); const [err, setErr] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    try { await api("/auth/reset-password", { method: "POST", json: { token: sp.get("token"), password } }); nav("/login"); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <AuthShell><form className="form narrow" onSubmit={submit}>
      <PageHead back="/login" backLabel="تسجيل الدخول" title="كلمة مرور جديدة" />
      <label>كلمة المرور الجديدة<input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {err && <p className="error">{err}</p>}<button className="btn">حفظ</button>
    </form></AuthShell>
  );
}
