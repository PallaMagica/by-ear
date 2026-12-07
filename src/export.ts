import {
  formatTime,
  notationFor,
  STRINGS,
  STATUS,
  type Project,
  type Segment,
} from "./model";

const ascii = (text: string) =>
  text
    .replace(/♯/g, "#")
    .replace(/♭/g, "b")
    .replace(/½/g, "1/2")
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7e\n\r\t\xA0-\xFF]/g, "?");
export function segmentText(segment: Segment, tuning: string): string {
  const names =
    tuning.split(" ").length === 6 ? tuning.split(" ").reverse() : STRINGS;
  const notation = notationFor(segment),
    result: string[] = [];
  for (let offset = 0; offset < segment.tab.length; offset += 12) {
    const count = Math.min(12, segment.tab.length - offset);
    const labels = Array.from({ length: count }, (_, i) => {
      const n = notation[offset + i];
      return `${n.rest ? "R" : ""}${!n.duration ? "" : n.duration === "1" ? "1" : "1/" + n.duration}${n.dotted ? "." : ""}`;
    });
    const tokens = names.map((_, s) =>
      Array.from({ length: count }, (_, i) => {
        const n = notation[offset + i],
          f = segment.tab[offset + i][s];
        return n.rest || f === null
          ? "-"
          : `${f}${n.techniques[s] === "b½" ? "b1/2" : (n.techniques[s] ?? "")}`;
      }),
    );
    const widths = labels.map((label, i) =>
      Math.max(6, label.length + 2, ...tokens.map((row) => row[i].length + 2)),
    );
    const join = (row: string[], fill = " ") =>
      row.map((v, i) => v.padEnd(widths[i], fill)).join("");
    result.push("    " + join(labels));
    names.forEach((name, s) =>
      result.push(`${name.padEnd(3)}|${join(tokens[s], "-")}|`),
    );
    result.push("");
  }
  return result.join("\n");
}
export function projectText(project: Project): string {
  const intro = `${project.title}\n${project.artist || "Artista non indicato"}\nAccordatura (grave → acuta): ${project.tuning}\nTrascritto con By Ear\n`;
  const parts = project.segments.map(
    (s, i) =>
      `${i + 1}. ${s.title} [${formatTime(s.start, true)} - ${formatTime(s.end, true)}] — ${STATUS[s.status]}\n\n${segmentText(s, project.tuning)}${s.notes ? "\nAppunti:\n" + s.notes + "\n" : ""}`,
  );
  return (
    intro +
    "\n" +
    parts.join("\n\n") +
    "\nLegenda: durate 1, 1/2, 1/4, 1/8, 1/16; . = puntata; R = pausa.\nh = hammer-on; p = pull-off; / e \\ = slide; b = bending di un tono; b½ = semitono; ~ = vibrato.\n"
  );
}
const filename = (title: string) =>
  title
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .trim()
    .slice(0, 100) || "by-ear";
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportText(project: Project) {
  download(
    new Blob([projectText(project)], { type: "text/plain;charset=utf-8" }),
    filename(project.title) + ".txt",
  );
}
export async function exportPDF(project: Project) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  pdf.setProperties({ title: ascii(project.title), author: "By Ear" });
  let y = 18;
  const line = (text: string, size = 9, mono = false) => {
    pdf.setFont(mono ? "courier" : "helvetica", "normal");
    pdf.setFontSize(size);
    const lines: string[] = pdf.splitTextToSize(ascii(text), 174);
    for (const part of lines) {
      if (y > 277) {
        pdf.addPage();
        y = 18;
      }
      pdf.text(part, 18, y);
      y += size * 0.45 + 1;
    }
  };
  line(project.title, 18);
  line(project.artist || "Artista non indicato", 11);
  line("Accordatura (grave -> acuta): " + project.tuning, 10);
  y += 6;
  for (const [i, s] of project.segments.entries()) {
    if (y > 220) {
      pdf.addPage();
      y = 18;
    }
    line(`${i + 1}. ${s.title}`, 12);
    line(
      `${formatTime(s.start, true)} - ${formatTime(s.end, true)} | ${STATUS[s.status]}`,
      9,
    );
    y += 3;
    // Keep each six-string system on one page. Wrap note text separately.
    const systems = segmentText(s, project.tuning).trimEnd().split("\n\n");
    for (const system of systems) {
      if (y + 8 * 4.6 > 277) {
        pdf.addPage();
        y = 18;
      }
      for (const row of system.split("\n")) line(row, 8, true);
      y += 4;
    }
    if (s.notes) {
      line("Appunti", 10);
      for (const paragraph of s.notes.split("\n")) line(paragraph, 9);
    }
    y += 7;
  }
  line("Legenda: 1, 1/2, 1/4, 1/8, 1/16 = durata; . = puntata; R = pausa.", 8);
  line(
    "h hammer-on | p pull-off | / \\ slide | b bending 1 tono | b1/2 semitono | ~ vibrato",
    8,
  );
  const count = pdf.getNumberOfPages();
  for (let page = 1; page <= count; page++) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(110);
    pdf.text(`By Ear - ${page}/${count}`, 18, 289);
  }
  download(pdf.output("blob"), filename(project.title) + ".pdf");
}
