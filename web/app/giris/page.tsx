"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApp } from "@/components/Provider";

export default function Page() {
  const router = useRouter();
  const { setToken, loadBasket, changeQuantity, quantityOf } = useApp();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = { email, password };
    try {
      if (register) await api("/auth/register", { method: "POST", body });
      setToken((await api("/auth/login", { method: "POST", body })).token);
      await loadBasket();
      // Girişdən əvvəl "Səbətə at" basılmışdısa, o məhsul indi əlavə olunur.
      const pending = sessionStorage.getItem("pending");
      sessionStorage.removeItem("pending");
      if (pending) await changeQuantity({ id: pending, name: "" }, quantityOf(pending) + 1);
      router.push(pending ? "/sebet" : "/");
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <main className="wrap">
      <form className="panel auth" onSubmit={submit}>
        <h2>Xoş gəldin</h2>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!register} onClick={() => { setRegister(false); setError(""); }}>Daxil ol</button>
          <button type="button" role="tab" aria-selected={register} onClick={() => { setRegister(true); setError(""); }}>Qeydiyyat</button>
        </div>
        <div className="field"><label htmlFor="email">E-poçt</label><input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field">
          <label htmlFor="password">Parol</label>
          <div className="pw">
            <input id="password" type={shown ? "text" : "password"} required minLength={8} autoComplete={register ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="link" onClick={() => setShown(!shown)}>{shown ? "Gizlət" : "Göstər"}</button>
          </div>
          <p className="hint">{register ? "Parol ən azı 8 simvol olmalıdır." : ""}</p>
        </div>
        <button className="solid" disabled={busy}>{register ? "Qeydiyyatdan keç" : "Daxil ol"}</button>
        <p className="error" role="alert">{error}</p>
      </form>
    </main>
  );
}
