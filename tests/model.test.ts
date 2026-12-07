import { describe, expect, it } from "vitest";
import {
  clampRange,
  formatTime,
  emptyColumn,
  setFret,
  validateProject,
} from "../src/model";
describe("Loop e tablatura", () => {
  it("formatta correttamente il passaggio al minuto successivo", () => {
    expect(formatTime(59.999, true)).toBe("1:00.00");
    expect(formatTime(59.9)).toBe("1:00");
    expect(formatTime(-3, true)).toBe("0:00.00");
  });
  it("mantiene un loop valido agli estremi del file", () => {
    expect(clampRange(-2, 1, 24)).toEqual([0, 1]);
    expect(clampRange(30, 40, 24)).toEqual([23.9, 24]);
    expect(clampRange(2, 1, 24)).toEqual([2, 2.1]);
  });
  it("compone un accordo senza sovrascrivere le altre corde e senza mutare l’originale", () => {
    const initial = [emptyColumn(), emptyColumn()];
    const first = setFret(initial, 0, 1, 3),
      chord = setFret(first, 0, 2, 2);
    expect(chord[0]).toEqual([null, 3, 2, null, null, null]);
    expect(initial[0]).toEqual(emptyColumn());
    expect(setFret(chord, 0, 1, null)[0]).toEqual([
      null,
      null,
      2,
      null,
      null,
      null,
    ]);
    expect(setFret(chord, 0, 2, 25)).toBe(chord);
  });
  it("rifiuta un progetto incompleto nel backup", () => {
    expect(validateProject({ title: "test", segments: [] })).toBe(false);
    expect(validateProject(null)).toBe(false);
  });
});
