"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function Giris() {
  const [kimlik, setKimlik] = useState("");
  const [parola, setParola] = useState("");
  const [hata, setHata] = useState("");

  async function gonder(e: React.FormEvent) {
    e.preventDefault();
    setHata("");
    // "@" içeriyorsa veli (e-posta), içermiyorsa öğrenci (kullanıcı adı)
    const r = kimlik.includes("@")
      ? await authClient.signIn.email({ email: kimlik, password: parola })
      : await authClient.signIn.username({ username: kimlik, password: parola });
    if (r.error) { setHata("Giriş bilgileri hatalı."); return; }
    window.location.href = kimlik.includes("@") ? "/panel" : "/ogrenci";
  }

  return (
    <main>
      <h1>Giriş</h1>
      <form onSubmit={gonder}>
        <p><label>E-posta ya da kullanıcı adı<br /><input data-testid="kimlik" value={kimlik} onChange={(e) => setKimlik(e.target.value)} autoComplete="username" /></label></p>
        <p><label>Parola<br /><input data-testid="parola" type="password" value={parola} onChange={(e) => setParola(e.target.value)} autoComplete="current-password" /></label></p>
        <button data-testid="giris-dugme" type="submit">Giriş yap</button>
        {hata && <p data-testid="hata" role="alert">{hata}</p>}
      </form>
    </main>
  );
}
