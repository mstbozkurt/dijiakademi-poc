import Link from "next/link";
import { Sayac } from "@/components/Sayac";

// Test 4 (SSR): her istekte sunucuda yeniden üretilir.
export const dynamic = "force-dynamic";

export default function Home() {
  const bozuk: number = "bu bir tip hatasidir"; // DA-001-P01 test 25: bilerek bozuk surum
  return (
    <main>
      <h1>DijiAkademi POC</h1>
      <p>Sunucu zamanı: <span data-testid="sunucu-zamani">{new Date().toISOString()}</span></p>
      <p>Rastgele: <span data-testid="rastgele">{Math.random().toString(36).slice(2)}</span></p>
      <Sayac />
      <p><Link href="/giris">Giriş</Link> · <Link href="/kayit">Veli kaydı</Link> · <Link href="/panel">Veli paneli</Link> · <Link href="/ogrenci">Öğrenci sayfası</Link></p>
    </main>
  );
}
