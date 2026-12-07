/// <reference types="vite-plugin-pwa/client" />
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, RefreshCw, X } from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";
interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
export function InstallApp({ canUpdate }: { canUpdate: boolean }) {
  const [open, setOpen] = useState(false),
    [prompt, setPrompt] = useState<InstallPrompt | null>(null),
    [installed, setInstalled] = useState(false),
    [error, setError] = useState("");
  const close = useRef<HTMLButtonElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError: () =>
      setError(
        "La disponibilità offline non è ancora pronta. Riprova con una connessione attiva.",
      ),
  });
  useEffect(() => {
    const display = matchMedia("(display-mode: standalone)");
    const sync = () =>
      setInstalled(
        display.matches ||
          Boolean(
            (navigator as Navigator & { standalone?: boolean }).standalone,
          ),
      );
    sync();
    const capture = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const complete = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", complete);
    display.addEventListener("change", sync);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", complete);
      display.removeEventListener("change", sync);
    };
  }, []);
  useEffect(() => {
    if (open) close.current?.focus();
  }, [open]);
  function dismiss() {
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <>
      <button
        ref={trigger}
        className="nav-item install-trigger"
        onClick={() => setOpen(true)}
      >
        {needRefresh ? <RefreshCw size={17} /> : <Download size={17} />}
        <span>
          {needRefresh
            ? "Aggiornamento disponibile"
            : installed
              ? "By Ear installata"
              : "Installa By Ear"}
        </span>
      </button>
      {open &&
        createPortal(
          <div
            className="modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) dismiss();
            }}
          >
            <section
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-label="Installa By Ear"
              onKeyDown={(e) => {
                if (e.key === "Escape") dismiss();
                if (e.key === "Tab") {
                  const elements =
                    e.currentTarget.querySelectorAll<HTMLButtonElement>(
                      "button:not(:disabled)",
                    );
                  if (e.shiftKey && document.activeElement === elements[0]) {
                    e.preventDefault();
                    elements[elements.length - 1].focus();
                  } else if (
                    !e.shiftKey &&
                    document.activeElement === elements[elements.length - 1]
                  ) {
                    e.preventDefault();
                    elements[0].focus();
                  }
                }
              }}
            >
              <button
                ref={close}
                className="icon-button modal-close"
                aria-label="Chiudi installazione"
                onClick={dismiss}
              >
                <X size={19} />
              </button>
              <span className="modal-icon">
                <Download size={25} />
              </span>
              <span className="eyebrow">SEMPRE A PORTATA DI ASCOLTO</span>
              <h2>
                {installed
                  ? "By Ear è già un’app."
                  : "Un posto sulla tua Home."}
              </h2>
              <p>
                Apri By Ear dalla sua icona. Dopo il primo caricamento online,
                il taccuino e gli audio già importati possono essere usati anche
                senza connessione.
              </p>
              {prompt && !installed && (
                <button
                  className="primary-button wide"
                  onClick={async () => {
                    try {
                      await prompt.prompt();
                      const choice = await prompt.userChoice;
                      setPrompt(null);
                      if (choice.outcome === "accepted") setInstalled(true);
                    } catch {
                      setError(
                        "Usa il menu del browser per aggiungere By Ear alla schermata Home.",
                      );
                    }
                  }}
                >
                  Installa l’app
                </button>
              )}
              {!installed && (
                <div className="info-box">
                  <strong>Su iPhone e iPad</strong>
                  <p>
                    In Safari apri Condividi → Aggiungi alla schermata Home. Se
                    disponibile, attiva “Apri come app”, poi tocca Aggiungi.
                  </p>
                  <br />
                  <strong>Sul Mac</strong>
                  <p>
                    In Safari usa File → Aggiungi al Dock. In Chrome o Edge usa
                    il pulsante Installa nella barra degli indirizzi.
                  </p>
                </div>
              )}
              <p className="fine-print">
                {offlineReady
                  ? "La copia offline è pronta."
                  : "La copia offline si prepara al primo caricamento online."}{" "}
                L’installazione non attiva la sincronizzazione. Su iPhone
                l’archivio della versione Home potrebbe essere distinto da
                Safari: trasferisci i progetti con un backup, se necessario.
              </p>
              {needRefresh && (
                <div className="info-box">
                  <p>
                    Una nuova versione è pronta. L’aggiornamento ricarica l’app;
                    l’audio si fermerà. Puoi applicarlo quando il salvataggio è
                    terminato.
                  </p>
                  <button
                    className="primary-button wide"
                    disabled={!canUpdate}
                    onClick={() => void updateServiceWorker(true)}
                  >
                    Aggiorna e riapri
                  </button>
                </div>
              )}
              {error && <p role="alert">{error}</p>}
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
