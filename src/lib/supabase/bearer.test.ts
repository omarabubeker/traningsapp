import { describe, expect, it } from "vitest";
import { bearer } from "./bearer";

describe("bearer", () => {
  it("läser token ur headern", () => {
    expect(bearer("Bearer abc.def.ghi")).toBe("abc.def.ghi");
    expect(bearer("bearer  xyz")).toBe("xyz");
  });
  it("ger null utan giltig header", () => {
    expect(bearer(null)).toBeNull();
    expect(bearer("")).toBeNull();
    expect(bearer("Basic abc")).toBeNull();
    expect(bearer("Bearer")).toBeNull();
    expect(bearer("Bearer a b")).toBeNull();
  });
});
