import { describe, expect, it } from "vitest";
import { appleDate, parseGpx } from "./appleHealth";

describe("Apple Hälsa-export", () => {
  it("tolkar Apples datumformat", () => {
    expect(appleDate("2026-11-05 19:16:37 +0100")).toBe("2026-11-05T18:16:37.000Z");
  });
  it("läser GPX-punkter", () => {
    const gpx = `<gpx><trk><trkseg>
      <trkpt lon="18.0" lat="59.0"><ele>10</ele><time>2026-10-03T07:15:53Z</time></trkpt>
      <trkpt lon="18.0" lat="59.001"><ele>12</ele><time>2026-10-03T07:16:23Z</time></trkpt>
    </trkseg></trk></gpx>`;
    const pts = parseGpx(gpx);
    expect(pts).toHaveLength(2);
    expect(pts[1]).toMatchObject({ t: 30, lat: 59.001, ele: 12 });
  });
});
