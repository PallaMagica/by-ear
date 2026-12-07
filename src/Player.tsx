import { useEffect, useRef, useState } from "react";
import {
  Pause,
  Play,
  Repeat2,
  SkipBack,
  Volume2,
  ZoomIn,
  ZoomOut,
  Minus,
  Plus,
} from "lucide-react";
import { clampRange, formatTime, type Project, type Segment } from "./model";
import { decodeAudio } from "./audio";
import { getAudio } from "./storage";

function PointInput({
  value,
  max,
  label,
  commit,
}: {
  value: number;
  max: number;
  label: string;
  commit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [editing, setEditing] = useState(false);
  return (
    <input
      aria-label={label}
      type="number"
      step="0.05"
      min="0"
      max={max}
      value={editing ? draft : Number(value.toFixed(2))}
      onFocus={() => {
        setDraft(String(Number(value.toFixed(2))));
        setEditing(true);
      }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        setEditing(false);
        if (draft.trim() && Number.isFinite(Number(draft)))
          commit(Number(draft));
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

export function Player({
  project,
  segment,
  update,
  updateSegment,
  onError,
}: {
  project: Project;
  segment: Segment;
  update: (patch: Partial<Project>) => void;
  updateSegment: (patch: Partial<Segment>) => void;
  onError: (message: string) => void;
}) {
  const audio = useRef<HTMLAudioElement>(null),
    wave = useRef<HTMLDivElement>(null),
    transport = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setCompact(!entry.isIntersecting),
      { threshold: 0 },
    );
    if (transport.current) observer.observe(transport.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const viewport = window.visualViewport;
    const sync = () =>
      document.documentElement.style.setProperty(
        "--keyboard-inset",
        `${Math.max(0, window.innerHeight - (viewport?.height ?? window.innerHeight) - (viewport?.offsetTop ?? 0))}px`,
      );
    viewport?.addEventListener("resize", sync);
    viewport?.addEventListener("scroll", sync);
    sync();
    return () => {
      viewport?.removeEventListener("resize", sync);
      viewport?.removeEventListener("scroll", sync);
      document.documentElement.style.removeProperty("--keyboard-inset");
    };
  }, []);
  const [url, setUrl] = useState(""),
    [peaks, setPeaks] = useState<number[]>([]),
    [playing, setPlaying] = useState(false),
    [position, setPosition] = useState(project.position),
    [zoom, setZoom] = useState(1),
    [ready, setReady] = useState(false),
    [pitch, setPitch] = useState(true);
  const live = useRef({ project, segment, update });
  live.current = { project, segment, update };
  const lastSaved = useRef(0),
    initialPosition = useRef(project.position);
  useEffect(() => {
    let cancelled = false,
      objectUrl = "";
    getAudio(project.id)
      .then(async (blob) => {
        if (cancelled) return;
        if (!blob)
          throw new Error(
            "Il file audio non è disponibile. Ripristina un backup.",
          );
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) setUrl(objectUrl);
        try {
          const decoded = await decodeAudio(blob);
          if (!cancelled) setPeaks(decoded.peaks);
        } catch {
          if (!cancelled)
            onError(
              "Impossibile leggere la forma d’onda. Prova a importare un file WAV, MP3 o M4A compatibile.",
            );
        }
      })
      .catch((e) => !cancelled && onError(e.message));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [project.id]);
  useEffect(() => {
    if (audio.current) {
      const supported = "preservesPitch" in audio.current;
      if (supported) audio.current.preservesPitch = true;
      audio.current.playbackRate = supported ? project.speed : 1;
      setPitch(supported);
    }
  }, [project.speed, url]);
  useEffect(() => {
    if (ready && audio.current) {
      audio.current.currentTime = segment.start;
      setPosition(segment.start);
      update({ position: segment.start });
    }
  }, [segment.id]);
  const seek = (value: number) => {
    const valueSafe = Math.max(0, Math.min(project.duration, value));
    if (audio.current && ready) {
      audio.current.currentTime = valueSafe;
      setPosition(valueSafe);
      update({ position: valueSafe });
    }
  };
  const toggle = () => {
    const a = audio.current;
    if (!a || !ready) return;
    if (!a.paused) {
      a.pause();
      update({ position: a.currentTime });
    } else {
      if (
        project.loop &&
        (a.currentTime < segment.start || a.currentTime >= segment.end)
      )
        a.currentTime = segment.start;
      a.play().catch(() =>
        onError(
          "Riproduzione non riuscita. Tocca di nuovo Play o verifica il formato del file.",
        ),
      );
    }
  };
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        (event.target as HTMLElement).closest(
          'input, textarea, select, [contenteditable], [role="dialog"]',
        ) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      )
        return;
      if (event.code === "Space") {
        event.preventDefault();
        toggleRef.current();
      }
      if (event.key.toLowerCase() === "l")
        live.current.update({ loop: !live.current.project.loop });
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const a = audio.current,
        { project: p, segment: s, update: save } = live.current;
      if (a && !a.paused) {
        if (
          p.loop &&
          (a.currentTime >= s.end || a.currentTime < s.start - 0.05)
        )
          a.currentTime = s.start;
        setPosition(a.currentTime);
        if (Date.now() - lastSaved.current > 700) {
          lastSaved.current = Date.now();
          save({ position: Math.min(p.duration, a.currentTime) });
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const flush = () => {
      const a = audio.current;
      if (a)
        live.current.update({
          position: Math.min(live.current.project.duration, a.currentTime),
        });
    };
    document.addEventListener("visibilitychange", flush);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", flush);
    };
  }, []);
  const [rangeStart, rangeEnd] = clampRange(
    segment.start,
    segment.end,
    project.duration,
  );
  const viewDuration = project.duration / zoom;
  const viewStart = Math.max(
    0,
    Math.min(
      project.duration - viewDuration,
      (rangeStart + rangeEnd) / 2 - viewDuration / 2,
    ),
  );
  const percent = (t: number) => ((t - viewStart) / viewDuration) * 100;
  function setBoundary(which: "start" | "end", value: number) {
    if (!Number.isFinite(value)) return;
    const [start, end] =
      which === "start"
        ? clampRange(
            Math.min(value, rangeEnd - 0.1),
            rangeEnd,
            project.duration,
          )
        : clampRange(rangeStart, value, project.duration);
    updateSegment({ start, end });
  }
  function pointerTime(event: React.PointerEvent) {
    const rect = wave.current!.getBoundingClientRect();
    return Math.max(
      viewStart,
      Math.min(
        viewStart + viewDuration,
        viewStart + ((event.clientX - rect.left) / rect.width) * viewDuration,
      ),
    );
  }
  function drag(
    event: React.PointerEvent<HTMLButtonElement>,
    boundary: "start" | "end",
  ) {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setBoundary(boundary, pointerTime(event));
  }
  const visiblePeaks = Array.from(
    { length: 240 },
    (_, i) =>
      peaks[
        Math.min(
          999,
          Math.floor(
            ((viewStart + (i / 240) * viewDuration) / project.duration) * 1000,
          ),
        )
      ] || 0.015,
  );
  return (
    <>
      <section className="panel audio-panel" aria-label="Player audio">
        <audio
          ref={audio}
          src={url || undefined}
          preload="auto"
          playsInline
          onLoadedMetadata={() => {
            const a = audio.current!;
            a.currentTime = Math.min(initialPosition.current, project.duration);
            a.preservesPitch = true;
            a.playbackRate = project.speed;
            setReady(true);
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => {
            setPlaying(false);
            if (audio.current)
              update({
                position: Math.min(project.duration, audio.current.currentTime),
              });
          }}
          onTimeUpdate={() => {
            const a = audio.current!;
            if (project.loop && !a.paused && a.currentTime >= segment.end)
              a.currentTime = segment.start;
          }}
          onEnded={() => {
            if (project.loop) {
              audio.current!.currentTime = segment.start;
              audio
                .current!.play()
                .catch(() => onError("Tocca Play per riprendere il loop."));
            } else {
              setPlaying(false);
              update({ position: project.duration });
            }
          }}
          onError={() =>
            onError(
              "Safari o il browser non riesce a riprodurre questo audio. Prova un file WAV, MP3 o M4A.",
            )
          }
        />
        <div className="panel-heading">
          <div>
            <span className="eyebrow">ASCOLTA</span>
            <h2>Una frase alla volta.</h2>
          </div>
          <div className="zoom-controls">
            <button
              className="icon-button"
              aria-label="Riduci zoom"
              disabled={zoom === 1}
              onClick={() => setZoom(Math.max(1, zoom / 2))}
            >
              <ZoomOut size={17} />
            </button>
            <span>{zoom}×</span>
            <button
              className="icon-button"
              aria-label="Aumenta zoom"
              disabled={zoom === 16}
              onClick={() => setZoom(Math.min(16, zoom * 2))}
            >
              <ZoomIn size={17} />
            </button>
          </div>
        </div>
        <div className="wave-wrap">
          <div
            className="waveform"
            ref={wave}
            onPointerDown={(e) => {
              if (
                e.target === e.currentTarget ||
                (e.target as Element).closest("svg")
              )
                seek(pointerTime(e));
            }}
          >
            <div
              className="loop-region"
              style={{
                left: `${Math.max(0, percent(rangeStart))}%`,
                width: `${Math.min(100, percent(rangeEnd)) - Math.max(0, percent(rangeStart))}%`,
              }}
            />
            <svg
              viewBox="0 0 960 120"
              preserveAspectRatio="none"
              aria-label="Forma d’onda del file audio"
            >
              <line x1="0" y1="60" x2="960" y2="60" stroke="#d7e2e4" />
              {visiblePeaks.map((p, i) => (
                <line
                  key={i}
                  x1={i * 4 + 2}
                  x2={i * 4 + 2}
                  y1={60 - p * 105}
                  y2={60 + p * 105}
                  stroke={
                    (i / 240) * 100 >= percent(rangeStart) &&
                    (i / 240) * 100 <= percent(rangeEnd)
                      ? "#0db4cf"
                      : "#c6d6da"
                  }
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ))}
            </svg>
            {(["start", "end"] as const).map(
              (b, i) =>
                percent(segment[b]) >= 0 &&
                percent(segment[b]) <= 100 && (
                  <button
                    key={b}
                    className={`loop-handle handle-${b}`}
                    style={{ left: `${percent(segment[b])}%` }}
                    aria-label={`Trascina punto ${i ? "B" : "A"}`}
                    onPointerDown={(e) => drag(e, b)}
                    onPointerMove={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId))
                        setBoundary(b, pointerTime(e));
                    }}
                  >
                    <span>{i ? "B" : "A"}</span>
                  </button>
                ),
            )}
            {percent(position) >= 0 && percent(position) <= 100 && (
              <div
                className="playhead"
                style={{ left: `${percent(position)}%` }}
              >
                <i />
              </div>
            )}
          </div>
          <div className="time-ruler">
            {Array.from({ length: 5 }, (_, i) => (
              <span key={i}>
                {formatTime(viewStart + (viewDuration * i) / 4)}
              </span>
            ))}
          </div>
        </div>
        <div className="transport" ref={transport}>
          <div className="playback-buttons">
            <button
              className="icon-button"
              aria-label="Torna all’inizio del passaggio"
              disabled={!ready}
              onClick={() => seek(segment.start)}
            >
              <SkipBack size={19} />
            </button>
            <button
              className="play-button"
              aria-label={playing ? "Pausa" : "Riproduci"}
              disabled={!ready}
              onClick={toggle}
            >
              {playing ? (
                <Pause size={21} fill="currentColor" />
              ) : (
                <Play size={21} fill="currentColor" />
              )}
            </button>
            <button
              className={`icon-button ${project.loop ? "active" : ""}`}
              aria-label="Loop A/B"
              aria-pressed={project.loop}
              onClick={() => update({ loop: !project.loop })}
            >
              <Repeat2 size={21} />
            </button>
            <span className="current-time" data-testid="position">
              {formatTime(position, true)}
              <small> / {formatTime(project.duration)}</small>
            </span>
          </div>
          <label className="speed-control">
            <span>Velocità</span>
            <select
              aria-label="Velocità di riproduzione"
              value={project.speed}
              disabled={!pitch}
              onChange={(e) => update({ speed: Number(e.target.value) })}
            >
              {[0.25, 0.5, 0.65, 0.75, 0.85, 1, 1.25, 1.5].map((speed) => (
                <option key={speed} value={speed}>
                  {speed.toFixed(2)}×
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="loop-details">
          <div className="loop-inputs">
            {(["start", "end"] as const).map((b, i) => (
              <div className="boundary" key={b}>
                <label>
                  <span className="point-label">{i ? "B" : "A"}</span>
                  <PointInput
                    label={`Punto ${i ? "B" : "A"} in secondi`}
                    max={project.duration}
                    value={segment[b]}
                    commit={(value) => setBoundary(b, value)}
                  />
                  <small>s</small>
                </label>
                <button
                  aria-label={`Riduci punto ${i ? "B" : "A"} di 50 millisecondi`}
                  onClick={() => setBoundary(b, segment[b] - 0.05)}
                >
                  <Minus size={13} />
                </button>
                <button
                  aria-label={`Aumenta punto ${i ? "B" : "A"} di 50 millisecondi`}
                  onClick={() => setBoundary(b, segment[b] + 0.05)}
                >
                  <Plus size={13} />
                </button>
              </div>
            ))}
          </div>
          <span className="pitch-note">
            <Volume2 size={14} />
            {pitch ? "Intonazione originale" : "Rallentamento non supportato"}
          </span>
        </div>
      </section>
      {compact && (
        <div
          className="compact-player"
          role="region"
          aria-label="Player compatto"
        >
          <button
            className="compact-title"
            aria-label="Vai al player completo"
            onClick={() =>
              transport.current?.scrollIntoView({
                block: "center",
                behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "instant"
                  : "smooth",
              })
            }
          >
            <strong>{segment.title}</strong>
            <small>
              {formatTime(position, true)} · {formatTime(segment.start)}–
              {formatTime(segment.end)}
            </small>
          </button>
          <button
            className="icon-button"
            aria-label="Ricomincia dal player compatto"
            disabled={!ready}
            onClick={() => seek(segment.start)}
          >
            <SkipBack size={18} />
          </button>
          <button
            className="play-button"
            aria-label={
              playing
                ? "Pausa dal player compatto"
                : "Riproduci dal player compatto"
            }
            disabled={!ready}
            onClick={toggle}
          >
            {playing ? (
              <Pause size={19} fill="currentColor" />
            ) : (
              <Play size={19} fill="currentColor" />
            )}
          </button>
          <button
            className={`icon-button ${project.loop ? "active" : ""}`}
            aria-label="Loop dal player compatto"
            aria-pressed={project.loop}
            onClick={() => update({ loop: !project.loop })}
          >
            <Repeat2 size={20} />
          </button>
          <select
            aria-label="Velocità del player compatto"
            value={project.speed}
            disabled={!pitch}
            onChange={(e) => update({ speed: Number(e.target.value) })}
          >
            {[0.25, 0.5, 0.65, 0.75, 0.85, 1, 1.25, 1.5].map((speed) => (
              <option key={speed} value={speed}>
                {speed.toFixed(2)}×
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
}
