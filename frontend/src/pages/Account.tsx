import PageHead from "../components/PageHead";
import { FormEvent, useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import type { User } from "../types";

export default function Account() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({ name: user!.name, phone: user!.phone ?? "", current_password: "", new_password: "" });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const on = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setMsg("");
    try { setUser(await api<User>("/auth/me", { method: "PUT", json: f })); setMsg("تم حفظ التعديلات"); setF({ ...f, current_password: "", new_password: "" }); }
    catch (x) { setErr((x as Error).message); }
  };
  return (
    <form className="form narrow" onSubmit={submit}>
      <PageHead title="بيانات الحساب" back="/" />
      <p className="muted">{user!.email}</p>
      <label>الاسم<input required value={f.name} onChange={on("name")} /></label>
      <label>الهاتف / واتساب<input value={f.phone} onChange={on("phone")} /></label>
      <label>كلمة المرور الحالية<input type="password" value={f.current_password} onChange={on("current_password")} /></label>
      <label>كلمة مرور جديدة<input type="password" minLength={8} value={f.new_password} onChange={on("new_password")} /></label>
      {err && <p className="error">{err}</p>}{msg && <p className="success">{msg}</p>}
      <button className="btn">حفظ التعديلات</button>
    </form>
  );
}
