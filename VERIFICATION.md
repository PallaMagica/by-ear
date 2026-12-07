# Verifiche di By Ear

## Versione 0.2 — player compatto, recupero, export e PWA

Verifica locale del 7 dicembre 2026 su macOS Apple Silicon, Node 26.13.1. La CI usa Node 24 su macOS e pubblica su Pages soltanto dopo le verifiche.

- `npm test`: **8 test unitari** superati.
- `npm run test:e2e -- --workers=3`: **39 test browser**, 13 scenari ciascuno in Chromium, WebKit desktop e WebKit con viewport/touch iPhone 13.
- `npm run test:pwa`: **2 scenari di produzione** in Chromium e WebKit, nel percorso `/by-ear/`.
- Build TypeScript/Vite, generazione del service worker e controllo di formattazione completati.
- `npm audit`: nessuna vulnerabilità rilevata nelle dipendenze installate. L’override di `glob` per Workbox mantiene la generazione del service worker con una versione corretta delle dipendenze di build.

### Nuove funzioni verificate

1. Il player compatto compare quando i controlli principali escono dalla vista. Comanda un solo elemento audio: pausa, ritorno ad A, velocità e prosecuzione della riproduzione restano coerenti anche dopo lo scroll e la modifica degli appunti.
2. Durate, note puntate, pause e tecniche restano allineate alle colonne quando si aggiunge o elimina una colonna e durante annulla/ripeti. Note, ritmo e tecnica vengono ritrovati dopo una ricarica completa.
3. Un passaggio eliminato viene recuperato subito con “Annulla eliminazione” e, dopo ricarica, dal cestino. Il ripristino conserva note e appunti e reinserisce il passaggio nella posizione originale.
4. Un progetto eliminato non compare nella libreria; dopo ricarica il cestino lo ripristina con note e audio realmente riproducibile.
5. Export testo e PDF: verificati file scaricati, contenuto delle note, durata, tecnica e appunti. Il test estrae e decomprime i flussi del PDF per verificare il contenuto, oltre alla firma del file.
6. Backup versione 2: verificata conservazione di ritmo e tecniche ed importazione come copie. Backup versione 1: importato dall’interfaccia un progetto senza metadati ritmici; le note rimangono corrette e la durata resta non indicata.
7. PWA: manifest, scope e start URL `/by-ear/`, icone PNG e controllo del service worker. Dopo il caricamento online, il browser viene messo offline: l’app si ricarica, ritrova note e appunti, riproduce l’audio locale e genera un PDF senza rete.
8. Aggiornamento PWA in Chromium: una versione diversa del service worker attiva l’avviso ma non ricarica la pagina. La riapertura avviene soltanto dopo “Aggiorna e riapri”; le note vengono ritrovate dopo la navigazione.

### Funzioni precedenti ricontrollate

Importazione WAV dal selettore file; libreria, ricerca, preferiti e tema; accordi e tastierino; scorciatoie; autosalvataggio e ripristino dell’ultima posizione; regolazioni A/B da 50 ms, zoom e maniglia; almeno due ritorni reali del clock audio da B ad A a 0.5×; backup con confronto byte per byte dell’audio.

Il test di intonazione importa un WAV a 440 Hz e misura il segnale riprodotto tramite Web Audio e FFT (8.192 campioni). In locale il picco è circa **439,45 Hz sia a 1× sia a 0.5× con correzione attiva**, in tutti e tre i profili. Disabilitando la correzione, il controllo positivo misura circa **222,66 Hz a 0.5×**, vicino all’ottava inferiore attesa di 220 Hz. La differenza è compatibile con la risoluzione della FFT.

### Limiti e prove sul dispositivo

L’utente ha riferito che la versione precedente funziona bene sul proprio iPhone. **Le nuove funzioni non sono state provate da questo agente su un iPhone fisico**: il profilo iPhone di Playwright usa WebKit sul Mac.

Restano da verificare sul dispositivo: installazione da Safari sulla Home e relativo archivio; riapertura offline dell’app installata; scaricamento TXT/PDF e backup nell’app File; posizione del player con la tastiera iOS aperta; gesto iniziale di riproduzione, auricolari e interruzioni; codec e memoria con brani lunghi; qualità percepita del rallentamento e discontinuità del loop.

Il loop usa seek del media element e controlli del clock nel browser. Non garantisce continuità campione per campione o riproduzione affidabile in background/a schermo bloccato. La notazione ritmica e le tecniche sono annotazioni: non generano una riproduzione MIDI.

## Pubblicazione

La build Pages usa `GITHUB_PAGES=true` per risolvere script, CSS, font, icone, manifest e service worker sotto `/by-ear/`. La CI esegue entrambe le suite browser prima di pubblicare l’artefatto. Gli aggiornamenti della PWA richiedono un’azione esplicita dell’utente. L’hosting non sincronizza progetti o audio.
