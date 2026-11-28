"use client";
import { useState } from "react";

/** Test 8: istemci bileşeni (hidrasyon + etkileşim). */
export function Sayac() {
  const [n, setN] = useState(0);
  return (
    <p>
      <button data-testid="sayac-dugme" onClick={() => setN((v) => v + 1)}>Artır</button>{" "}
      <span data-testid="sayac-deger">{n}</span>
    </p>
  );
}
