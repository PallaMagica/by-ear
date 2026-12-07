import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Columns3,
  Eraser,
  Plus,
  Trash2,
  Undo2,
  Redo2,
} from "lucide-react";
import {
  emptyColumn,
  emptyNotation,
  notationFor,
  DURATIONS,
  TECHNIQUES,
  setFret,
  STRINGS,
  type Column,
  type Segment,
  type Notation,
  type Technique,
  type Duration,
} from "./model";
export function TabEditor({
  segment,
  tuning,
  onChange,
}: {
  segment: Segment;
  tuning: string;
  onChange: (patch: Pick<Segment, "tab" | "notation">) => void;
}) {
  const [selected, setSelected] = useState<[number, number]>([0, 0]),
    [chord, setChord] = useState(false),
    [high, setHigh] = useState(false);
  type Snapshot = Pick<Segment, "tab" | "notation">;
  const [history, setHistory] = useState<Snapshot[]>([]),
    [future, setFuture] = useState<Snapshot[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const [column, string] = selected;
  const notation = notationFor(segment),
    selectedNotation = notation[column] ?? emptyNotation();
  const snapshot = (): Snapshot => ({
    tab: segment.tab,
    notation: segment.notation,
  });
  const stringNames =
    tuning.split(" ").length === 6 ? tuning.split(" ").reverse() : STRINGS;
  useEffect(() => {
    setSelected(([c, s]) => [Math.min(c, segment.tab.length - 1), s]);
  }, [segment.tab.length]);
  useEffect(() => {
    const container = grid.current;
    const input = container?.querySelector<HTMLInputElement>(
      `[data-cell="${column}-${string}"]`,
    );
    if (!container || !input) return;
    const parent = container.getBoundingClientRect(),
      cell = input.getBoundingClientRect();
    if (cell.left < parent.left + 35)
      container.scrollLeft += cell.left - parent.left - 35;
    else if (cell.right > parent.right - 10)
      container.scrollLeft += cell.right - parent.right + 10;
  }, [column, string]);
  function commit(tab: Column[], nextNotation = notation) {
    setHistory((h) => [...h.slice(-49), snapshot()]);
    setFuture([]);
    onChange({ tab, notation: nextNotation });
  }
  function changeNotation(patch: Partial<Notation>) {
    if (patch.duration === "") patch.dotted = false;
    commit(
      segment.tab,
      notation.map((n, i) => (i === column ? { ...n, ...patch } : n)),
    );
  }
  function writeFret(c: number, s: number, fret: number | null) {
    const next = notation.map((n, i) =>
      i === c
        ? {
            ...n,
            rest: fret === null ? n.rest : false,
            techniques: n.techniques.map((t, j) =>
              s === j && fret === null ? null : t,
            ),
          }
        : n,
    );
    commit(setFret(segment.tab, c, s, fret), next);
  }
  function focus(c: number, s: number) {
    setSelected([c, s]);
    grid.current
      ?.querySelector<HTMLInputElement>(`[data-cell="${c}-${s}"]`)
      ?.focus();
  }
  function enter(fret: number | null) {
    writeFret(column, string, fret);
    if (!chord && fret !== null)
      setSelected([Math.min(segment.tab.length - 1, column + 1), string]);
  }
  function undo() {
    if (!history.length) return;
    setFuture((f) => [snapshot(), ...f]);
    onChange(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
  }
  function redo() {
    if (!future.length) return;
    setHistory((h) => [...h, snapshot()]);
    onChange(future[0]);
    setFuture((f) => f.slice(1));
  }
  return (
    <section className="panel tab-panel" aria-label="Editor di tablatura">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">TRASCRIVI</span>
          <h2>Trova le note. Fissa le idee.</h2>
        </div>
        <div className="editor-tools">
          <button
            className="icon-button"
            aria-label="Annulla modifica tablatura"
            disabled={!history.length}
            onClick={undo}
          >
            <Undo2 size={17} />
          </button>
          <button
            className="icon-button"
            aria-label="Ripeti modifica tablatura"
            disabled={!future.length}
            onClick={redo}
          >
            <Redo2 size={17} />
          </button>
        </div>
      </div>
      <div className="tab-toolbar">
        <span>Chitarra · 6 corde</span>
        <button
          className={`small-button ${chord ? "active" : ""}`}
          aria-pressed={chord}
          onClick={() => setChord(!chord)}
        >
          <Columns3 size={15} /> Modalità accordo
        </button>
      </div>
      <div className="tab-scroll" ref={grid}>
        <div
          className="tab-grid"
          style={{
            gridTemplateColumns: `28px repeat(${segment.tab.length}, 44px)`,
          }}
        >
          <div className="tab-corner" />
          {segment.tab.map((_, c) => (
            <div
              className={`column-number ${c === column ? "selected-number" : ""}`}
              key={c}
            >
              <span>{c + 1}</span>
              <small aria-label={`Ritmo colonna ${c + 1}`}>
                {notation[c].rest ? "R " : ""}
                {notation[c].duration
                  ? notation[c].duration === "1"
                    ? "1"
                    : `1/${notation[c].duration}`
                  : "—"}
                {notation[c].dotted ? " ·" : ""}
              </small>
            </div>
          ))}
          {stringNames.map((name, s) => (
            <div className="string-row" key={s}>
              <span className="string-label">{name}</span>
              {segment.tab.map((col, c) => (
                <div
                  key={c}
                  className={`tab-cell ${c === column ? "selected-column" : ""} ${c % 4 === 0 ? "bar-start" : ""} ${notation[c].rest ? "rest-cell" : ""}`}
                >
                  <input
                    data-cell={`${c}-${s}`}
                    className={
                      c === column && s === string ? "selected-cell" : ""
                    }
                    aria-label={`Corda ${s + 1}, colonna ${c + 1}`}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={col[s] ?? ""}
                    maxLength={2}
                    onFocus={() => setSelected([c, s])}
                    onChange={(e) => {
                      if (
                        /^\d{0,2}$/.test(e.target.value) &&
                        Number(e.target.value) <= 24
                      )
                        writeFret(
                          c,
                          s,
                          e.target.value === "" ? null : Number(e.target.value),
                        );
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                        e.preventDefault();
                        focus(
                          Math.max(
                            0,
                            Math.min(
                              segment.tab.length - 1,
                              c + (e.key === "ArrowRight" ? 1 : -1),
                            ),
                          ),
                          s,
                        );
                      }
                      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                        e.preventDefault();
                        focus(
                          c,
                          Math.max(
                            0,
                            Math.min(5, s + (e.key === "ArrowDown" ? 1 : -1)),
                          ),
                        );
                      }
                      if (e.key === "Enter") {
                        e.preventDefault();
                        focus(
                          chord ? c : Math.min(segment.tab.length - 1, c + 1),
                          chord ? Math.min(5, s + 1) : s,
                        );
                      }
                      if (
                        (e.metaKey || e.ctrlKey) &&
                        e.key.toLowerCase() === "z"
                      ) {
                        e.preventDefault();
                        e.shiftKey ? redo() : undo();
                      }
                    }}
                  />
                  {col[s] !== null &&
                    notation[c].techniques[s] &&
                    !notation[c].rest && (
                      <span
                        className="note-technique"
                        aria-label={`${TECHNIQUES[notation[c].techniques[s]!]} corda ${s + 1}, colonna ${c + 1}`}
                      >
                        {notation[c].techniques[s]}
                      </span>
                    )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="tab-bottom">
        <span>
          Colonna {column + 1} · corda {string + 1}
          {chord ? " · resta sulla colonna" : ""}
        </span>
        <div>
          <button
            className="small-button"
            disabled={segment.tab.length >= 256}
            onClick={() =>
              commit(
                [
                  ...segment.tab,
                  ...Array.from(
                    { length: Math.min(4, 256 - segment.tab.length) },
                    emptyColumn,
                  ),
                ],
                [
                  ...notation,
                  ...Array.from(
                    { length: Math.min(4, 256 - segment.tab.length) },
                    emptyNotation,
                  ),
                ],
              )
            }
          >
            <Plus size={14} />4 colonne
          </button>
          <button
            className="icon-button"
            aria-label="Elimina colonna selezionata"
            disabled={segment.tab.length <= 1}
            onClick={() => {
              commit(
                segment.tab.filter((_, i) => i !== column),
                notation.filter((_, i) => i !== column),
              );
              setSelected([Math.max(0, column - 1), string]);
            }}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
      <div className="notation-tools" aria-label="Ritmo e tecniche">
        <div className="notation-heading">
          <span>RITMO E TECNICHE</span>
          <small>
            Colonna {column + 1} · corda {string + 1}
          </small>
        </div>
        <div className="notation-fields">
          <label>
            Durata
            <select
              aria-label="Durata della colonna"
              value={selectedNotation.duration}
              onChange={(e) =>
                changeNotation({ duration: e.target.value as Duration })
              }
            >
              {Object.entries(DURATIONS).map(([v, label]) => (
                <option key={v} value={v}>
                  {v ? `${v === "1" ? "1" : `1/${v}`} · ` : ""}
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            className={`small-button ${selectedNotation.dotted ? "active" : ""}`}
            aria-pressed={selectedNotation.dotted}
            disabled={!selectedNotation.duration}
            onClick={() => changeNotation({ dotted: !selectedNotation.dotted })}
          >
            Puntata
          </button>
          <button
            className={`small-button ${selectedNotation.rest ? "active" : ""}`}
            aria-label="Pausa della colonna"
            aria-pressed={selectedNotation.rest}
            onClick={() => changeNotation({ rest: !selectedNotation.rest })}
          >
            Pausa
          </button>
          <label className="technique-field">
            Tecnica della nota
            <select
              aria-label="Tecnica della nota"
              disabled={
                segment.tab[column]?.[string] === null || selectedNotation.rest
              }
              value={selectedNotation.techniques[string] ?? ""}
              onChange={(e) =>
                changeNotation({
                  techniques: selectedNotation.techniques.map((t, s) =>
                    s === string
                      ? ((e.target.value || null) as Technique | null)
                      : t,
                  ),
                })
              }
            >
              <option value="">Nessuna</option>
              {Object.entries(TECHNIQUES).map(([v, label]) => (
                <option key={v} value={v}>
                  {v} · {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>
          La durata vale per tutta la colonna; la pausa conserva le note.
          Hammer-on, pull-off e slide portano alla nota successiva sulla stessa
          corda. Il ritmo è annotato, non riprodotto.
        </p>
      </div>
      <div className="fretboard">
        <div className="fretboard-heading">
          <span>TASTIERINO TASTI</span>
          <button className="text-button" onClick={() => setHigh(!high)}>
            {high ? "Tasti 0–12" : "Tasti 13–24"} <ChevronRight size={13} />
          </button>
        </div>
        <div className="fret-keys">
          {Array.from(
            { length: high ? 12 : 13 },
            (_, i) => i + (high ? 13 : 0),
          ).map((f) => (
            <button
              key={f}
              onClick={() => enter(f)}
              aria-label={`Inserisci tasto ${f}`}
            >
              {f}
            </button>
          ))}
          <button
            aria-label="Cancella nota selezionata"
            onClick={() => enter(null)}
          >
            <Eraser size={18} />
          </button>
        </div>
        <div className="touch-navigation">
          <span>Sposta il cursore</span>
          <button
            className="icon-button"
            aria-label="Colonna precedente"
            onClick={() => setSelected([Math.max(0, column - 1), string])}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="icon-button"
            aria-label="Colonna successiva"
            onClick={() =>
              setSelected([
                Math.min(segment.tab.length - 1, column + 1),
                string,
              ])
            }
          >
            <ChevronRight size={18} />
          </button>
          {stringNames.map((s, i) => (
            <button
              key={i}
              className={i === string ? "active" : ""}
              aria-label={`Seleziona corda ${i + 1}`}
              onClick={() => setSelected([column, i])}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <p className="editor-hint">
        Le note nella stessa colonna suonano insieme.{" "}
        {chord
          ? "Scegli una corda e aggiungi le note dell’accordo."
          : "Con il tastierino avanzi di una colonna a ogni nota."}
      </p>
    </section>
  );
}
