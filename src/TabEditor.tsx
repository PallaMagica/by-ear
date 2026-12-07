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
  setFret,
  STRINGS,
  type Column,
  type Segment,
} from "./model";
export function TabEditor({
  segment,
  tuning,
  onChange,
}: {
  segment: Segment;
  tuning: string;
  onChange: (tab: Column[]) => void;
}) {
  const [selected, setSelected] = useState<[number, number]>([0, 0]),
    [chord, setChord] = useState(false),
    [high, setHigh] = useState(false);
  const [history, setHistory] = useState<Column[][]>([]),
    [future, setFuture] = useState<Column[][]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const [column, string] = selected;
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
  function commit(tab: Column[]) {
    setHistory((h) => [...h.slice(-49), segment.tab]);
    setFuture([]);
    onChange(tab);
  }
  function focus(c: number, s: number) {
    setSelected([c, s]);
    grid.current
      ?.querySelector<HTMLInputElement>(`[data-cell="${c}-${s}"]`)
      ?.focus();
  }
  function enter(fret: number | null) {
    commit(setFret(segment.tab, column, string, fret));
    if (!chord && fret !== null)
      setSelected([Math.min(segment.tab.length - 1, column + 1), string]);
  }
  function undo() {
    if (!history.length) return;
    setFuture((f) => [segment.tab, ...f]);
    onChange(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
  }
  function redo() {
    if (!future.length) return;
    setHistory((h) => [...h, segment.tab]);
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
              {c + 1}
            </div>
          ))}
          {stringNames.map((name, s) => (
            <div className="string-row" key={s}>
              <span className="string-label">{name}</span>
              {segment.tab.map((col, c) => (
                <div
                  key={c}
                  className={`tab-cell ${c === column ? "selected-column" : ""} ${c % 4 === 0 ? "bar-start" : ""}`}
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
                        commit(
                          setFret(
                            segment.tab,
                            c,
                            s,
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                          ),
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
              commit([
                ...segment.tab,
                ...Array.from(
                  { length: Math.min(4, 256 - segment.tab.length) },
                  emptyColumn,
                ),
              ])
            }
          >
            <Plus size={14} />4 colonne
          </button>
          <button
            className="icon-button"
            aria-label="Elimina colonna selezionata"
            disabled={segment.tab.length <= 1}
            onClick={() => {
              commit(segment.tab.filter((_, i) => i !== column));
              setSelected([Math.max(0, column - 1), string]);
            }}
          >
            <Trash2 size={15} />
          </button>
        </div>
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
