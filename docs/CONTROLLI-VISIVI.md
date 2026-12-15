# Controlli visivi

Controlli dell'aspetto delle pagine. Ogni controllo indica che cosa si guarda, come lo si fa e com'è andato.

**Dal 15/12/2026 il controllo è automatico:** `e2e/impaginazione.spec.js`, nella suite Playwright (`npm run e2e`), gira in CI in un job separato. Le due sezioni qui sotto descrivono come è nato, quando era uno script manuale fuori dal repository. La misura è la stessa, vedi l'ultima sezione.

## Calcolatore: testi di aiuto e campi (14/12/2026)

**Problema.** La classe `.hint` aveva `margin-top: -6px`, pensato per un testo staccato dai campi. Usata sotto gli input, risaliva di 6 px dentro l'input sopra. In più i campi fuori da `.grid3` (Numero POD, Potenza impegnata, Tipo di cliente) non avevano spazio tra loro.

**Correzione.**
- `.hint` ha `margin-top: 6px`, come `.fonteConsumo`, e nessun margine sotto.
- Lo spazio tra i campi viene da una sola regola: il contenitore `.campi`, flex in colonna con `gap: 1rem`, oppure `.grid3`, che ha lo stesso `gap`.
- Il testo sulle fasce è ora dentro il campo "Consumo annuo totale", di cui parla.

**Come.** Uno script Playwright, tenuto fuori dal repository, apre `/consumi/calcolo` sulla build (`npm run preview`). Prima di caricare la pagina scrive in localStorage un profilo di prova e i dati del contratto. Poi:
1. fa lo screenshot del pannello dei dati, a 390 px e a 1280 px;
2. misura i rettangoli di tutti gli elementi con testo o di input del pannello: etichette, input, select, pulsanti, testi di aiuto, testi della fonte, "da inserire", riquadri di verifica, valori in sola lettura;
3. segnala ogni coppia che si sovrappone per più di 1 px, a meno che un elemento sia contenuto nell'altro.

Tre stati:

| Stato | Dati |
|---|---|
| Bolletta con Box | prezzo 0,1214 dal Box (0,1102 + perdite 0,0112), quota 216, potenza 16,5, fasce |
| Bolletta senza Box | prezzo 0,12798192771… dalle righe di dettaglio, quota 216, potenza 16,5, fasce |
| Campi "da inserire" | prezzo, quota fissa, potenza e tipo cliente non letti, bolletta senza prezzo |

**Esito.**

| | Prima (c8ad963) | Dopo |
|---|---|---|
| Con Box, 390 e 1280 px | 4 sovrapposizioni di 6 px (fasce, prezzo, PUN, potenza) | 0 |
| Senza Box, 390 e 1280 px | 4 sovrapposizioni di 6 px | 0 |
| Da inserire, 390 e 1280 px | 3 sovrapposizioni di 6 px | 0 |

Guardando gli screenshot sono emersi altri due difetti, poi corretti:
- il riquadro "verifica il prezzo" dentro il campo aveva un margine sotto in più (lo spazio prima di "Quota fissa" era doppio);
- il link della fonte del PUN aveva il blu predefinito del browser, quasi illeggibile sullo sfondo scuro.

**Altri margini negativi nei CSS** (`margin…: -`):
- `ESGQuestionnaire.module.css`, `.tab { margin-bottom: -1px }`: la linea della scheda attiva copre il bordo della barra, nessun testo coinvolto;
- `index.css`, `.sr-only { margin: -1px }`: tecnica standard per i testi riservati ai lettori di schermo, invisibili.

Nessuno dei due ha l'effetto di `.hint`.

## Tutte le schede: risultati, Offerte, Storico, CER, ESG (15/12/2026)

**Problema segnalato.** Nel confronto annuo del calcolatore l'etichetta "kWh/anno" finiva sotto le barre, a 390 px e anche a 1280 px. `.barLabel` aveva una larghezza fissa di 24 px, pensata per etichette come "F1".

**Come.** Lo script del controllo precedente è stato esteso:
- **Area controllata:** tutto il contenuto della pagina (`main`), non più il solo pannello dei dati.
- **Elementi:** ogni elemento con testo proprio e ogni campo (input, select, pulsanti), scartando quelli invisibili.
- **Sovrapposizioni:** come prima, più di 1 px, salvo un elemento contenuto nell'altro.
- **Testo che esce dal proprio riquadro:** un elemento con `scrollWidth` maggiore della sua larghezza, senza scorrimento.
- **Unità di misura dentro un campo** (kWh, €/anno, tCO₂…): sono accettate solo se il campo le lascia spazio, cioè se l'area del testo (bordo destro meno il padding destro) finisce prima dell'unità.

