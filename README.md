<img src="public/icon.svg" width="56" height="56" alt="By Ear">

# By Ear

By Ear is a personal notebook for transcribing six-string guitar music by ear. Listen, repeat a passage, write tablature, and save your work in one place. The interface is in Italian, with responsive layouts for Mac and iPhone.

[Open By Ear](https://pallamagica.github.io/by-ear/)

- Import your own audio, view its waveform, set A/B loops, and slow playback down while preserving pitch.
- Keep separate passages with six-string tablature, chords, notes, and optional rhythm and playing-technique annotations. Rhythm annotations do not generate audio or MIDI.
- Export transcriptions as text or PDF, recover deleted projects and passages from a local trash, and install the app for offline use after the first online visit.
- Projects and imported audio stay in your browser on each device. No account or cloud sync is provided; use manual backups, including audio, to transfer or preserve your work.

Browser support for audio formats and available storage varies. A/B loops use media playback seeking and are not sample-accurate; background playback on iPhone is not guaranteed. The detailed usage, setup, and verification notes below are in Italian.

## Avvio

Richiede Node.js 22.12+ (consigliato Node 24).

```sh
npm ci
npm run dev
```

Apri l’indirizzo indicato da Vite. Per provare l’app sull’iPhone nella stessa rete, usa l’indirizzo di rete del Mac e la porta mostrata da Vite. Il Mac deve essere acceso e il firewall deve consentire la connessione.

## Uso senza Terminale

GitHub Pages è abilitato per questo repository pubblico. Il workflow pubblica l’app all’indirizzo <https://pallamagica.github.io/by-ear/> dopo il superamento delle verifiche sui push a `main`. Apri il link nel browser del Mac o dell’iPhone: non serve tenere acceso il Mac.

La pubblicazione contiene il codice e la demo originale. I file audio importati e i progetti restano nel browser di ciascun dispositivo; non vengono caricati su GitHub e non si sincronizzano. L’archivio della versione locale è distinto da quello online: per trasferire il lavoro usa il backup.

Il workflow `.github/workflows/checks.yml` compila con `GITHUB_PAGES=true`, che imposta il percorso Vite `/by-ear/`, esegue i test su macOS e pubblica l’artefatto `dist/` su Pages. Per un controllo locale della stessa build:

```sh
GITHUB_PAGES=true npm run build
GITHUB_PAGES=true npm run preview
```

Apri `/by-ear/` sull’indirizzo del server di preview. Lo sviluppo ordinario con `npm run dev` continua a usare il percorso `/`.

```sh
npm run build       # TypeScript e bundle di produzione in dist/
npm run preview     # verifica locale del bundle
npm test            # invarianti di loop, accordi e validazione
npx playwright install chromium webkit
npm run test:e2e    # flusso reale nei browser e frequenza audio
npm run test:pwa    # build Pages, uso offline e aggiornamenti
```

## Funzionalità

- Player compatto con play/pausa, ritorno ad A, loop e velocità quando i controlli principali escono dallo schermo, anche mentre si scrive.
- Cestino persistente per progetti (audio incluso) e passaggi, con annullamento immediato e recupero dopo la riapertura.
- Export della trascrizione completa in testo e PDF, con intervalli, accordatura, appunti, ritmo e tecniche.
- Durate intero, metà, quarto, ottavo e sedicesimo, note puntate e pause per colonna; hammer-on, pull-off, slide, bending di tono/semitono e vibrato per nota. La durata resta non indicata finché non la scegli: i progetti precedenti mantengono le proprie note senza ritmi inventati. Il ritmo non genera audio o MIDI; le tecniche sono annotate accanto al tasto, con h/p/slide riferiti alla nota successiva sulla stessa corda.
- Installazione come PWA e uso offline dopo il primo caricamento online, con tutti gli audio già importati. Gli aggiornamenti richiedono un clic esplicito, aspettano il salvataggio e fermano l’audio durante la riapertura.
- Tema scuro attivo al primo avvio, selettore chiaro/scuro e preferenza salvata sul dispositivo.
- Libreria con ricerca, preferiti, ordinamento, vista griglia o elenco e metadati modificabili.
- Importazione audio fino a 80 MB, soggetta ai codec del browser e alla memoria disponibile. WAV PCM, MP3 e M4A sono i formati consigliati. L’importazione decodifica il file per validarlo e costruire la forma d’onda.
- Forma d’onda dal file reale, ricerca della posizione, zoom fino a 16×, loop A/B con maniglie e campi in secondi. I pulsanti ± modificano i punti di 50 ms; il loop minimo è 100 ms.
- Riproduzione da 0.25× a 1.5× con `HTMLMediaElement.preservesPitch = true`.
- Passaggi indipendenti con intervallo, nome, stato, appunti e tablatura.
- Tablatura a sei corde: tasti 0–24, accordi nella stessa colonna, tastierino touch, navigazione tra corde e colonne, aggiunta/rimozione di colonne, annulla/ripeti (50 modifiche per sessione del passaggio).
- Autosalvataggio in IndexedDB di progetti **e audio**, ripristino dell’ultimo progetto e dell’ultima posizione, velocità e loop.
- Backup JSON con i file audio incorporati; importazione atomica e validata come copie, senza sovrascrivere il lavoro esistente. Limite del backup importato: 200 MB. I nuovi backup sono versione 2, con ritmo e tecniche; i backup versione 1 restano importabili. Il backup include i progetti attivi e i loro passaggi nel cestino; ripristina prima i progetti eliminati per includere anche questi.
- Demo con un arpeggio originale sintetizzato nell’app, senza file o musica di terzi.

## Installazione e uso offline

Nel menu laterale apri **Installa By Ear**. Su iPhone, in Safari: **Condividi → Aggiungi alla schermata Home**, quindi attiva **Apri come app** se disponibile. Su Mac, Safari offre **File → Aggiungi al Dock**; Chrome/Edge mostrano il comando Installa quando disponibile.

Dopo il primo accesso online, il service worker conserva l’interfaccia, i font e il codice dell’export PDF. Gli audio restano in IndexedDB: puoi riascoltare offline i file che hai già importato. Se il browser elimina i dati del sito, può eliminare sia la copia offline sia l’archivio. L’installazione non sostituisce il backup.

Quando appare **Aggiornamento disponibile**, apri il pannello e scegli **Aggiorna e riapri**. L’app non si ricarica da sola mentre stai lavorando. Su iPhone la versione nella Home potrebbe avere un archivio distinto da Safari: se necessario trasferisci i progetti con export/import del backup.

Il cestino è locale e mantiene anche i file audio, quindi occupa spazio. L’export testo/PDF serve alla lettura della trascrizione e non include l’audio; per conservare tutto usa il backup JSON.

## Dati e servizi

**La sincronizzazione è stata rimandata su richiesta.** Nessun account, Supabase, analytics o altro servizio esterno è configurato. Font e risorse dell’app sono inclusi nel bundle; nessun CDN è necessario a runtime.

L’archivio è separato per browser, dispositivo e origine (protocollo, host, porta). Aprire l’app sull’iPhone non mostra automaticamente i progetti del Mac. Il backup consente il trasferimento manuale. Un backup contiene l’audio: non commetterlo su GitHub.

I dati del browser possono essere rimossi dalle impostazioni, in navigazione privata o per pressione sullo spazio. Viene richiesta la persistenza dello storage dove disponibile, ma non è una garanzia: esporta i backup regolarmente. Lo stato “Salvato sul dispositivo” compare dopo la conferma della transazione IndexedDB. Le modifiche vengono scritte subito; durante la riproduzione la posizione viene aggiornata circa ogni 700 ms, oltre che alla pausa e al cambio di visibilità.

Il repository GitHub ospita il codice, non l’archivio personale e non i file importati. L’hosting usa GitHub Pages con repository pubblico, senza servizi a pagamento configurati. La sincronizzazione resta una decisione successiva.

## Architettura e fasi successive

React e TypeScript, Vite, `idb` per IndexedDB, audio HTML nativo e Web Audio solo per analizzare la forma d’onda. `model.ts` contiene il modello indipendente dalla UI; `storage.ts` gestisce archivio e backup. `Player.tsx` e `TabEditor.tsx` separano ascolto ed editing. CSS responsive ispirato al riferimento grafico fornito: barra laterale chiara, accento azzurro, libreria a schede.

Possibili prossime fasi, non implementate: prova e rifinitura delle nuove funzioni su iPhone reale; eventuale sincronizzazione privata. Se si sceglierà la sincronizzazione, un singolo servizio come Supabase potrà coprire autenticazione email, database con regole per utente e bucket audio privato. Serviranno configurazione e verifica dei limiti/costi di spazio e traffico; nessuna chiave amministrativa dovrà entrare nel browser.

Non sono incluse trascrizione AI, separazione strumenti, funzioni social, integrazioni musicali, riproduzione MIDI della tablatura o collaborazione concorrente tra schede. Utilizzare una sola scheda di modifica alla volta.

## Comandi

- **Spazio**: play/pausa; **L**: loop. Non intercettati mentre si scrive nei campi.
- Nella tablatura: **frecce** per spostarsi, numeri per i tasti, **Invio** per la colonna successiva (corda successiva in modalità accordo), **⌘/Ctrl+Z** annulla e **⌘/Ctrl+Shift+Z** ripeti.
- Su touch: seleziona la corda/cella e usa i pulsanti dei tasti. In modalità accordo il tastierino resta sulla colonna; altrimenti avanza dopo ogni nota.

## Verifica e limiti audio

I test Playwright coprono Chromium, WebKit desktop e WebKit con viewport/touch iPhone. Quest’ultimo **non è un iPhone reale**.

Il test del rallentamento importa un WAV a 440 Hz, riproduce il file attraverso il player e misura la frequenza tramite un analizzatore FFT Web Audio. Controlla che resti circa 440 Hz a 0.5× e che scenda a circa 220 Hz disattivando esplicitamente la correzione, come controllo positivo. Non equivale a una valutazione soggettiva della qualità su ogni brano o velocità.

Il loop usa il clock del media element, `requestAnimationFrame`, `timeupdate` e `ended`. Il test osserva almeno due ritorni reali a A durante la riproduzione. È un loop da studio, **non un loop campione per campione**: seek e time stretching possono creare una breve discontinuità. Non si garantiscono latenza o continuità con l’app in background.

Da verificare su Safari su un **iPhone reale**:

1. Importazione da File, in particolare MP3/M4A lunghi, e memoria disponibile.
2. Primo Play dopo un tocco, pausa/ripresa, auricolari e cambio uscita audio.
3. Loop a diverse lunghezze e velocità, precisione percepita e artefatti del time stretching.
4. Maniglie, zoom, regolazione fine e tastierino, anche con la tastiera iOS aperta.
5. Ripristino dopo chiusura/riapertura di Safari; export/import del backup dall’app File.
6. Installazione dalla Home, disponibilità offline e aggiornamenti della nuova versione.
7. Interruzioni, blocco schermo e cambio app: la riproduzione e il loop in background non sono garantiti.

Vedi [VERIFICATION.md](VERIFICATION.md) per i risultati della verifica eseguita.
