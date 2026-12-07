# By Ear — istruzioni per gli agenti

## Prodotto e perimetro

By Ear è un taccuino personale, in italiano, per trascrivere a orecchio brani per chitarra a sei corde. Il ciclo prioritario è ascolta → ripeti → trascrivi → salva.

- Conservare il layout responsive per Mac e iPhone, i controlli touch e le scorciatoie da tastiera.
- Il tema iniziale è scuro; la scelta chiaro/scuro viene salvata sul dispositivo.
- Lo stile segue il riferimento fornito: barra laterale, libreria a schede, superfici sobrie e accento azzurro.
- La sincronizzazione è stata esplicitamente rimandata. L'archivio è locale al browser, con backup manuale di progetti e audio. Non presentarlo come sincronizzato.
- Sono incluse, su richiesta dell'utente, installazione PWA e uso offline, player compatto, cestino, export testo/PDF e annotazioni di ritmo e tecniche. Restano esclusi AI, separazione strumenti, funzioni social e integrazioni musicali.

## Repository e architettura

Repository: <https://github.com/PallaMagica/by-ear>, ramo principale `main`.

Stack: React, TypeScript, Vite, IndexedDB tramite `idb`; font inclusi nel bundle. Nessun backend o account richiesto.

- `src/App.tsx`: libreria, progetti, passaggi, appunti, tema e coordinamento del salvataggio.
- `src/Player.tsx`: riproduzione, forma d'onda, selezione A/B, zoom e velocità.
- `src/TabEditor.tsx`: celle della tablatura, accordi, tastierino e cronologia di modifica.
- `src/model.ts`: modello dati, intervalli, modifica delle note e validazione del backup.
- `src/storage.ts`: IndexedDB e importazione/esportazione dei backup.
- `src/audio.ts`: analisi dei file e generazione della demo originale.
- `src/export.ts`: esportazione testo e PDF; `src/InstallApp.tsx`: installazione PWA e aggiornamenti su richiesta.
- `src/features.css`: stili del player compatto, del cestino e della notazione. Il service worker è generato da `vite-plugin-pwa` nella build, con scope `/by-ear/` su Pages.
- `src/styles.css` e `src/themes.css`: layout responsive e temi.
- `tests/model.test.ts` e `tests/e2e/`: test unitari e prove browser, inclusa la misura del segnale audio.
- `README.md`: avvio, funzionalità e limiti. `VERIFICATION.md`: risultati verificati e prove ancora necessarie.

## Vincoli da preservare

- La velocità del media element deve mantenere l'intonazione con `preservesPitch`. Gestire gli errori di `play()` e avviare l'audio da un gesto dell'utente; non introdurre autoplay.
- I punti A/B devono rimanere entro la durata del file e formare un intervallo valido. Mantenere i campi numerici e gli incrementi di 50 ms anche quando si modificano le maniglie.
- Il loop usa seek del media element: non promettere precisione campione per campione o riproduzione affidabile in background su iOS.
- In IndexedDB salvare l'audio come byte (`ArrayBuffer`) e tipo MIME: il salvataggio diretto di Blob/File ha causato errori in WebKit. Leggere i file prima di aprire la transazione, per evitarne la chiusura automatica in Safari.
- Confermare lo stato di salvataggio solo dopo il completamento della transazione e gestire anche il rigetto di `tx.done`.
- Il backup include gli audio, viene validato e viene importato atomicamente come copie. Non sovrascrivere i progetti esistenti durante il ripristino.
- Le note nella stessa colonna costituiscono un accordo. Ogni passaggio conserva tablatura e appunti indipendenti. La navigazione con le frecce deve spostare subito il focus per non perdere la nota successiva.
- Non commettere audio personali, backup, credenziali, `node_modules`, build o risultati dei test.
- I progetti della versione precedente non hanno `notation`, `deletedAt` o `deletedSegments`: trattare questi campi come opzionali. Non attribuire automaticamente una durata alle colonne esistenti. I backup nuovi hanno versione 2; continuare a importare quelli di versione 1.
- Note e metadati ritmici devono mantenere lo stesso numero e ordine di colonne anche durante aggiunta, eliminazione, annulla e ripeti. Le tecniche sono associate alle singole corde. Il ritmo è annotato e non genera audio/MIDI.
- L'eliminazione di progetti e passaggi usa il cestino locale persistente. Gli audio dei progetti eliminati devono restare disponibili per il ripristino.
- Il player compatto controlla lo stesso elemento audio del player completo. Gli aggiornamenti della PWA devono attendere una scelta esplicita, senza ricariche automatiche durante il lavoro.

## Sviluppo e verifica

Usare Node 24, come nella CI, o una versione compatibile con le dipendenze.

```sh
npm ci
npm run dev
npm run build
npm test
npx playwright install chromium webkit
npm run test:e2e -- --workers=3
npm run test:pwa
```

Per modifiche a player, editor o persistenza eseguire le prove browser pertinenti, oltre alla build e ai test unitari. Il test di intonazione misura un tono a 440 Hz a velocità normale e dimezzata, con un controllo positivo senza correzione.

La suite copre Chromium, WebKit desktop e WebKit con viewport/touch iPhone. L'emulazione non equivale a un iPhone reale: distinguere sempre i risultati automatici dalle prove fisiche ancora necessarie, soprattutto per codec, memoria, audio, gestione file e interruzioni.

La suite PWA usa una build di produzione nel percorso `/by-ear/` e verifica offline, export PDF offline e aggiornamenti espliciti del service worker. Usa la directory `test-results-pwa/`, separata dai test dell'app. L'override di `glob` per `workbox-build` usa una versione corretta delle dipendenze di build: verificare generazione del service worker e `npm audit` se si aggiornano queste dipendenze.

Per modifiche solo alla documentazione sono sufficienti il controllo di formattazione e `git diff --check`; non dichiarare di aver rieseguito i test funzionali.

Formattazione: Prettier. Aggiornare la documentazione quando cambia il comportamento, senza attribuire a una verifica precedente risultati su codice diverso.

GitHub ospita il codice. GitHub Desktop gestisce il checkout locale. Il workflow `.github/workflows/checks.yml` prepara la build per `/by-ear/` con `GITHUB_PAGES=true` e pubblica su GitHub Pages dopo il superamento delle verifiche, soltanto sui push a `main`. La funzionalità Pages deve essere abilitata nelle impostazioni del repository. Verificare l'esito del deployment e l'URL prima di dichiarare che una versione è online. La pubblicazione non sincronizza i dati dei browser.
