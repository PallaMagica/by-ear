# Verifica della prima versione

Verifica locale del 7 dicembre 2026, macOS Apple Silicon, Node 26.13.1. La CI è configurata per Node 24 su macOS; questi risultati descrivono l’esecuzione locale.

## Esito

- `npm run build`: TypeScript e bundle di produzione completati.
- `npm test`: 4 test unitari superati.
- `npm run test:e2e -- --workers=3`: 24 test browser superati, 8 scenari ciascuno in Chromium, WebKit desktop e WebKit con emulazione iPhone 13.
- `npm audit`: nessuna vulnerabilità rilevata nelle dipendenze installate.

## Flusso verificato

1. Importazione di un WAV reale tramite selettore file, creazione del progetto e disponibilità del player.
2. Riproduzione effettiva con loop: rilevati almeno due ritorni del clock audio da B ad A a velocità 0.5×.
3. Regolazione numerica frazionaria, incrementi/decrementi di 50 ms, zoom e trascinamento della maniglia B. Sul profilo iPhone l’incremento usa un evento touch (`tap`). Ricerca della posizione nella forma d’onda.
4. Note su corde diverse nella stessa colonna, tastierino, modalità accordo, annulla/ripeti e separazione della tablatura tra passaggi.
5. Salvataggio di note, accordi, appunti, stato, loop e posizione; ricarica completa della pagina e recupero dei valori e del progetto aperto.
6. Esportazione del backup e confronto byte per byte tra audio importato ed esportato. Ripristino del backup come copie e lettura delle note e dell’audio del progetto ripristinato.
7. Ricerca e preferiti; layout del workspace senza scorrimento orizzontale della pagina nel profilo mobile. La tablatura scorre nel proprio contenitore.
8. Tema dark al primo avvio, cambio a light e conservazione della preferenza dopo la ricarica.
9. Scorciatoie play/pausa, loop e navigazione/inserimento nella tablatura.

## Intonazione: verifica del segnale

Il test `tests/e2e/pitch.spec.ts` genera un WAV sinusoidale a 440 Hz, lo importa nell’app e analizza l’uscita del suo elemento audio tramite Web Audio e FFT (8.192 campioni). Il media element viene avviato dal pulsante Play dell’app.

In tutti e tre i profili, il picco misurato è circa **439,45 Hz sia a 1× sia a 0.5× con correzione attiva**. La differenza da 440 Hz dipende dalla risoluzione in frequenza della FFT. Disattivando esplicitamente `preservesPitch`, il controllo positivo misura circa **222,66 Hz a 0.5×**, vicino all’ottava inferiore attesa di 220 Hz.

Questa prova verifica il comportamento reale del segnale nel browser automatizzato. Non valuta la qualità del time stretching su musica complessa, tutte le velocità o l’hardware di un iPhone fisico.

## Problemi individuati e risolti

- WebKit rifiutava la preparazione di Blob/File per IndexedDB nell’ambiente di test. Gli audio vengono ora salvati come ArrayBuffer con tipo MIME e ricostruiti alla lettura; i byte vengono letti prima di aprire la transazione. Archivio, importazione ed export sono stati provati dopo la correzione.
- La preferenza dell’ultimo progetto poteva essere cancellata prima del ripristino iniziale. Il salvataggio della preferenza attende il caricamento dell’archivio.
- Il focus rinviato al frame successivo poteva perdere una nota digitata subito dopo una freccia. La navigazione tra celle ora sposta il focus in modo sincrono.

## Prove ancora necessarie

**Nessuna prova è stata eseguita su un iPhone reale.** Il profilo iPhone di Playwright usa WebKit sul Mac, con viewport e input touch emulati.

Sul dispositivo reale occorre verificare: selezione file da File, codec e memoria con brani lunghi; primo avvio con gesto utente; qualità del rallentamento e discontinuità del loop; auricolari e cambi di uscita; maniglie e tastierino con tastiera iOS; backup nell’app File; riapertura di Safari, interruzioni e blocco schermo. Il loop in background e a schermo bloccato non è garantito.

Il loop usa seek del media element e controlli del clock nel browser: i punti possono essere regolati di 50 ms, ma non si garantiscono continuità campione per campione o precisione temporale equivalente a una DAW.

## Pubblicazione GitHub Pages

La build per Pages viene preparata con `GITHUB_PAGES=true` per risolvere script, CSS, font e icona sotto `/by-ear/`. Il workflow pubblica solo dopo le verifiche sui push a `main`. Le prove audio della CI usano macOS: nella prima esecuzione su Linux, WebKit manteneva la frequenza anche quando il controllo positivo disattivava `preservesPitch`; la stessa prova è passata su macOS, senza ridurne le asserzioni.
