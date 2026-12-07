export type Status = "todo" | "review" | "done";
export type Column = (number | null)[];
export interface Segment {
  id: string;
  title: string;
  start: number;
  end: number;
  status: Status;
  notes: string;
  tab: Column[];
}
export interface Project {
  id: string;
  title: string;
  artist: string;
  tuning: string;
  createdAt: number;
  updatedAt: number;
  favorite: boolean;
  fileName: string;
  duration: number;
  position: number;
  speed: number;
  loop: boolean;
  activeSegmentId: string;
  segments: Segment[];
  demo?: boolean;
}
export const STRINGS = ["e", "B", "G", "D", "A", "E"];
export const STATUS: Record<Status, string> = {
  todo: "Da completare",
  review: "Da verificare",
  done: "Completata",
};
export const emptyColumn = (): Column => Array(6).fill(null);
export const uid = () => crypto.randomUUID();
export function newSegment(start: number, end: number, index: number): Segment {
  return {
    id: uid(),
    title: `Passaggio ${String(index).padStart(2, "0")}`,
    start,
    end,
    status: "todo",
    notes: "",
    tab: Array.from({ length: 16 }, emptyColumn),
  };
}
export function formatTime(seconds: number, precision = false) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const scale = precision ? 100 : 1;
  const ticks = Math.round(safe * scale);
  return `${Math.floor(ticks / (60 * scale))}:${((ticks % (60 * scale)) / scale).toFixed(precision ? 2 : 0).padStart(precision ? 5 : 2, "0")}`;
}
export function clampRange(
  start: number,
  end: number,
  duration: number,
): [number, number] {
  const limit = Math.max(0.1, duration);
  const a = Math.min(Math.max(0, start), limit - 0.1);
  return [a, Math.min(limit, Math.max(a + 0.1, end))];
}
export function setFret(
  tab: Column[],
  column: number,
  string: number,
  fret: number | null,
): Column[] {
  if (
    column < 0 ||
    column >= tab.length ||
    string < 0 ||
    string > 5 ||
    (fret !== null && (!Number.isInteger(fret) || fret < 0 || fret > 24))
  )
    return tab;
  return tab.map((c, i) =>
    i === column ? c.map((f, j) => (j === string ? fret : f)) : c,
  );
}
export function validateProject(value: unknown): value is Project {
  if (!value || typeof value !== "object") return false;
  const p = value as Project;
  return (
    typeof p.id === "string" &&
    p.id.length < 100 &&
    typeof p.title === "string" &&
    p.title.length <= 200 &&
    typeof p.artist === "string" &&
    typeof p.tuning === "string" &&
    typeof p.fileName === "string" &&
    typeof p.favorite === "boolean" &&
    typeof p.loop === "boolean" &&
    typeof p.activeSegmentId === "string" &&
    [p.duration, p.position, p.speed, p.createdAt, p.updatedAt].every(
      Number.isFinite,
    ) &&
    p.duration >= 0.1 &&
    p.position >= 0 &&
    p.position <= p.duration &&
    p.speed >= 0.25 &&
    p.speed <= 1.5 &&
    Array.isArray(p.segments) &&
    p.segments.length > 0 &&
    p.segments.length <= 1000 &&
    p.segments.every(
      (s) =>
        !!s &&
        typeof s === "object" &&
        typeof s.id === "string" &&
        typeof s.title === "string" &&
        typeof s.notes === "string" &&
        ["todo", "review", "done"].includes(s.status) &&
        Number.isFinite(s.start) &&
        Number.isFinite(s.end) &&
        s.start >= 0 &&
        s.end > s.start &&
        s.end <= p.duration + 0.01 &&
        Array.isArray(s.tab) &&
        s.tab.length > 0 &&
        s.tab.length <= 256 &&
        s.tab.every(
          (c) =>
            Array.isArray(c) &&
            c.length === 6 &&
            c.every(
              (f) => f === null || (Number.isInteger(f) && f >= 0 && f <= 24),
            ),
        ),
    ) &&
    new Set(p.segments.map((s) => s.id)).size === p.segments.length &&
    p.segments.some((s) => s.id === p.activeSegmentId)
  );
}
