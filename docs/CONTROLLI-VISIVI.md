# Controlli visivi manuali

Controlli dell'aspetto delle pagine che non sono in CI.
Lo script (Playwright, fuori dal repository) si rilancia a ogni modifica di layout. Il motivo è spiegato in fondo. Ogni controllo indica che cosa si guarda, come lo si fa e com'è andato.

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

## Perché non in CI

- Gli screenshot confrontati pixel per pixel cambiano con il sistema operativo, i font e la versione del browser: in CI darebbero falsi allarmi.
- Il controllo delle sovrapposizioni è più stabile, ma richiede Playwright e Chromium come nuova dipendenza, cosa che il piano di lavoro evita se non è indispensabile.
- Le regole che hanno causato il difetto ora sono scritte in modo da non poterlo ripetere: nessun margine negativo e spazio tra i campi da un solo contenitore.
