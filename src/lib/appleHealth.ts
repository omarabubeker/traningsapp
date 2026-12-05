// Läser en Apple Hälsa-export (export.zip) strömmande i webbläsaren.
// Bara träningspass och deras GPS-rutter plockas ut; inget skickas någonstans härifrån.
import { Unzip, UnzipInflate } from "fflate";
import { SaxesParser } from "saxes";
import type { TrackPoint } from "@shared/running";
import { buildHealthActivity, toMeters, type HealthActivityRow } from "@shared/healthWorkout";

type RawWorkout = {
  attrs: Record<string, string>;
  stats: Record<string, Record<string, string>>;
  meta: Record<string, string>;
  routePath: string | null;
};

export type ActivityRow = HealthActivityRow;

/** "2026-11-05 19:16:42 +0100" → ISO-sträng. */
export function appleDate(s: string): string {
  const m = s.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) ([+-]\d\d)(\d\d)$/);
  return new Date(m ? `${m[1]}T${m[2]}${m[3]}:${m[4]}` : s).toISOString();
}

/** Parsar GPX-text från Apple (trkpt med lat/lon, ele och time). */
export function parseGpx(text: string): TrackPoint[] {
  const pts: TrackPoint[] = [];
  const re = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/g;
  let t0: number | null = null;
  for (const m of text.matchAll(re)) {
    const lat = Number(m[1].match(/lat="([^"]+)"/)?.[1]);
    const lng = Number(m[1].match(/lon="([^"]+)"/)?.[1]);
    const ele = m[2].match(/<ele>([^<]+)<\/ele>/)?.[1];
    const time = m[2].match(/<time>([^<]+)<\/time>/)?.[1];
    if (!isFinite(lat) || !isFinite(lng) || !time) continue;
    const ts = Date.parse(time) / 1000;
    t0 ??= ts;
    pts.push({ t: ts - t0, lat, lng, ele: ele !== undefined ? Number(ele) : undefined });
  }
  return pts;
}

export type Progress = { bytes: number; total: number; workouts: number };

/** Strömmar zip-filen och returnerar alla träningspass med rutter. */
export async function parseAppleHealthExport(
  stream: ReadableStream<Uint8Array>,
  total: number,
  onProgress: (p: Progress) => void = () => {},
): Promise<{ workouts: RawWorkout[]; gpx: Map<string, string> }> {
  const workouts: RawWorkout[] = [];
  const gpxChunks = new Map<string, Uint8Array[]>();
  let cur: RawWorkout | null = null;
  let failure: unknown = null;

  const parser = new SaxesParser();
  parser.on("opentag", (tag) => {
    const a = tag.attributes as Record<string, string>;
    if (tag.name === "Workout") cur = { attrs: a, stats: {}, meta: {}, routePath: null };
    else if (cur) {
      if (tag.name === "WorkoutStatistics") cur.stats[(a.type ?? "").replace("HKQuantityTypeIdentifier", "")] = a;
      else if (tag.name === "MetadataEntry") cur.meta[a.key] = a.value;
      else if (tag.name === "FileReference") cur.routePath = a.path;
    }
  });
  parser.on("closetag", (tag) => {
    if (tag.name === "Workout" && cur) {
      workouts.push(cur);
      cur = null;
    }
  });
  parser.on("error", (e) => (failure ??= e));

  const decoder = new TextDecoder();
  const unzip = new Unzip();
  unzip.register(UnzipInflate);
  unzip.onfile = (f) => {
    if (/(^|\/)export\.xml$/.test(f.name)) {
      f.ondata = (err, chunk, final) => {
        if (err) return void (failure ??= err);
        try {
          parser.write(decoder.decode(chunk, { stream: !final }));
          if (final) parser.close();
        } catch (e) {
          failure ??= e;
        }
      };
      f.start();
    } else if (/workout-routes\/[^/]+\.gpx$/.test(f.name)) {
      const parts: Uint8Array[] = [];
      gpxChunks.set(f.name.slice(f.name.indexOf("/workout-routes/")), parts);
      f.ondata = (err, chunk) => {
        if (err) return void (failure ??= err);
        parts.push(chunk);
      };
      f.start();
    }
  };

  const reader = stream.getReader();
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (value) bytes += value.length;
    unzip.push(value ?? new Uint8Array(0), done);
    if (failure) throw failure;
    onProgress({ bytes, total, workouts: workouts.length });
    if (done) break;
  }

  const gpx = new Map<string, string>();
  for (const [name, parts] of gpxChunks) {
    const len = parts.reduce((s, p) => s + p.length, 0);
    const buf = new Uint8Array(len);
    let o = 0;
    for (const p of parts) {
      buf.set(p, o);
      o += p.length;
    }
    gpx.set(name, new TextDecoder().decode(buf));
  }
  return { workouts, gpx };
}

/** Gör om råa pass till rader för tabellen `activities`. */
export function toActivityRows(workouts: RawWorkout[], gpx: Map<string, string>): ActivityRow[] {
  return workouts.map((w) => {
    const durNum = Number(w.attrs.duration);
    const distStat = w.stats.DistanceWalkingRunning ?? w.stats.DistanceCycling ?? w.stats.DistanceSwimming;
    const hr = w.stats.HeartRate;
    const elevMeta = w.meta.HKElevationAscended?.match(/^([\d.]+)\s*(cm|m)?/);
    const text = w.routePath ? gpx.get(w.routePath) : undefined;
    return buildHealthActivity({
      rawType: (w.attrs.workoutActivityType ?? "").replace("HKWorkoutActivityType", ""),
      start: appleDate(w.attrs.startDate),
      end: w.attrs.endDate ? appleDate(w.attrs.endDate) : null,
      durationS: isFinite(durNum) ? (w.attrs.durationUnit === "s" ? durNum : w.attrs.durationUnit === "hr" ? durNum * 3600 : durNum * 60) : null,
      distanceM: toMeters(distStat?.sum, distStat?.unit) ?? toMeters(w.attrs.totalDistance, w.attrs.totalDistanceUnit),
      kcal: Number(w.stats.ActiveEnergyBurned?.sum ?? w.attrs.totalEnergyBurned) || null,
      avgHr: hr?.average ? Number(hr.average) : null,
      maxHr: hr?.maximum ? Number(hr.maximum) : null,
      elevationM: elevMeta ? Number(elevMeta[1]) / (elevMeta[2] === "cm" ? 100 : 1) : null,
      indoor: w.meta.HKIndoorWorkout === "1",
      track: text ? parseGpx(text) : [],
    });
  });
}