Undici casi, ciascuno a 390 e a 1280 px:

| Caso | Indirizzo | Dati |
|---|---|---|
| Calcolatore con Box / senza Box / da inserire / esempio | `/consumi/calcolo` | come sopra; "esempio" = primo avvio |
| Offerte con Box / esempio | `/consumi/offerte` | catalogo reale |
| Storico | `/consumi/storico` | tre mesi salvati |
| CER, ESG | `/cer`, `/esg` | schermate iniziali |
| Modulo CER, questionario ESG | `/cer`, `/esg` | dopo il clic su "nuova CER" e "inizia" |

**Esito.**

| | Prima | Dopo |
|---|---|---|
| Etichetta delle barre (calcolatore: con Box, senza Box, esempio; 390 e 1280 px) | "kWh/anno" esce di 29 px dal suo riquadro, sotto le barre | 0 |
| Unità nei campi del calcolatore (tutti gli stati) | 4–6 campi senza spazio per l'unità: un numero lungo finiva sotto "€/kWh", "€/anno", "kWh" | 0 |
| Unità nei campi del questionario ESG | 7 campi senza spazio per "tCO₂", "MWh", "%", "m³", "€" | 0 |
| Soglia dell'avviso contratto ("€/anno") | nessuno spazio riservato all'unità | 0 |
| Offerte, Storico, CER, modulo CER | 0 | 0 |

**Correzione.**
- Le barre sono una griglia: etichetta e valori sulla prima riga, barre a tutta larghezza sotto. Nessuna larghezza fissa.
- I campi con unità hanno un padding destro pari all'unità più larga più un margine: `.inputWrap input` 60 px, il questionario ESG 52 px, la soglia 52 px.

La tabella dello storico a 390 px si scorre in orizzontale (`overflow-x: auto`): è voluto, non è una sovrapposizione.

## In CI dal 15/12/2026

Lo script è diventato `e2e/impaginazione.spec.js` (DECISIONI, riga 68): stessi undici casi, a 390 e 1280 px, stessa misura. Un test per caso e larghezza: 22 test. Dal 15/12 i casi sono 16, a tre larghezze e in due lingue: vedi la sezione seguente.

- **Misure, non immagini.** Gli screenshot confrontati pixel per pixel cambiano con il sistema operativo, i font e la versione del browser (Mac in locale, Linux in CI): darebbero falsi allarmi. Una sovrapposizione misurata è un difetto ovunque. Lo screenshot si salva solo se un test fallisce, insieme alla traccia, come artefatto della CI.
- **Pagina ferma prima di misurare:** font caricati, rete ferma, nessuna animazione CSS in corso (il browser chiede movimento ridotto). Nessuna attesa a tempo.
- **Una pagina vuota non passa:** ogni schermata deve avere almeno 5 elementi misurati.
- **Controprova:** togliendo la sola correzione delle barre (ca46c65), 6 test falliscono con «"kWh/anno" esce dal riquadro (53 > 24 px)»; togliendo anche il padding dei campi, falliscono 8 test, con le unità sotto i numeri.

Da eseguire in locale: `npm run e2e` (tutta la suite) oppure `npx playwright test e2e/impaginazione.spec.js`.

## Testo fuori dallo schermo: presentazione, onboarding, questionario ESG (15/12/2026)

**Problema segnalato** (prova dal telefono): nella presentazione il titolo grande usciva dallo schermo ed era tagliato. `.heroTitle` aveva `font-size: clamp(56px, 10vw, 120px)`. In Syne 800, "CONTROLLA" è larga 10,3 volte la dimensione del carattere, quindi a 56 px misurava 576 px su uno schermo di 360 o 390. L'`overflow-x: hidden` della pagina tagliava il testo invece di farlo vedere, e il documento non scorreva: il controllo dello scorrimento non bastava a vederlo.

**Nuovo controllo:** nessun testo o campo esce dai bordi dello schermo. Si misurano:
- la larghezza del documento (`scrollWidth`) rispetto alla finestra;
- il riquadro di ogni testo (le righe del testo, non il contenitore) e di ogni campo.

