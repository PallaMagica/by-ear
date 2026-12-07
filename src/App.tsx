import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AudioLines,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Clock3,
  Download,
  FileAudio,
  FolderOpen,
  Grid2X2,
  Headphones,
  Heart,
  HelpCircle,
  List,
  Loader2,
  Menu,
  Music2,
  Moon,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Upload,
  X,
  Trash2,
} from "lucide-react";
import {
  type Project,
  type Segment,
  type Status,
  STATUS,
  formatTime,
  newSegment,
  trashSegment,
  restoreSegment,
  uid,
} from "./model";
import * as store from "./storage";
import { decodeAudio, makeDemo } from "./audio";
import { Player } from "./Player";
import { TabEditor } from "./TabEditor";
import { exportText, exportPDF } from "./export";
import { InstallApp } from "./InstallApp";

function MiniTab({ project }: { project: Project }) {
  const tab = project.segments[0].tab;
  return (
    <div className="mini-tab" aria-hidden="true">
      <div className="mini-heading">
        <span>
          {project.demo
            ? "PICCOLI INIZI, GRANDI ASCOLTI"
            : "IL TUO TACCUINO MUSICALE"}
        </span>
        <Music2 size={19} />
      </div>
      <svg viewBox="0 0 300 100">
        {Array.from({ length: 6 }, (_, s) => (
          <g key={s}>
            <text x="3" y={19 + s * 13}>
              {["e", "B", "G", "D", "A", "E"][s]}
            </text>
            <line x1="20" x2="290" y1={16 + s * 13} y2={16 + s * 13} />
            {tab.slice(0, 12).map(
              (c, i) =>
                c[s] !== null && (
                  <g key={i}>
                    <rect
                      x={27 + i * 22}
                      y={9 + s * 13}
                      width="14"
                      height="14"
                    />
                    <text x={34 + i * 22} y={19 + s * 13} textAnchor="middle">
                      {c[s]}
                    </text>
                  </g>
                ),
            )}
          </g>
        ))}
      </svg>
      <div className="mini-wave">
        {Array.from({ length: 65 }, (_, i) => (
          <i
            key={i}
            style={{
              height: `${5 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.3)) * 22}px`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
function demoProject(): Project {
  const s = newSegment(0, 6, 1);
  s.title = "Il primo arpeggio";
  s.notes =
    "Ascolta prima il basso, poi cerca le note sulle corde più acute.\n\nLa demo è un arpeggio sintetizzato originale: puoi modificarla liberamente.";
  [
    [4, 0],
    [2, 0],
    [1, 0],
    [0, 3],
    [1, 0],
    [2, 0],
    [5, 3],
    [3, 0],
    [2, 2],
    [1, 3],
    [2, 2],
    [3, 0],
  ].forEach(([string, fret], i) => {
    s.tab[i][string] = fret;
  });
  const now = Date.now();
  return {
    id: "by-ear-demo",
    title: "Un’idea in sei corde",
    artist: "By Ear · audio dimostrativo",
    tuning: "E A D G B e",
    createdAt: now,
    updatedAt: now,
    favorite: false,
    fileName: "arpeggio-originale.wav",
    duration: 24,
    position: 0,
    speed: 1,
    loop: true,
    activeSegmentId: s.id,
    segments: [s],
    demo: true,
  };
}
export default function App() {
  const [theme, setTheme] = useState<"dark" | "light">(() =>
    document.documentElement.dataset.theme === "light" ? "light" : "dark",
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#1b2027" : "#ffffff");
    try {
      localStorage.setItem("by-ear-theme", theme);
    } catch {
      /* The theme remains usable if storage is unavailable. */
    }
  }, [theme]);
  const [projects, setProjects] = useState<Project[]>([]),
    [loaded, setLoaded] = useState(false),
    [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState("all"),
    [query, setQuery] = useState(""),
    [layout, setLayout] = useState("grid"),
    [sidebar, setSidebar] = useState(false),
    [modal, setModal] = useState<
      "new" | "help" | "storage" | "edit" | "delete" | "trash" | "export" | null
    >(null);
  const [saveState, setSaveState] = useState<"saving" | "saved" | "error">(
      "saved",
    ),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState("");
  const [title, setTitle] = useState(""),
    [artist, setArtist] = useState(""),
    [tuning, setTuning] = useState("E A D G B e"),
    [file, setFile] = useState<File | null>(null);
  const [sort, setSort] = useState("recent");
  const [deletedProjects, setDeletedProjects] = useState<Project[]>([]);
  const [undoDeletion, setUndoDeletion] = useState<{
    projectId: string;
    segmentId?: string;
    title: string;
  } | null>(null);
  useEffect(() => {
    store
      .listDeletedProjects()
      .then(setDeletedProjects)
      .catch(() => setError("Impossibile leggere il cestino."));
  }, []);
  const backupInput = useRef<HTMLInputElement>(null),
    revision = useRef(0),
    projectsRef = useRef(projects);
  projectsRef.current = projects;
  useEffect(() => {
    let mounted = true;
    store
      .listProjects()
      .then(async (list) => {
        if (!list.length && !localStorage.getItem("by-ear-initialized")) {
          const demo = demoProject();
          await store.createProject(demo, makeDemo());
          list = [demo];
          localStorage.setItem("by-ear-initialized", "1");
        }
        if (mounted) {
          setProjects(list);
          const last = localStorage.getItem("by-ear-open-project");
          if (last && list.some((p) => p.id === last)) setActiveId(last);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (mounted)
          setError(
            "Impossibile aprire l’archivio. Consenti il salvataggio dei dati per questo sito e ricarica.",
          );
      });
    return () => {
      mounted = false;
    };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const currentRevision = ++revision.current;
    setSaveState("saving");
    store
      .saveProjects(projects)
      .then(() => {
        if (revision.current === currentRevision) setSaveState("saved");
      })
      .catch(() => {
        setSaveState("error");
        setError(
          "Salvataggio non riuscito: lo spazio potrebbe essere esaurito. Esporta un backup prima di chiudere.",
        );
      });
  }, [projects, loaded]);
  useEffect(() => {
    if (!loaded) return;
    if (activeId) localStorage.setItem("by-ear-open-project", activeId);
    else localStorage.removeItem("by-ear-open-project");
  }, [activeId, loaded]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  const active = projects.find((p) => p.id === activeId),
    segment =
      active?.segments.find((s) => s.id === active.activeSegmentId) ||
      active?.segments[0];
  const patchProject = (id: string, patch: Partial<Project>) =>
    setProjects((list) =>
      list.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p,
      ),
    );
  const patchSegment = (patch: Partial<Segment>) => {
    if (!active || !segment) return;
    setProjects((list) =>
      list.map((p) =>
        p.id === active.id
          ? {
              ...p,
              updatedAt: Date.now(),
              segments: p.segments.map((s) =>
                s.id === segment.id ? { ...s, ...patch } : s,
              ),
            }
          : p,
      ),
    );
  };
  const openNew = () => {
    setTitle("");
    setArtist("");
    setTuning("E A D G B e");
    setFile(null);
    setModal("new");
  };
  function recoverSegment(projectId: string, segmentId: string) {
    setProjects((list) =>
      list.map((p) => (p.id === projectId ? restoreSegment(p, segmentId) : p)),
    );
    setActiveId(projectId);
    setUndoDeletion(null);
    setModal(null);
    setToast("Passaggio ripristinato.");
  }
  async function recoverProject(project: Project) {
    setBusy(true);
    try {
      const restored = await store.restoreProject(project);
      setProjects((list) => [restored, ...list]);
      setDeletedProjects((list) => list.filter((p) => p.id !== project.id));
      setActiveId(restored.id);
      setUndoDeletion(null);
      setModal(null);
      setToast("Progetto e audio ripristinati.");
    } catch {
      setError("Ripristino non riuscito. Il progetto resta nel cestino.");
    } finally {
      setBusy(false);
    }
  }
  const deletedPassages = projects.flatMap((p) =>
    (p.deletedSegments ?? []).map((d) => ({ ...d, project: p })),
  );
  function navigate(next: string) {
    setView(next);
    setActiveId(null);
    setSidebar(false);
  }
  async function submitProject(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (modal === "edit" && active) {
      patchProject(active.id, {
        title: title.trim(),
        artist: artist.trim(),
        tuning,
      });
      setModal(null);
      return;
    }
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 80 * 1024 * 1024)
        throw new Error(
          "Il file supera 80 MB. Importa una versione più corta o compressa.",
        );
      const { duration } = await decodeAudio(file);
      if (duration < 0.1) throw new Error("Il file è troppo breve.");
      const first = newSegment(0, Math.min(8, duration), 1),
        now = Date.now();
      const project: Project = {
        id: uid(),
        title: title.trim(),
        artist: artist.trim(),
        tuning,
        createdAt: now,
        updatedAt: now,
        favorite: false,
        fileName: file.name,
        duration,
        position: 0,
        speed: 1,
        loop: true,
        activeSegmentId: first.id,
        segments: [first],
      };
      await store.createProject(project, file);
      setProjects((list) => [project, ...list]);
      setActiveId(project.id);
      setModal(null);
      navigator.storage?.persist?.().catch(() => {});
    } catch (e) {
      setError(
        e instanceof Error
          ? `Importazione non riuscita. ${e.message}`
          : "Importazione non riuscita. Prova un file MP3, WAV o M4A.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function backup() {
    setBusy(true);
    try {
      await store.exportBackup(projectsRef.current);
      setToast("Backup esportato, audio inclusi.");
    } catch {
      setError("Esportazione non riuscita. Verifica lo spazio disponibile.");
    } finally {
      setBusy(false);
    }
  }
  const filtered = projects
    .filter(
      (p) =>
        (view !== "favorites" || p.favorite) &&
        `${p.title} ${p.artist} ${p.tuning}`
          .toLocaleLowerCase()
          .includes(query.toLocaleLowerCase()),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : b.updatedAt - a.updatedAt,
    );
  const viewTitle =
    view === "favorites"
      ? "I preferiti"
      : view === "recent"
        ? "Riprendi da qui"
        : "Tutti i progetti";
  return (
    <div className="app-shell">
      {sidebar && (
        <button
          className="sidebar-scrim"
          aria-label="Chiudi navigazione"
          onClick={() => setSidebar(false)}
        />
      )}
      <aside className={`sidebar ${sidebar ? "is-open" : ""}`}>
        <button
          className="brand"
          onClick={() => navigate("all")}
          aria-label="By Ear, libreria"
        >
          <span className="brand-icon">
            <AudioLines size={22} />
          </span>
          <span>
            By Ear<span className="brand-dot">.</span>
          </span>
        </button>
        <p className="brand-caption">IL TUO TACCUINO MUSICALE</p>
        <button className="new-project-button" onClick={openNew}>
          <Plus size={18} /> Nuovo progetto <span>＋</span>
        </button>
        <div className="nav-label">LIBRERIA</div>
        <nav>
          {[
            {
              id: "all",
              label: "Tutti i progetti",
              icon: FolderOpen,
              count: projects.length,
            },
            {
              id: "recent",
              label: "Recenti",
              icon: Clock3,
              count: projects.length,
            },
            {
              id: "favorites",
              label: "Preferiti",
              icon: Heart,
              count: projects.filter((p) => p.favorite).length,
            },
          ].map((item) => (
            <button
              key={item.id}
              className={
                !active && view === item.id ? "nav-item selected" : "nav-item"
              }
              onClick={() => navigate(item.id)}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
              <small>{item.count}</small>
            </button>
          ))}
        </nav>
        <button
          className="nav-item"
          onClick={() => {
            setModal("trash");
            setSidebar(false);
          }}
        >
          <Trash2 size={18} />
          <span>Cestino</span>
          <small>{deletedProjects.length + deletedPassages.length}</small>
        </button>
        <div className="sidebar-divider" />
        <div className="nav-label">
          SUL LEGGIO <span>{Math.min(4, projects.length)}</span>
        </div>
        <div className="recent-projects">
          {[...projects]
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .slice(0, 4)
            .map((p) => (
              <button
                className={`recent-project ${activeId === p.id ? "current" : ""}`}
                key={p.id}
                onClick={() => {
                  setActiveId(p.id);
                  setSidebar(false);
                }}
              >
                <span className="recent-icon">
                  <Music2 size={15} />
                </span>
                <span>
                  {p.title}
                  <small>{p.artist || "Artista da aggiungere"}</small>
                </span>
              </button>
            ))}
        </div>
        <div className="sidebar-bottom">
          <InstallApp canUpdate={saveState === "saved"} />
          <div className="practice-note">
            <Headphones size={22} />
            <p>
              Un ascolto alla volta.
              <br />
              <strong>Il resto viene da sé.</strong>
            </p>
          </div>
          <button className="nav-item" onClick={() => setModal("help")}>
            <HelpCircle size={17} />
            <span>Una mano per iniziare</span>
            <ArrowUpRight size={14} />
          </button>
          <button className="local-storage" onClick={() => setModal("storage")}>
            <span className="storage-dot" />
            <span>
              Archivio su questo dispositivo
              <small>Nessuna sincronizzazione</small>
            </span>
            <Settings2 size={15} />
          </button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button mobile-menu"
              aria-label="Apri navigazione"
              onClick={() => setSidebar(true)}
            >
              <Menu size={20} />
            </button>
            <button onClick={() => navigate("all")}>La tua libreria</button>
            {active ? (
              <>
                <ChevronRight size={14} />
                <span>{active.title}</span>
              </>
            ) : (
              <>
                <ChevronRight size={14} />
                <span>{viewTitle}</span>
              </>
            )}
          </div>
          <div className="topbar-actions">
            <button
              className="icon-button theme-toggle"
              aria-label={
                theme === "dark" ? "Attiva tema chiaro" : "Attiva tema scuro"
              }
              title={
                theme === "dark" ? "Attiva tema chiaro" : "Attiva tema scuro"
              }
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <span className={`save-indicator ${saveState}`} role="status">
              {saveState === "saving" ? (
                <Loader2 className="spin" size={14} />
              ) : saveState === "error" ? (
                <X size={14} />
              ) : (
                <CheckCheck size={15} />
              )}
              <span>
                {saveState === "saving"
                  ? "Salvataggio…"
                  : saveState === "error"
                    ? "Non salvato"
                    : "Salvato sul dispositivo"}
              </span>
            </span>
            <button
              className="icon-button"
              aria-label="Guida e scorciatoie"
              onClick={() => setModal("help")}
            >
              <HelpCircle size={18} />
            </button>
          </div>
        </header>
        {error && (
          <div role="alert" className="error-banner">
            <span>{error}</span>
            <button aria-label="Chiudi errore" onClick={() => setError("")}>
              <X size={18} />
            </button>
          </div>
        )}
        {!loaded ? (
          <div className="loading">
            <Loader2 className="spin" /> Apro il tuo taccuino…
          </div>
        ) : active && segment ? (
          <div className="workspace">
            <button className="back-link" onClick={() => setActiveId(null)}>
              <ArrowLeft size={15} />
              Tutti i progetti
            </button>
            <div className="workspace-title">
              <div>
                <div className="eyebrow">IL TUO TACCUINO</div>
                <h1>{active.title}</h1>
                <p>
                  {active.artist || "Artista da aggiungere"}
                  <span>·</span>
                  <span className="tuning-tag">{active.tuning}</span>
                  {active.demo && <span className="demo-tag">DEMO</span>}
                </p>
              </div>
              <div className="workspace-title-actions">
                <button
                  className="icon-button"
                  aria-label="Esporta tablatura"
                  title="Esporta tablatura"
                  onClick={() => setModal("export")}
                >
                  <Download size={19} />
                </button>
                <button
                  className={`icon-button ${active.favorite ? "favorite" : ""}`}
                  aria-label={
                    active.favorite
                      ? "Rimuovi dai preferiti"
                      : "Aggiungi ai preferiti"
                  }
                  onClick={() =>
                    patchProject(active.id, { favorite: !active.favorite })
                  }
                >
                  <Heart
                    size={20}
                    fill={active.favorite ? "currentColor" : "none"}
                  />
                </button>
                <button
                  className="icon-button"
                  aria-label="Modifica dettagli progetto"
                  onClick={() => {
                    setTitle(active.title);
                    setArtist(active.artist);
                    setTuning(active.tuning);
                    setModal("edit");
                  }}
                >
                  <SlidersHorizontal size={20} />
                </button>
                <button
                  className="icon-button"
                  aria-label="Elimina progetto"
                  onClick={() => setModal("delete")}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            <div className="workspace-grid">
              <div className="work-main">
                <Player
                  key={active.id}
                  project={active}
                  segment={segment}
                  update={(patch) => patchProject(active.id, patch)}
                  updateSegment={patchSegment}
                  onError={setError}
                />
                <TabEditor
                  key={`${active.id}-${segment.id}`}
                  segment={segment}
                  tuning={active.tuning}
                  onChange={patchSegment}
                />
              </div>
              <aside className="segment-side">
                <section className="panel segments-panel">
                  <div className="section-title">
                    <h2>
                      I tuoi passaggi <small>{active.segments.length}</small>
                    </h2>
                    <button
                      className="icon-button"
                      aria-label="Aggiungi passaggio"
                      onClick={() => {
                        const start = Math.min(
                            active.position,
                            active.duration - 0.1,
                          ),
                          s = newSegment(
                            start,
                            Math.min(start + 8, active.duration),
                            active.segments.length + 1,
                          );
                        patchProject(active.id, {
                          segments: [...active.segments, s],
                          activeSegmentId: s.id,
                        });
                      }}
                    >
                      <Plus size={19} />
                    </button>
                  </div>
                  <p className="section-subtitle">
                    Dividi il brano. Ricomponi la musica.
                  </p>
                  <div className="segments-list">
                    {active.segments.map((s, i) => (
                      <button
                        key={s.id}
                        className={`segment-item ${s.id === segment.id ? "selected" : ""}`}
                        onClick={() =>
                          patchProject(active.id, { activeSegmentId: s.id })
                        }
                      >
                        <span className="segment-index">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span>
                          <strong>{s.title}</strong>
                          <small>
                            {formatTime(s.start, true)} –{" "}
                            {formatTime(s.end, true)}
                          </small>
                          <span className={`status-text ${s.status}`}>
                            <i />
                            {STATUS[s.status]}
                          </span>
                        </span>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                  <button
                    className="add-segment"
                    onClick={() => {
                      const start = Math.min(
                          segment.end,
                          active.duration - 0.1,
                        ),
                        s = newSegment(
                          start,
                          Math.min(start + 8, active.duration),
                          active.segments.length + 1,
                        );
                      patchProject(active.id, {
                        segments: [...active.segments, s],
                        activeSegmentId: s.id,
                      });
                    }}
                  >
                    <Plus size={15} />
                    Nuovo passaggio
                  </button>
                </section>
                <section className="panel notes-panel">
                  <div className="eyebrow">ANNOTAZIONI</div>
                  <h2>Non perdere il filo.</h2>
                  <label className="field-label" htmlFor="segment-title">
                    Nome del passaggio
                  </label>
                  <input
                    id="segment-title"
                    className="text-input"
                    value={segment.title}
                    maxLength={100}
                    onChange={(e) => patchSegment({ title: e.target.value })}
                  />
                  <label className="field-label" htmlFor="segment-status">
                    A che punto sei?
                  </label>
                  <select
                    className={`text-input status-select ${segment.status}`}
                    id="segment-status"
                    value={segment.status}
                    onChange={(e) =>
                      patchSegment({ status: e.target.value as Status })
                    }
                  >
                    {Object.entries(STATUS).map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <label className="field-label" htmlFor="notes">
                    Appunti per il prossimo ascolto
                  </label>
                  <textarea
                    id="notes"
                    value={segment.notes}
                    placeholder="Un accordo da controllare, una diteggiatura, un’intuizione…"
                    onChange={(e) => patchSegment({ notes: e.target.value })}
                  />
                  <div className="notes-footer">
                    <span>
                      <Check size={13} />
                      Salvataggio automatico
                    </span>
                    <button
                      className="icon-button"
                      aria-label="Elimina passaggio"
                      disabled={active.segments.length <= 1}
                      onClick={() => {
                        setProjects((list) =>
                          list.map((p) =>
                            p.id === active.id
                              ? trashSegment(p, segment.id)
                              : p,
                          ),
                        );
                        setUndoDeletion({
                          projectId: active.id,
                          segmentId: segment.id,
                          title: segment.title,
                        });
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </section>
                <div className="keyboard-tip">
                  <span>UN PICCOLO AIUTO</span>
                  <p>
                    <kbd>spazio</kbd> play / pausa <br />
                    <kbd>L</kbd> attiva / disattiva loop
                  </p>
                </div>
              </aside>
            </div>
            <footer className="workspace-footer">
              <FileAudio size={14} />
              <span>{active.fileName}</span>
              <span>{formatTime(active.duration)} · audio originale</span>
            </footer>
          </div>
        ) : (
          <div className="library">
            <div className="library-heading">
              <div className="heading-intro">
                <span className="eyebrow">ASCOLTA. RIPETI. TRASCRIVI.</span>
                <h1>
                  {viewTitle}
                  <span className="heading-dot">.</span>
                </h1>
                <p>Le canzoni che vuoi capire, una frase alla volta.</p>
              </div>
              <button className="primary-button" onClick={openNew}>
                <Plus size={17} />
                Nuovo progetto
              </button>
            </div>
            <div className="library-toolbar">
              <label className="search-box">
                <Search size={17} />
                <input
                  aria-label="Cerca progetti"
                  placeholder="Cerca un brano, un artista…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {query && (
                  <button
                    aria-label="Cancella ricerca"
                    onClick={() => setQuery("")}
                  >
                    <X size={14} />
                  </button>
                )}
              </label>
              <div className="library-tools">
                <label className="sort-select">
                  <span className="sr-only">Ordina progetti</span>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="recent">Ultima modifica</option>
                    <option value="title">Titolo A–Z</option>
                  </select>
                  <ChevronDown size={13} />
                </label>
                <div className="view-toggle">
                  <button
                    className={layout === "grid" ? "active" : ""}
                    aria-label="Vista griglia"
                    aria-pressed={layout === "grid"}
                    onClick={() => setLayout("grid")}
                  >
                    <Grid2X2 size={17} />
                  </button>
                  <button
                    className={layout === "list" ? "active" : ""}
                    aria-label="Vista elenco"
                    aria-pressed={layout === "list"}
                    onClick={() => setLayout("list")}
                  >
                    <List size={18} />
                  </button>
                </div>
              </div>
            </div>
            <div className="collection-heading">
              <h2>
                {view === "favorites"
                  ? "Da tenere a portata di mano"
                  : view === "recent"
                    ? "I tuoi ultimi ascolti"
                    : "I tuoi taccuini"}
                <span>{filtered.length}</span>
              </h2>
              <span>Ogni nota, un passo avanti.</span>
            </div>
            <div
              className={`project-grid ${layout === "list" ? "list-layout" : ""}`}
            >
              {filtered.map((p) => (
                <article className="project-card" key={p.id}>
                  <button
                    className="project-open"
                    aria-label={`Apri ${p.title}`}
                    onClick={() => setActiveId(p.id)}
                  >
                    <div className="project-preview">
                      <MiniTab project={p} />
                      {p.demo && (
                        <span className="preview-badge">PROVA BY EAR</span>
                      )}
                      <span className="open-project">
                        <ArrowUpRight size={20} />
                      </span>
                    </div>
                    <div className="project-info">
                      <h3>{p.title}</h3>
                      <p>{p.artist || "Artista da aggiungere"}</p>
                      <div className="project-meta">
                        <span>{p.tuning}</span>
                        <span>
                          {p.segments.length}{" "}
                          {p.segments.length === 1 ? "passaggio" : "passaggi"}
                        </span>
                      </div>
                      <div className="project-card-footer">
                        <span
                          className={`status-text ${p.segments.every((s) => s.status === "done") ? "done" : "todo"}`}
                        >
                          <i />
                          {p.segments.every((s) => s.status === "done")
                            ? "Completato"
                            : "In lavorazione"}
                        </span>
                        <span>
                          {new Date(p.updatedAt).toLocaleDateString("it-IT", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      </div>
                    </div>
                  </button>
                  <button
                    className={`card-favorite ${p.favorite ? "favorite" : ""}`}
                    aria-label={`${p.favorite ? "Rimuovi" : "Aggiungi"} ${p.title} ${p.favorite ? "dai" : "ai"} preferiti`}
                    onClick={() =>
                      patchProject(p.id, { favorite: !p.favorite })
                    }
                  >
                    <Heart
                      size={16}
                      fill={p.favorite ? "currentColor" : "none"}
                    />
                  </button>
                </article>
              ))}
              {!query && view !== "favorites" && (
                <button className="create-card" onClick={openNew}>
                  <span className="create-circle">
                    <Plus size={25} />
                  </span>
                  <h3>Quale brano hai in testa?</h3>
                  <p>
                    Carica un audio e comincia
                    <br />
                    dal tuo prossimo ascolto.
                  </p>
                  <span className="create-link">
                    Crea un progetto <ArrowUpRight size={14} />
                  </span>
                </button>
              )}
            </div>
            {!filtered.length && (query || view === "favorites") && (
              <div className="empty-state">
                <Search size={26} />
                <h3>
                  {query
                    ? "Nessun taccuino trovato"
                    : "Qui ci saranno i tuoi preferiti"}
                </h3>
                <p>
                  {query
                    ? "Prova con un altro titolo o artista."
                    : "Tocca il cuore su un progetto per ritrovarlo qui."}
                </p>
              </div>
            )}
            <div className="library-bottom">
              <div className="listening-note">
                <span className="headphones-badge">
                  <Headphones size={23} />
                </span>
                <div>
                  <span>IL BELLO È NELL’ASCOLTO</span>
                  <p>
                    Non serve trovare tutte le note oggi.
                    <br />
                    Basta trovare la prossima.
                  </p>
                </div>
              </div>
              <button
                className="backup-link"
                onClick={() => setModal("storage")}
              >
                <ShieldCheck size={17} />
                <span>
                  I tuoi progetti restano qui
                  <small>Gestisci archivio e backup</small>
                </span>
                <ChevronRight size={16} />
              </button>
            </div>
            <footer className="library-footer">
              <span>Fatto per le orecchie curiose.</span>
              <span>
                By Ear <AudioLines size={13} />
              </span>
            </footer>
          </div>
        )}
      </main>
      <input
        className="sr-only"
        type="file"
        accept="application/json,.json"
        ref={backupInput}
        aria-label="Importa backup"
        onChange={async (e) => {
          const selected = e.target.files?.[0];
          e.target.value = "";
          if (!selected) return;
          setBusy(true);
          try {
            const list = await store.importBackup(selected);
            setProjects(list);
            setToast("Backup importato come copie, audio inclusi.");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Backup non valido.");
          } finally {
            setBusy(false);
          }
        }}
      />
      {undoDeletion && (
        <div className="undo-deletion" role="status">
          <span>“{undoDeletion.title}” nel cestino.</span>
          <button
            disabled={busy}
            onClick={() => {
              if (undoDeletion.segmentId)
                recoverSegment(undoDeletion.projectId, undoDeletion.segmentId);
              else {
                const project = deletedProjects.find(
                  (p) => p.id === undoDeletion.projectId,
                );
                if (project) void recoverProject(project);
              }
            }}
          >
            Annulla eliminazione
          </button>
          <button
            className="icon-button"
            aria-label="Chiudi annullamento"
            onClick={() => setUndoDeletion(null)}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
        </div>
      )}
      {modal && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setModal(null);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              modal === "new"
                ? "Nuovo progetto"
                : modal === "edit"
                  ? "Dettagli progetto"
                  : modal === "help"
                    ? "Guida"
                    : modal === "delete"
                      ? "Elimina progetto"
                      : modal === "trash"
                        ? "Cestino"
                        : modal === "export"
                          ? "Esporta tablatura"
                          : "Archivio e backup"
            }
            onKeyDown={(e) => {
              if (e.key === "Escape" && !busy) setModal(null);
              if (e.key === "Tab") {
                const nodes = e.currentTarget.querySelectorAll<HTMLElement>(
                  "button:not(:disabled), input, select, a, textarea",
                );
                const first = nodes[0],
                  last = nodes[nodes.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                  e.preventDefault();
                  last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                  e.preventDefault();
                  first.focus();
                }
              }
            }}
          >
            <button
              autoFocus
              className="modal-close icon-button"
              disabled={busy}
              aria-label="Chiudi finestra"
              onClick={() => setModal(null)}
            >
              <X size={19} />
            </button>
            {modal === "new" || modal === "edit" ? (
              <>
                <span className="modal-icon">
                  <Music2 size={25} />
                </span>
                <span className="eyebrow">UN NUOVO ASCOLTO</span>
                <h2>
                  {modal === "new"
                    ? "Da quale brano partiamo?"
                    : "I dettagli del tuo brano."}
                </h2>
                <p>
                  {modal === "new"
                    ? "Un file, sei corde e tutto il tempo che ti serve."
                    : "Titolo, artista e accordatura, sempre a portata di mano."}
                </p>
                <form onSubmit={submitProject}>
                  <label className="form-label">
                    Titolo del brano
                    <input
                      className="text-input"
                      required
                      maxLength={200}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Il titolo che hai in testa"
                    />
                  </label>
                  <label className="form-label">
                    Artista <small>facoltativo</small>
                    <input
                      className="text-input"
                      maxLength={200}
                      value={artist}
                      onChange={(e) => setArtist(e.target.value)}
                      placeholder="Chi lo suona?"
                    />
                  </label>
                  <label className="form-label">
                    Accordatura
                    <select
                      className="text-input"
                      value={tuning}
                      onChange={(e) => setTuning(e.target.value)}
                    >
                      <option>E A D G B e</option>
                      <option>D A D G B e</option>
                      <option>D G D G B d</option>
                      <option>D A D F♯ A d</option>
                      <option>E♭ A♭ D♭ G♭ B♭ e♭</option>
                    </select>
                  </label>
                  {modal === "new" && (
                    <label className={`upload-zone ${file ? "has-file" : ""}`}>
                      <input
                        type="file"
                        required
                        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
                        onChange={(e) => {
                          const selected = e.target.files?.[0];
                          setFile(selected || null);
                          if (selected && !title)
                            setTitle(selected.name.replace(/\.[^.]+$/, ""));
                        }}
                      />
                      <Upload size={23} />
                      <strong>
                        {file ? file.name : "Scegli il tuo file audio"}
                      </strong>
                      <span>
                        MP3, WAV, M4A e altri formati supportati · max 80 MB
                      </span>
                    </label>
                  )}
                  <button
                    className="primary-button submit-button"
                    disabled={busy || (modal === "new" && !file)}
                    type="submit"
                  >
                    {busy ? (
                      <Loader2 className="spin" size={17} />
                    ) : modal === "new" ? (
                      <Headphones size={17} />
                    ) : (
                      <Check size={17} />
                    )}{" "}
                    {busy
                      ? "Preparo il tuo taccuino…"
                      : modal === "new"
                        ? "Crea e inizia ad ascoltare"
                        : "Salva dettagli"}
                  </button>
                </form>
              </>
            ) : modal === "trash" ? (
              <>
                <span className="modal-icon">
                  <Trash2 size={25} />
                </span>
                <span className="eyebrow">CESTINO LOCALE</span>
                <h2>Una seconda possibilità.</h2>
                <p>
                  Progetti, audio e passaggi eliminati restano qui anche dopo la
                  chiusura dell’app. Ripristinali quando vuoi.
                </p>
                <div className="trash-list">
                  {deletedProjects.map((p) => (
                    <article key={p.id}>
                      <div>
                        <strong>{p.title}</strong>
                        <small>Progetto · audio incluso</small>
                      </div>
                      <button
                        className="small-button"
                        disabled={busy}
                        onClick={() => void recoverProject(p)}
                        aria-label={`Ripristina progetto ${p.title}`}
                      >
                        Ripristina
                      </button>
                    </article>
                  ))}
                  {deletedPassages.map((d) => (
                    <article key={`${d.project.id}-${d.segment.id}`}>
                      <div>
                        <strong>{d.segment.title}</strong>
                        <small>Passaggio · {d.project.title}</small>
                      </div>
                      <button
                        className="small-button"
                        disabled={d.project.segments.length >= 1000}
                        aria-label={`Ripristina passaggio ${d.segment.title}`}
                        onClick={() =>
                          recoverSegment(d.project.id, d.segment.id)
                        }
                      >
                        Ripristina
                      </button>
                    </article>
                  ))}
                </div>
                {!deletedProjects.length && !deletedPassages.length && (
                  <div className="info-box">Il cestino è vuoto.</div>
                )}
                <p className="fine-print">
                  Il cestino occupa spazio su questo dispositivo. Per includere
                  un progetto eliminato nel backup, ripristinalo prima.
                </p>
              </>
            ) : modal === "export" && active ? (
              <>
                <span className="modal-icon">
                  <Download size={25} />
                </span>
                <span className="eyebrow">PORTA LE NOTE CON TE</span>
                <h2>La tua trascrizione, fuori da qui.</h2>
                <p>
                  Esporta tutti i passaggi di “{active.title}”, con accordatura,
                  intervalli audio, appunti, ritmo e tecniche.
                </p>
                <button
                  className="primary-button wide"
                  onClick={() => {
                    exportText(active);
                    setToast("Tablatura esportata in testo.");
                  }}
                >
                  Scarica testo (.txt)
                </button>
                <button
                  className="secondary-button wide"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await exportPDF(active);
                      setToast("Tablatura esportata in PDF.");
                    } catch {
                      setError("Esportazione PDF non riuscita. Riprova.");
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Scarica PDF
                </button>
                <p className="fine-print">
                  I file non contengono l’audio e non sostituiscono il backup
                  completo. Su iPhone li trovi nei download o nell’app File.
                </p>
              </>
            ) : modal === "storage" ? (
              <>
                <span className="modal-icon">
                  <ShieldCheck size={26} />
                </span>
                <span className="eyebrow">IL TUO ARCHIVIO</span>
                <h2>La tua musica, al sicuro.</h2>
                <p>
                  Progetti, tablature e audio sono salvati automaticamente{" "}
                  <strong>in questo browser, su questo dispositivo</strong>. La
                  sincronizzazione non è attiva.
                </p>
                <div className="info-box">
                  Un backup include anche i file audio. Puoi importarlo su un
                  altro dispositivo. Cancellare i dati del sito elimina
                  l’archivio locale.
                </div>
                <button
                  className="primary-button wide"
                  onClick={backup}
                  disabled={busy || !projects.length}
                >
                  <Download size={17} />
                  Esporta tutti i progetti
                </button>
                <button
                  className="secondary-button wide"
                  onClick={() => backupInput.current?.click()}
                  disabled={busy}
                >
                  <Upload size={17} />
                  Importa un backup
                </button>
                <p className="fine-print">
                  I progetti importati vengono aggiunti come copie. Nessun
                  servizio esterno, account o costo di archiviazione.
                </p>
              </>
            ) : modal === "delete" ? (
              <>
                <span className="modal-icon danger">
                  <Trash2 size={25} />
                </span>
                <h2>Eliminare questo taccuino?</h2>
                <p>
                  “{active?.title}”, i suoi passaggi e l’audio verranno spostati
                  nel cestino locale. Potrai ripristinarli in qualsiasi momento.
                </p>
                <button
                  className="danger-button wide"
                  disabled={busy}
                  onClick={async () => {
                    if (!active) return;
                    setBusy(true);
                    try {
                      const archived = await store.archiveProject(active);
                      setDeletedProjects((list) => [archived, ...list]);
                      setUndoDeletion({
                        projectId: active.id,
                        title: active.title,
                      });
                      setProjects((list) =>
                        list.filter((p) => p.id !== active.id),
                      );
                      setActiveId(null);
                      setModal(null);
                    } catch {
                      setError("Eliminazione non riuscita. Riprova.");
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Elimina progetto
                </button>
                <button
                  className="secondary-button wide"
                  onClick={() => setModal(null)}
                >
                  Torna al brano
                </button>
              </>
            ) : (
              <>
                <span className="modal-icon">
                  <Headphones size={26} />
                </span>
                <span className="eyebrow">BENVENUTO IN BY EAR</span>
                <h2>Fidati delle tue orecchie.</h2>
                <p>
                  Importa un audio, isola una frase e ricostruiscila sulle sei
                  corde. Ogni passaggio conserva il suo loop, la tablatura, gli
                  appunti e lo stato.
                </p>
                <ol className="help-steps">
                  <li>
                    <strong>Ascolta e ripeti.</strong> Trascina A e B o regola i
                    secondi. I pulsanti + e − spostano i punti di 50 ms; lo zoom
                    aiuta nei dettagli.
                  </li>
                  <li>
                    <strong>Trova le note.</strong> Tocca una cella e usa il
                    tastierino. Attiva “Modalità accordo” per scrivere su più
                    corde nella stessa colonna.
                  </li>
                  <li>
                    <strong>Riprendi quando vuoi.</strong> Il salvataggio è
                    automatico. Esporta regolarmente un backup dall’archivio.
                  </li>
                </ol>
                <div className="shortcut-list">
                  <span>
                    <kbd>spazio</kbd> Play / pausa
                  </span>
                  <span>
                    <kbd>L</kbd> Loop A/B
                  </span>
                  <span>
                    <kbd>← ↑ ↓ →</kbd> Muovi nella tablatura
                  </span>
                  <span>
                    <kbd>invio</kbd> Nota / corda successiva
                  </span>
                </div>
                <p className="fine-print">
                  Su iPhone, tocca Play per avviare l’audio. Il loop funziona
                  con l’app in primo piano e non è garantito a schermo bloccato.
                  Puoi annotare ritmo e tecniche ed esportarli in testo o PDF.
                  Il ritmo annotato non genera una riproduzione MIDI.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
