"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function Kayit() {
  const [ad, setAd] = useState("");
  const [eposta, setEposta] = useState("");
  const [parola, setParola] = useState("");
  const [hata, setHata] = useState("");

  async function gonder(e: React.FormEvent) {
    e.preventDefault();
    setHata("");
    const r = await authClient.signUp.email({ name: ad, email: eposta, password: parola });
    if (r.error) { setHata("Kayıt yapılamadı."); return; }
    window.location.href = "/panel";
  }

  return (
    <main>
      <h1>Veli kaydı</h1>
      <form onSubmit={gonder}>
        <p><label>Ad<br /><input data-testid="ad" value={ad} onChange={(e) => setAd(e.target.value)} /></label></p>
        <p><label>E-posta<br /><input data-testid="eposta" type="email" value={eposta} onChange={(e) => setEposta(e.target.value)} /></label></p>
        <p><label>Parola (en az 10 karakter)<br /><input data-testid="parola" type="password" value={parola} onChange={(e) => setParola(e.target.value)} /></label></p>
        <button data-testid="kayit-dugme" type="submit">Kaydol</button>
        {hata && <p data-testid="hata" role="alert">{hata}</p>}
      </form>
    </main>
  );
}