Sono esclusi i testi per i lettori di schermo, le parti inert o nascoste (il menu laterale chiuso) e i contenuti di un riquadro che scorre apposta (la tabella dello storico). Un antenato con `overflow: hidden` non li esclude: è proprio il caso del testo tagliato.

**Copertura:** 16 casi, cioè gli 11 di prima più presentazione, onboarding (passo 1 e settore), benvenuto e scelta del servizio. Ciascuno a 360, 390 e 1280 px, in italiano e in inglese: 96 test.

**Esito.**

| | Prima | Dopo |
|---|---|---|
| Presentazione, 360 e 390 px, it/en | "CONTROLLA" da −108 a 468 px (360), "CONTROL" da −52 a 412 px; anche il sottotitolo esce, perché la parola allarga il contenitore | 0 |
| Onboarding, 360 px | "Benvenuto in Lumia" esce dal riquadro (234 > 214 px): 2rem + 2,5rem di margine per lato | 0 |
| Questionario ESG, 360 e 390 px, it/en | le tre linguette sono larghe 611 px: la pagina scorre in orizzontale e "Governance" è fuori schermo | 0 |
| Tutto il resto | 0 | 0 |

**Correzione.**
- **Titolo:** `clamp(28px, calc(9.5vw - 6px), 120px)`. Il limite è (larghezza − 64 px) / 10,3, perché il contenitore ha 32 px di margine per lato, e 9,5vw − 6 px resta sotto quel limite a ogni larghezza. Il minimo di 28 px basta da 352 px in su. Sul desktop il titolo resta quasi uguale: 115 px a 1280.
- **Onboarding:** sotto i 480 px, 1rem di margine e 1,5rem di padding della scheda. La dimensione del titolo non cambia.
- **Linguette ESG:** sotto i 600 px si dividono la larghezza, con icona, nome e conteggio in colonna.
- **Barra della presentazione** (visto negli screenshot, non dal test): a 360 px il logo e "Entra →" andavano su due righe. Ora non vanno a capo, e sotto i 480 px il margine laterale è 1,25rem.

**Controprova:** con il solo clamp vecchio, 4 test falliscono (presentazione a 360 e 390 px, it/en) su "CONTROLLA" e "CONTROL".

**Correzione della suite.** `reducedMotion: 'reduce'` era scritto direttamente in `use` e Playwright lo ignorava: va in `contextOptions`. Le pagine dell'app passavano lo stesso, perché le loro animazioni finiscono da sole e la misura le aspetta. Le animazioni infinite della presentazione (griglia, particelle) invece non finivano mai. Ora il movimento ridotto è attivo davvero.

**Prima esecuzione in CI (Linux), 15/12.** 111 test su 115 sono passati. Fallivano Offerte a 360 px, in italiano e in inglese, con `"fonte: Portale Offerte…" ⟷ "GME"`. Era un falso allarme della misura: su Linux il carattere è leggermente più largo e il link delle fonti va a capo a metà. Il riquadro complessivo di un elemento in riga spezzato su due righe copre la larghezza di entrambe le righe, quindi "toccava" anche "GME", che però sulla seconda riga gli sta accanto, senza sovrapporsi. Sul Mac lo stesso caso si presenta a 338–356 e 464–612 px, ma non a 360 o 390. Ora si confrontano i riquadri delle singole righe (`getClientRects`). Controprova: a 500 px Offerte falliva con la misura vecchia e passa con quella nuova; le sovrapposizioni vere (unità sotto i numeri, barre) restano segnalate.

## 340 px (15/12/2026)

La suite misura anche a 340 px: 18 casi × 4 larghezze × 2 lingue, 144 test.

| | Prima | Dopo |
|---|---|---|
| Offerte, it/en | l'importo annuo ("6.852,50 €/anno") esce dallo schermo di 2 px (da 268 a 342 px) | 0 |
| Benvenuto, en | "Energy, renewable communities and sustainability" esce dal riquadro (282 > 276 px) | 0 |
| ESG, en | "Assess your company's sustainability" esce dal riquadro (324 > 308 px) | 0 |

**Correzione,** solo sotto i 360 px, così le larghezze già controllate restano identiche:
- riquadri delle offerte con 1,25rem di margine interno invece di 1,75rem;
- titolo del benvenuto a 26 px e titolo ESG a 28 px.

Scartata prima: `minmax(0, 1fr)` per la colonna centrale della riga. L'importo rientrava, ma prezzi e note uscivano dalla colonna, schiacciata a 33 px.
