export type Status = "todo" | "review" | "done";
export type Column = (number | null)[];
export const DURATIONS = {
  "": "Non indicata",
  "1": "Intero",
  "2": "Metà",
  "4": "Quarto",
  "8": "Ottavo",
  "16": "Sedicesimo",
} as const;
export type Duration = keyof typeof DURATIONS;
export const TECHNIQUES = {
  h: "Hammer-on",
  p: "Pull-off",
  "/": "Slide ascendente",
  "\\": "Slide discendente",
  b: "Bending di un tono",
  "b½": "Bending di un semitono",
  "~": "Vibrato",
} as const;
export type Technique = keyof typeof TECHNIQUES;
export interface Notation {
  duration: Duration;
  dotted: boolean;
  rest: boolean;
  techniques: (Technique | null)[];
}
export const emptyNotation = (): Notation => ({
  duration: "",
  dotted: false,
  rest: false,
  techniques: Array(6).fill(null),
});
export interface Segment {
  id: string;
  title: string;
  start: number;
  end: number;
  status: Status;
  notes: string;
  tab: Column[];
  notation?: Notation[];
}
export interface DeletedSegment {
  segment: Segment;
  index: number;
  deletedAt: number;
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
  deletedAt?: number;
  deletedSegments?: DeletedSegment[];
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
    p.segments.every((s) => validateSegment(s, p.duration)) &&
    (p.deletedAt === undefined || Number.isFinite(p.deletedAt)) &&
    (p.deletedSegments === undefined ||
      (Array.isArray(p.deletedSegments) &&
        p.deletedSegments.length <= 1000 &&
        p.deletedSegments.every(
          (d) =>
            d &&
            Number.isInteger(d.index) &&
            d.index >= 0 &&
            Number.isFinite(d.deletedAt) &&
            validateSegment(d.segment, p.duration),
        ))) &&
    new Set(p.segments.map((s) => s.id)).size === p.segments.length &&
    p.segments.some((s) => s.id === p.activeSegmentId)
  );
}
function validateSegment(s: Segment, duration: number): boolean {
  return (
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
    s.end <= duration + 0.01 &&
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
    ) &&
    (s.notation === undefined ||
      (Array.isArray(s.notation) &&
        s.notation.length === s.tab.length &&
        s.notation.every(validNotation)))
  );
}
export function notationFor(segment: Segment): Notation[] {
  return segment.tab.map((_, i) => segment.notation?.[i] ?? emptyNotation());
}
export function trashSegment(project: Project, segmentId: string): Project {
  const index = project.segments.findIndex((s) => s.id === segmentId);
  if (index < 0 || project.segments.length <= 1) return project;
  const segments = project.segments.filter((s) => s.id !== segmentId);
  return {
    ...project,
    updatedAt: Date.now(),
    segments,
    activeSegmentId:
      project.activeSegmentId === segmentId
        ? segments[Math.min(index, segments.length - 1)].id
        : project.activeSegmentId,
    deletedSegments: [
      ...(project.deletedSegments ?? []),
      { segment: project.segments[index], index, deletedAt: Date.now() },
    ],
  };
}
export function restoreSegment(project: Project, segmentId: string): Project {
  const entry = project.deletedSegments?.find(
    (d) => d.segment.id === segmentId,
  );
  if (
    !entry ||
    project.segments.some((s) => s.id === segmentId) ||
    project.segments.length >= 1000
  )
    return project;
  const segments = [...project.segments];
  segments.splice(Math.min(entry.index, segments.length), 0, entry.segment);
  return {
    ...project,
    updatedAt: Date.now(),
    segments,
    activeSegmentId: segmentId,
    deletedSegments: project.deletedSegments!.filter(
      (d) => d.segment.id !== segmentId,
    ),
  };
}

function validNotation(n: Notation): boolean {
  return (
    !!n &&
    Object.hasOwn(DURATIONS, n.duration) &&
    typeof n.dotted === "boolean" &&
    typeof n.rest === "boolean" &&
    Array.isArray(n.techniques) &&
    n.techniques.length === 6 &&
    n.techniques.every((t) => t === null || Object.hasOwn(TECHNIQUES, t))
  );
}
