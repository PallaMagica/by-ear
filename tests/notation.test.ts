import { describe, it, expect } from "vitest";
import {
  emptyColumn,
  emptyNotation,
  notationFor,
  restoreSegment,
  trashSegment,
  validateProject,
  type Project,
} from "../src/model";
import { projectText } from "../src/export";
function fixture(): Project {
  return {
    id: "legacy",
    title: "Vecchio progetto",
    artist: "Autore",
    tuning: "E A D G B e",
    createdAt: 1,
    updatedAt: 2,
    favorite: false,
    fileName: "audio.wav",
    duration: 10,
    position: 0,
    speed: 1,
    loop: true,
    activeSegmentId: "a",
    segments: [
      {
        id: "a",
        title: "Prima frase",
        start: 0,
        end: 3,
        status: "review",
        notes: "Il basso sul secondo movimento",
        tab: [[5, 3, null, null, null, null], emptyColumn()],
      },
      {
        id: "b",
        title: "Seconda frase",
        start: 3,
        end: 6,
        status: "todo",
        notes: "",
        tab: [emptyColumn()],
      },
    ],
  };
}
describe("Compatibilità, ritmo e recupero", () => {
  it("legge un progetto precedente senza inventare durate", () => {
    const p = fixture();
    expect(validateProject(p)).toBe(true);
    expect(notationFor(p.segments[0])[0].duration).toBe("");
    expect(projectText(p)).toContain("Il basso sul secondo movimento");
    expect(p.segments[0].notation).toBeUndefined();
  });
  it("recupera un passaggio nella posizione originale con note, ritmo e appunti", () => {
    const p = fixture();
    p.segments[0].notation = [
      {
        ...emptyNotation(),
        duration: "4",
        dotted: true,
        techniques: ["h", null, null, null, null, null],
      },
      emptyNotation(),
    ];
    const removed = trashSegment(p, "a");
    expect(removed.segments.map((s) => s.id)).toEqual(["b"]);
    expect(validateProject(removed)).toBe(true);
    const restored = restoreSegment(removed, "a");
    expect(restored.segments).toEqual(p.segments);
    expect(restored.activeSegmentId).toBe("a");
    expect(restored.deletedSegments).toEqual([]);
    expect(p.segments).toHaveLength(2);
  });
  it("rifiuta notazione disallineata, tecniche sconosciute e cestino corrotto", () => {
    const p = fixture();
    p.segments[0].notation = [emptyNotation()];
    expect(validateProject(p)).toBe(false);
    p.segments[0].notation = [emptyNotation(), emptyNotation()];
    (p.segments[0].notation[0].techniques as unknown[])[0] = "sconosciuta";
    expect(validateProject(p)).toBe(false);
    delete p.segments[0].notation;
    (p as any).deletedSegments = [null];
    expect(validateProject(p)).toBe(false);
  });
  it("esporta accordi, tecniche, pause e sistemi allineati", () => {
    const p = fixture();
    p.segments[0].notation = [
      {
        ...emptyNotation(),
        duration: "4",
        dotted: true,
        techniques: ["h", null, null, null, null, null],
      },
      { ...emptyNotation(), duration: "8", rest: true },
    ];
    const text = projectText(p);
    expect(text).toContain("5h");
    expect(text).toContain("1/4.");
    expect(text).toContain("R1/8");
    expect(text).toContain("Prima frase");
    expect(text).toContain("Da verificare");
    const lines = text.split("\n").filter((l) => /^[eBGDAE]\s*\|/.test(l));
    expect(
      lines
        .slice(0, 6)
        .map((l) => l.length)
        .every((n) => n === lines[0].length),
    ).toBe(true);
  });
});
