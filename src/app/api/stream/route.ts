// Test 19: akışlı yanıt. `n` parça, parça başına `ms` bekleme. Her parça gönderim zamanını taşır.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const n = Math.min(Math.max(Number(u.searchParams.get("n") ?? 10), 1), 30);
  const ms = Math.min(Math.max(Number(u.searchParams.get("ms") ?? 1000), 50), 3000);
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (let i = 1; i <= n; i++) {
        controller.enqueue(enc.encode(`parca ${i}/${n} sunucu=${Date.now()}\n`));
        if (i < n) await new Promise((r) => setTimeout(r, ms));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}
