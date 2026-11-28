import "dotenv/config";
import { describe, expect, it } from "vitest";

describe("aile kapsamı (kapalı varsayılan)", () => {
  it("aile kimliği olmadan veri erişimi hata verir", async () => {
    const { forFamily } = await import("@/lib/scope");
    for (const bad of ["", undefined, null, "kisa", 5]) {
      expect(() => forFamily({ familyId: bad as unknown as string, role: "parent", userId: "x" }), String(bad)).toThrow(/KAPSAM_YOK/);
    }
  });
});
