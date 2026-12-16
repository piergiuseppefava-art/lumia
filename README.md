# ⚡ Lumia — Energy tool per PMI italiane

![CI](https://github.com/piergiuseppefava-art/lumia/actions/workflows/ci.yml/badge.svg)

**Demo:** [lumia-energy.vercel.app](https://lumia-energy.vercel.app) · [English below](#in-english)

Autore: Piergiuseppe Fava · [LinkedIn](https://www.linkedin.com/in/piergiuseppe-fava-647347314)

## In breve

Carichi la bolletta della luce dell'azienda (PDF o foto). L'AI legge consumi e prezzo, Lumia li confronta con il PUN e con le offerte business del Portale Offerte (catalogo del 14/12/2026) e mostra quanto potresti risparmiare. Aiuta anche a costituire una Comunità Energetica Rinnovabile e a misurare il profilo ESG da presentare in banca.

![Dalla bolletta di esempio alle offerte](docs/img/demo.gif)

*Quello che vede un visitatore: la bolletta di esempio, letta senza AI, e le offerte. Dati inventati.*

| Offerte | Calcolatore, telefono | Profilo ESG |
|---|---|---|
| ![Classifica delle offerte](docs/img/offerte-desktop.jpg) | ![Risultati del calcolatore sul telefono](docs/img/calcolatore-telefono.jpg) | ![Profilo ESG](docs/img/esg-desktop.jpg) |

**Come provarlo**
- **Demo per tutti, senza costi.** Il sito pubblico non chiama l'AI per i visitatori. "Prova con la bolletta di esempio" carica una bolletta inventata, letta senza AI; i documenti della CER e il report ESG di esempio sono stati generati una volta dall'AI per dati inventati. Calcolatore, offerte, storico, procedura CER e questionario ESG funzionano senza AI.
- **AI vera su richiesta.** Per leggere una propria bolletta o generare documenti serve un codice di accesso, che do su [LinkedIn](https://www.linkedin.com/in/piergiuseppe-fava-647347314). Ogni codice vale 2 chiamate all'AI in tutto, tra bolletta, documenti CER e report ESG, e non si ricarica; il sito in tutto ne ammette 5 al giorno. Il file della bolletta va all'API di Anthropic solo per essere letto: il sito non lo salva e non lo registra nei log, e i dati estratti restano nel browser ([Privacy](#privacy-della-bolletta)).
- **Perché.** Ogni chiamata all'AI ha un costo. Il tetto rigido è il limite di spesa mensile impostato sulla Console Anthropic; codice di accesso, 2 chiamate per codice e 5 al giorno per il sito tengono la spesa al minimo ([Costi](#costi-dellai)).

**Stack:** React 19 + Vite, funzione serverless Vercel con la Claude API, Vitest + Testing Library, Playwright, GitHub Actions; tipi JSDoc del dominio e del server controllati da `tsc` (il codice resta JavaScript).

**Punti tecnici**
- **Risposta dell'AI in formato garantito.** La bolletta si legge con uno strumento (tool use) con schema, e il server valida ogni campo prima che arrivi al browser: [`api/_lib/prompts.js`](api/_lib/prompts.js), [`api/_lib/validate.js`](api/_lib/validate.js), [test](tests/api/ai.test.js).
- **Endpoint AI chiuso.** Il browser non può inviare prompt né scegliere il modello: tre task con dati validati, codice di accesso verificato solo sul server, quota a vita per codice e quote giornaliere del sito, CSP restrittiva, log senza dati dell'utente ([Sicurezza](#sicurezza)).
- **Test sui flussi veri.** L'app viene guidata con clic e digitazione, con l'AI simulata dietro il vero handler del server ([`src/flussi/`](src/flussi)). In più l'impaginazione è misurata nel browser a quattro larghezze e in due lingue ([`e2e/`](e2e)).
- **Accessibilità e prestazioni misurate:** axe controlla in CI ogni schermata e i messaggi d'errore (WCAG 2.1 AA, 0 violazioni); Lighthouse misurato il 15/12/2026, con il metodo per ripeterlo ([Qualità](#qualità)).
- **Dati aperti con fonte e data.** Offerte dal Portale Offerte (ARERA / Acquirente Unico) e PUN dal GME, citati in pagina, aggiornati con un comando ([Fonte dati](#fonte-dati)).

**Limiti noti**
- Versione dimostrativa: Lumia non è un consulente energetico.
- La lettura della bolletta è sperimentale: i dati estratti vanno verificati sulla bolletta.
- La demo usa dati inventati: la bolletta, la CER e l'azienda degli esempi non esistono, e gli esempi generati dall'AI non sono stati verificati da un legale.
- Le offerte si aggiornano a mano, perché il Portale Offerte non consente il download dai server di GitHub.
- I documenti della CER e il report ESG generati dall'AI sono solo in italiano.
- Non ci sono account: i dati restano nel browser.
- Gli indicatori ESG sono ispirati al documento del MEF, ma la corrispondenza uno a uno non è verificata.

### Come è stato sviluppato

Il codice l'ha scritto Claude Code, l'assistente di programmazione di Anthropic, sotto la mia direzione. Una revisione tecnica, anch'essa fatta con un assistente AI, ha indicato i problemi da correggere e il metodo di lavoro (test che fallisce prima della correzione, poi controprova). Io ho deciso cosa costruire e per chi, ho scelto tra le alternative proposte (101 decisioni in [docs/DECISIONI.md](docs/DECISIONI.md)) e ho verificato il risultato di persona: su una bolletta reale, su bollette di prova e dal telefono, trovando errori che i test non vedevano.

## In English

Author: Piergiuseppe Fava · [LinkedIn](https://www.linkedin.com/in/piergiuseppe-fava-647347314)

### At a glance

Upload your company's electricity bill (PDF or photo). The AI reads consumption and price, and Lumia compares them with the PUN wholesale price and with the business offers on the Italian Portale Offerte (catalogue of 14/12/2026), showing how much you could save. It also helps set up a Renewable Energy Community and measure the company's ESG profile for the bank.

**How to try it**
- **Demo for everyone, at no cost.** The public site does not call the AI for visitors. "Try the sample bill" loads an invented bill, read without AI; the sample CER documents and ESG report were generated once by the AI for invented data. The calculator, offers, history, CER procedure and ESG questionnaire work without AI.
- **Real AI on request.** Reading your own bill or generating documents needs an access code, which I give on [LinkedIn](https://www.linkedin.com/in/piergiuseppe-fava-647347314). Each code allows 2 AI calls in total, across bills, CER documents and ESG reports, and is not refilled; the whole site allows 5 calls a day. The bill file is sent to the Anthropic API only to be read: this site does not store it or write it to its logs, and the extracted data stays in the browser ([Privacy](#privacy-della-bolletta)).
- **Why.** Every AI call costs money. The hard cap is the monthly spending limit set in the Anthropic Console; the access code, 2 calls per code and 5 a day for the site keep spending to a minimum ([Costi](#costi-dellai)).

**Stack:** React 19 + Vite, a Vercel serverless function calling the Claude API, Vitest + Testing Library, Playwright, GitHub Actions; JSDoc types in the domain and server code checked by `tsc` (the code stays JavaScript). Initial JavaScript bundle of about 102 kB compressed; the rest (charts, Markdown, PDF) loads only when needed.

**Technical highlights**
- **AI output in a guaranteed format.** The bill is read through a tool with a schema (tool use), and the server validates every field before it reaches the browser: [`api/_lib/prompts.js`](api/_lib/prompts.js), [`api/_lib/validate.js`](api/_lib/validate.js), [tests](tests/api/ai.test.js).
- **Closed AI endpoint.** The browser cannot send prompts or pick the model: three tasks with validated data, an access code checked only on the server, a lifetime quota per code and daily site-wide quotas, a strict CSP, logs with no user data ([Sicurezza](#sicurezza)).
- **Tests on real user flows.** The app is driven by clicks and typing, with the AI simulated behind the real server handler ([`src/flussi/`](src/flussi)). On top of that, the layout is measured in the browser at four widths and in two languages ([`e2e/`](e2e)).
- **Accessibility and performance measured:** axe checks every screen and the error messages in CI (WCAG 2.1 AA, 0 violations); Lighthouse measured on 15/12/2026, with the method to repeat it ([Qualità](#qualità)).
- **Open data with source and date.** Offers from Portale Offerte (ARERA / Acquirente Unico) and the PUN from GME, cited on the page and updated with one command ([Fonte dati](#fonte-dati)).

**Known limits**
- Demo version: Lumia is not an energy advisor.
- Bill reading is experimental: check the extracted data against the bill.
- The demo uses invented data: the sample bill, CER and company do not exist, and the AI-generated examples have not been checked by a lawyer.
- Offers are updated by hand, because Portale Offerte does not allow downloads from GitHub's servers.
- The AI-generated CER documents and ESG report are in Italian only.
- There are no accounts: data stays in the browser.
- The ESG indicators are inspired by the MEF document, but the one-to-one match has not been verified.

### How it was built

The code was written by Claude Code, Anthropic's coding assistant, under my direction. A technical review, also done with an AI assistant, identified the problems to fix and the working method (a test that fails before the fix, then a counter-check). I decided what to build and for whom, chose between the proposed alternatives (101 decisions in [docs/DECISIONI.md](docs/DECISIONI.md)) and checked the result myself: on a real bill, on test bills and on my phone, finding bugs that the tests did not catch.

## Funzionalità

| Modulo | Cosa fa |
|---|---|
| **Consumi & Offerte** | Estrae dalla bolletta (PDF o foto), con l'AI, i consumi F1/F2/F3 del periodo e il consumo annuo, se riportato. Confronta il contratto attuale con il PUN di riferimento e con le offerte business del Portale Offerte (catalogo del 14/12/2026), importate dai dati aperti, escludendo quelle scadute o fuori dai limiti di consumo e di potenza. Calcola il sovrapprezzo dell'energia verde e le emissioni Scope 2 e tiene uno storico dei periodi salvati. |
| **CER Navigator** | Procedura guidata per costituire una Comunità Energetica Rinnovabile. Genera con l'AI statuto, regolamento, lettera al distributore e checklist GSE, esportabili in PDF, e segue l'avanzamento dello stato della CER. |
| **ESG Scoring** | Questionario di 40 indicatori ispirato al Documento per il dialogo di sostenibilità tra PMI e banche del MEF (corrispondenza uno a uno non verificata), con precompilazione dai dati già inseriti. Calcola lo scoring E/S/G con classe A–E e genera un report per la banca, esportabile in PDF. |

## Architettura

```mermaid
flowchart LR
  PO["Open data<br/>Portale Offerte"] -- "npm run aggiorna-offerte<br/>(dal computer, a mano)" --> IMP["scripts/importa-offerte.js"]
  subgraph Browser
    UI[React 19 SPA] --> LS[(localStorage)]
  end
  subgraph Vercel
    CAT["public/data/offerte.json<br/>catalogo statico"]
    ES["public/esempi/*.md<br/>esempi della demo"]
    API["/api/ai<br/>funzione serverless"] --> V[Validazione input]
    V --> AC["Codice di accesso<br/>e tentativi"]
    AC --> Q["Quote per codice<br/>e del sito"]
    Q --> P[Prompt server-side]
    AC -- "contatori" --> R[("Upstash Redis<br/>(in locale: memoria)")]
    Q -- "contatori" --> R
  end
  IMP --> CAT
  UI -- "fetch, quando serve" --> CAT
  UI -- "fetch, modalità demo" --> ES
  UI -- "solo con codice:<br/>task + dati + X-Codice-Accesso" --> API
  P -- "@anthropic-ai/sdk" --> C[Claude API]
```

- **Nessun database:** i dati dell'azienda restano nel browser (localStorage), con export e import di un backup JSON. Un solo meccanismo di salvataggio (`src/store/persistito.js`), letto da React con `useSyncExternalStore`: con l'app aperta in più schede, una modifica in una scheda arriva subito alle altre (evento `storage`) e nessuna sovrascrive i dati dell'altra.
- **Versione dei dati salvati:** un solo numero (`VERSIONE_DATI` in `src/store/archivio.js`) per localStorage e per il backup. Ogni cambio di formato è un passaggio della tabella `AGGIORNAMENTI` (funzione pura, con test): all'avvio i dati salvati e, all'import, i backup vecchi passano dagli stessi passaggi. Dati di una versione più nuova (un'altra scheda con l'app aggiornata): non vengono sovrascritti, la pagina mostra un avviso e lavora in sola lettura.
- **Indirizzi delle pagine:** navigazione con la History API, senza librerie (`src/router/`). Ogni pagina ha il suo indirizzo, quindi refresh, link diretti e tasti indietro/avanti funzionano:

  | Indirizzo | Pagina |
  |---|---|
  | `/` | presentazione |
  | `/inizia` | creazione del profilo aziendale |
  | `/benvenuto`, `/servizi` | benvenuto e scelta del servizio |
  | `/consumi/calcolo`, `/consumi/offerte`, `/consumi/storico` | modulo consumi |
  | `/cer`, `/esg` | CER Navigator e report ESG |

  Un indirizzo sconosciuto mostra "Pagina non trovata". Senza profilo aziendale, un link a una pagina dell'app porta alla creazione del profilo e poi alla pagina richiesta. A ogni cambio di pagina si aggiornano il titolo della scheda e il focus, che va sul titolo principale (per chi usa un lettore di schermo). Gli indirizzi sono in italiano, una sola serie anche con l'interfaccia in inglese. Il server riscrive verso `index.html` solo questi indirizzi (`vercel.json`); i file statici e `/api/` passano; tutto il resto riceve `404.html` con stato 404 e `noindex` (anche la pagina "non trovata" interna all'app ha `noindex`). `npm run preview` applica la stessa regola (`rispostaServer` in `src/router/rotte.js`) e monta anche `/api/ai`. Un test controlla che `vercel.json` elenchi esattamente gli indirizzi del router.
- **Un solo endpoint AI (`/api/ai`):** il client invia il nome del task (`bill-extract`, `cer-document`, `esg-report`) e dati strutturati. Prompt, modello e limiti di token sono decisi solo dal server: 2.048 token per la bolletta e per la lettera al distributore, al massimo 4.000 per report ESG e altri documenti CER. Il modello si sceglie per task: la bolletta resta su `claude-sonnet-4-6` finché Haiku non è verificato sulle bollette di prova; documenti CER e report ESG usano `claude-haiku-5-5`, l'Haiku più recente dell'SDK, con effort basso perché il suo ragionamento conta nel limite di token. I prompt chiedono una lunghezza massima (per esempio "tra 1000 e 1300 parole") che sta nel limite.
  **Tempi.** La funzione ha al massimo 60 secondi (`maxDuration` in `vercel.json`); il client di Anthropic si arrende a 50 e non riprova, perché un secondo tentativo non finirebbe in tempo e il primo può essere già pagato. Il browser annulla la richiesta dopo 60 secondi (`AbortSignal.timeout`) o quando l'utente lascia la pagina; il server, vista chiusa la connessione prima della risposta, interrompe la chiamata al modello, che smette di generare token (nei log: `client_closed`, 499).
  Per la bolletta il modello risponde chiamando lo strumento `registra_bolletta`, con uno schema dei 28 campi (`api/_lib/prompts.js`): i dati arrivano come oggetto JSON e non vanno cercati nel testo. Una risposta interrotta dal limite di token dà un errore esplicito e non viene usata; i valori li controlla comunque `validateBillExtraction`.
- **Code splitting:** i moduli secondari (grafici, Markdown, PDF) vengono caricati solo quando servono. Il bundle iniziale (il JavaScript caricato all'avvio) pesa circa 102 kB compressi con gzip; un test lo misura su una build vera (`tests/readme.test.js`).

## Sicurezza

L'AI è il punto più sensibile perché ogni chiamata ha un costo, quindi l'endpoint è protetto su più livelli:

- **Niente proxy aperto.** Il browser non può inviare prompt, system prompt, strumenti o modello. Accetta solo tre task con payload validati campo per campo (tipi, lunghezze, enum, CAP e provincia, base64 del file).
- **Corpo della richiesta letto in modo stretto.** `JSON.parse` sull'intero corpo: se non è un oggetto JSON valido la risposta è 400 `invalid_request`, senza andare a cercare un oggetto dentro un testo più lungo. Su Vercel, dove leggere `req.body` con un JSON non valido lancia un errore, la risposta è comunque 400 e non 500.
- **Score calcolato dal server.** Per il report ESG lo score viene ricalcolato sul server a partire dalle risposte, e il testo delle domande viene dal catalogo del server, mai dal client.
- **Mitigazione del prompt injection.** I dati dell'utente sono ripuliti e racchiusi in un blocco delimitato che il system prompt indica di trattare solo come dati. Anche l'output del modello sulla bolletta viene validato prima di arrivare al client.
- **Interruttore `AI_ATTIVA`.** L'AI vera è accesa solo se la variabile `AI_ATTIVA` vale esattamente `true`. In ogni altro caso (assente, `TRUE`, `1`, con spazi) `/api/ai` risponde 503 `ai_disabled` prima di qualunque altro controllo: non legge il codice, non tocca i contatori, non chiama il modello. Per spegnere l'AI basta cambiare la variabile su Vercel e rifare il deploy.
- **Codice di accesso.** Il sito pubblico non chiama l'AI per i visitatori: l'AI vera richiede un codice, che chiedo di persona su LinkedIn. Il browser lo invia nell'header `X-Codice-Accesso` e lo tiene solo in `sessionStorage`; il server lo verifica a tempo costante (impronte SHA-256 confrontate con `timingSafeEqual`, sempre con tutti i codici). I codici stanno nella variabile `AI_CODICI_ACCESSO` su Vercel, mai nel repository; senza la variabile l'AI è spenta per tutti (503 `ai_disabled`). Senza codice o con un codice sbagliato la risposta è 401 (`access_required`, `access_invalid`), prima di chiamare il modello e di consumare le quote.
- **Tentativi limitati.** 5 codici sbagliati in 10 minuti dallo stesso IP lo bloccano per un'ora (429 `too_many_attempts`). Una richiesta senza codice non conta come tentativo. In produzione l'IP si legge solo da `x-vercel-forwarded-for`, l'header impostato da Vercel: `x-real-ip` e `x-forwarded-for` li può scrivere il client, e cambiandoli a ogni tentativo eviterebbe il blocco.
- **Quota a vita per codice.** Ogni codice vale 2 chiamate all'AI in tutto (bolletta, documenti CER e report ESG insieme), configurabili con `AI_LIMITE_TOTALE_CODICE`. Non si azzera: un codice serve a provare l'AI vera una o due volte. Esaurita la quota la risposta è 429 `quota_code_exhausted`, senza `Retry-After`, e il messaggio invita a continuare con gli esempi o a chiedere un altro codice.
- **Quote giornaliere del sito.** Per codice non ce ne sono: con 2 chiamate a vita non scatterebbero mai. Per il sito: 5 letture di bolletta e 5 chiamate in totale, bollette, documenti CER e report ESG insieme. Il giorno è quello UTC: si azzerano a mezzanotte UTC. Ogni limite ha il suo codice d'errore (`quota_bills_site`, `quota_ai_site`) e un `Retry-After`; i valori si cambiano con variabili d'ambiente. Si conta solo una richiesta che arriva al modello, e una richiesta rifiutata non consuma nulla. La quota si restituisce solo se il modello non ha lavorato: rate limit (429) o sovraccarico (529) dell'API, o connessione fallita prima di arrivare. Non dopo un timeout (la richiesta può essere arrivata ed essere fatturata), un errore interno, una connessione chiusa dal browser o una risposta inutilizzabile (rifiuto, testo troncato, bolletta illeggibile). In produzione i contatori stanno solo su Upstash Redis: senza Upstash, o se non risponde, l'AI si spegne (vedi sotto).
- **Controllo dell'origine.** Sono accettate solo richieste `application/json` provenienti dal dominio dell'app.
- **Errori senza dettagli interni.** Al client arrivano codici generici (`access_invalid`, `upstream_error`…), tradotti nell'interfaccia. Nei log del server finiscono stato, tipo dell'errore e id della richiesta ad Anthropic, mai il messaggio dell'errore, che potrebbe riportare parti della richiesta.
- **Header HTTP di sicurezza.** Content Security Policy restrittiva (`script-src 'self'`, nessuna risorsa di terze parti), HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- **Font self-hosted.** Nessuna richiesta a Google Fonts, quindi nessun dato inviato a terzi (GDPR).
- **Contenuti AI resi in sicurezza.** `react-markdown` non interpreta HTML grezzo e neutralizza gli URL `javascript:`. I link si aprono con `noopener`.
- **Backup validati.** Un file importato viene ricostruito campo per campo prima di essere salvato.
- **Dipendenze controllate.** `npm audit` gira in CI e risulta pulito.

### Privacy della bolletta

Con un codice, il file della bolletta passa dal server all'API di Anthropic solo per essere letto. Accanto alla zona di caricamento l'app lo dice, in italiano e in inglese. È vero per costruzione, e i test in `tests/api/ai.test.js` ("privacy") lo controllano:
- **Nessun salvataggio sul server.** Nessun file in `api/` usa il filesystem e non c'è un database: il file resta in memoria per la durata della richiesta.
- **Nessun contenuto nei log.** La riga di log di ogni chiamata ha solo metadati (vedi [Log delle chiamate AI](#log-delle-chiamate-ai)); gli errori sono descritti senza il loro messaggio; il client di Anthropic ha il livello dei log fissato nel codice, perché a livello debug (`ANTHROPIC_LOG=debug`) scriverebbe il corpo delle richieste.
- **I dati estratti restano nel browser,** in `localStorage`, come tutti i dati dell'app.

Cosa fa Anthropic dei dati ricevuti dall'API lo stabiliscono i suoi [termini commerciali](https://www.anthropic.com/legal/commercial-terms), non questo sito.

### Costi dell'AI

- **Il tetto rigido è il limite di spesa mensile sulla Console Anthropic (passaggio manuale).** Su console.anthropic.com, **Settings → Limits**: un limite di spesa mensile per l'organizzazione della chiave usata dal sito, per esempio 5 $ al mese. Raggiunto il limite, l'API rifiuta le chiamate fino al mese successivo, qualunque cosa succeda nel codice: un errore nei contatori, Upstash che si azzera, una chiave finita nelle mani sbagliate. È un'impostazione dell'account Anthropic, non del repository: va fatta a mano e nessun test la può verificare.
- **Nel codice la spesa è tenuta al minimo.** Interruttore `AI_ATTIVA`, codice di accesso, 2 chiamate a vita per codice, 5 chiamate al giorno per il sito; risposte di al massimo 2.048 token (bolletta) o 4.000 (documenti CER e report ESG, su Haiku); 60 secondi al massimo, senza nuovi tentativi; la quota torna indietro solo se il modello non ha lavorato.
- **Ordine di grandezza.** Ai prezzi di listino (Sonnet 4.6: 3 $ e 15 $ per milione di token in ingresso e in uscita; Haiku 5.5: 0,10 $ e 0,50 $), la lettura di bolletta del [log di esempio](#log-delle-chiamate-ai) costa circa 1 centesimo di dollaro, e un documento CER o un report ESG di 4.000 token circa 0,2 centesimi. Con 5 chiamate al giorno, anche tutte bollette, la spesa resta di pochi centesimi al giorno: il limite della Console copre il caso in cui queste stime sbaglino.
- **In produzione le quote si contano solo su Upstash Redis (fail-closed).** Contatori in memoria varrebbero per singola istanza della funzione e si azzererebbero a ogni riavvio o nuovo deploy: non garantirebbero né la quota a vita dei codici né il tetto del sito. Per questo, con `VERCEL_ENV` uguale a `production`, se Upstash non è configurato o non risponde `/api/ai` risponde 503 `ai_disabled` e non chiama il modello. **Oggi Upstash non è configurato: in produzione l'AI vera resta spenta finché non lo si collega** (la demo funziona comunque).

### Limiti noti della protezione

- **L'header `Origin` non autentica nessuno.** Blocca l'uso dell'endpoint da altri siti tramite il browser dei loro visitatori, perché è il browser a impostarlo. Un client non-browser (curl, uno script) può però inviare l'`Origin` dell'app e superare il controllo. Contro questi client c'è il codice di accesso.
- **Fuori produzione i limiti possono stare in memoria, per istanza.** In sviluppo locale, e nelle anteprime di Vercel (`VERCEL_ENV` uguale a `preview`), senza Upstash ogni istanza della funzione ha i suoi contatori, che si azzerano quando l'istanza viene riavviata; se Upstash è configurato ma non risponde, si ripiega sulla memoria. Con più istanze attive insieme, i tetti possono essere superati di tante volte quante sono le istanze. Il codice resta comunque obbligatorio, e le anteprime sono protette dall'autenticazione di Vercel.
- **Chi ha un codice può esaurire i tetti del sito.** Con i valori predefiniti, tre codici bastano per usare le 5 chiamate del giorno. I tetti proteggono i costi, non la disponibilità. I codici si danno a persone conosciute; per revocarne uno lo si toglie da `AI_CODICI_ACCESSO` e si rifà il deploy.
- **Il codice non è un account.** Chi lo conosce lo può usare, da qualunque dispositivo: per questo ogni codice ha le sue quote. Più persone dietro lo stesso IP (per esempio un ufficio) condividono il conteggio dei codici sbagliati.

### Log delle chiamate AI

Ogni richiesta a `/api/ai` scrive nei log del server una sola riga JSON con i metadati della chiamata. La bolletta, i dati dell'azienda, il testo generato, l'indirizzo IP e il codice di accesso non compaiono mai, nemmeno quando il modello risponde con un errore: i test lo verificano con dati riconoscibili (`tests/api/ai.test.js`).

```json
{"evento":"ai","task":"bill-extract","codice":"3f9a1c2e","esito":"ok","stato":200,"durataMs":8421,"modello":"claude-sonnet-4-6","tokenInput":1834,"tokenOutput":412,"stopReason":"tool_use"}
```

- `task`: `bill-extract`, `cer-document` o `esg-report`; `null` se la richiesta non ne indica uno valido.
- `codice`: i primi 8 caratteri dell'impronta SHA-256 del codice di accesso usato, per distinguere i codici senza poter risalire al codice; `null` se il codice manca o è sbagliato.
- `esito`: `ok` oppure il codice d'errore restituito al client (`access_invalid`, `quota_ai_site`, `unreadable_bill`, `bill_truncated`, `refused`, `upstream_error`…); `eccezione` se la funzione si è interrotta per un errore imprevisto.
- `stato`: lo stato HTTP della risposta. `durataMs`: tempo totale della richiesta, compresa l'attesa del modello.
- `tokenInput`, `tokenOutput`: token fatturati da Anthropic, `null` se la richiesta non è arrivata al modello. `stopReason`: perché il modello si è fermato (`max_tokens` indica una risposta troncata).

**Dove leggerli.** Nella dashboard di Vercel: progetto → **Logs**, filtro sulla funzione `/api/ai`, ricerca `"evento":"ai"`. Da terminale: `vercel logs <indirizzo del deployment>`. Contando le righe per `esito` si vede quanto spesso una bolletta non viene letta. Sommando `tokenInput` e `tokenOutput` si stima il costo per task. Nel browser non c'è nessuna analisi d'uso.

## Qualità

Misure del 15/12/2026, ripetibili con i comandi indicati:

| Controllo | Telefono | Desktop | Come |
|---|---|---|---|
| Lighthouse 13.8, Performance | 99–100 | 99 | home, 3 esecuzioni per modalità (`npx lighthouse <url>`, con `--preset=desktop` per il desktop), sia su `vite preview` sia sul sito pubblico |
| Lighthouse, Accessibilità · Best Practices · SEO | 100 · 100 · 100 | 100 · 100 · 100 | come sopra |
| axe-core 4.14.1, regole WCAG 2.0/2.1 A e AA | 0 violazioni | 0 violazioni | in CI a ogni modifica (`e2e/accessibilita.spec.js`): le 21 schermate dell'impaginazione, comprese bolletta di esempio, finestre degli esempi CER ed ESG e campo del codice, più 7 messaggi d'errore del codice e delle quote (bolletta, documenti CER, report ESG), a 390 e 1280 px, in italiano e in inglese (112 pagine) |

- **Cosa axe non decide da solo.** Segnala come "da verificare" i simboli senza testo (☰, ⚡, ×) e il testo sopra la griglia decorativa dello sfondo o su sfondi semitrasparenti. Calcolato a mano nel caso peggiore, con il testo sopra una linea della griglia, il contrasto più basso è 4,76:1; nelle finestre dei documenti le citazioni hanno 4,93:1 e, nel dettaglio di una CER, il ✗ rosso dei documenti mancanti 4,82:1 (soglia AA 4,5:1).
- **Corretto con questa misura.** I pulsanti della lingua e la zona di caricamento avevano un nome accessibile diverso dal testo visibile (WCAG 2.5.3), e la tabella dello storico, che sul telefono scorre in orizzontale, non si raggiungeva da tastiera. Con le schermate nuove: il testo delle finestre dei documenti, che scorre, non si raggiungeva da tastiera quando il documento non ha link (ora è una regione con il nome del documento, raggiungibile con Tab), e il messaggio d'errore di un documento CER aveva contrasto 4,31:1 (ora 5,44:1).
- **Non misurato.** Lighthouse sulle altre schermate; lettori di schermo reali (VoiceOver, NVDA).
- **Layout responsive** controllato fino a 340 px di larghezza; sovrapposizioni e testi fuori dallo schermo misurati in CI a 340, 360, 390 e 1280 px, in italiano e in inglese (`e2e/impaginazione.spec.js`, storia in [docs/CONTROLLI-VISIVI.md](docs/CONTROLLI-VISIVI.md))

## Stack tecnico

- **React 19 + Vite 8**: UI e build
- **Claude API** tramite `@anthropic-ai/sdk`, in una funzione serverless Vercel
- **Upstash Redis** (obbligatorio in produzione per l'AI vera): contatori dei limiti condivisi tra le istanze
- **Recharts**: grafici dello storico
- **jsPDF**: export PDF di documenti e report
- **react-markdown**: rendering dei contenuti generati
- **Vitest + ESLint**: test e lint bloccanti in CI (GitHub Actions)
- **TypeScript** (solo sviluppo, solo come controllo): `tsc` verifica i tipi scritti in JSDoc in `src/domain/` e `api/_lib/`; il codice resta JavaScript
- **Playwright + axe-core** (solo sviluppo): test nel browser, impaginazione e accessibilità

## Avvio in locale

```bash
npm install
cp .env.example .env.local   # inserisci ANTHROPIC_API_KEY e un codice in AI_CODICI_ACCESSO
npm run dev                  # http://localhost:5173
```

In sviluppo il dev server di Vite esegue anche la funzione `/api/ai`, quindi non serve la Vercel CLI. Per usare l'AI in locale servono `ANTHROPIC_API_KEY` e almeno un codice in `AI_CODICI_ACCESSO`, da inserire poi nel campo "Codice di accesso" dell'app. Senza, l'app funziona in modalità demo e le funzioni AI mostrano un messaggio chiaro.

| Comando | Descrizione |
|---|---|
| `npm run dev` | Dev server con API locale |
| `npm run test` | Test (Vitest) |
| `npm run lint` | ESLint, zero warning ammessi |
| `npm run typecheck` | Controllo dei tipi JSDoc (`// @ts-check`) in `src/domain/` e `api/_lib/` con `tsc` |
| `npm run build` | Build di produzione |
| `npm run preview` | Serve la build con gli stessi header di sicurezza della produzione, gli indirizzi delle pagine e `/api/ai` |
| `npm run check` | Lint + controllo dei tipi + test + build, come in CI |
| `npm run importa-offerte` | Rigenera il catalogo offerte dai dati aperti del giorno (vedi Fonte dati) |
| `npm run aggiorna-offerte` | Importa, esegue tutti i controlli e crea il ramo `dati/offerte-AAAA-MM-GG` per la pull request |

### Variabili d'ambiente

| Variabile | Obbligatoria | Descrizione |
|---|---|---|
| `ANTHROPIC_API_KEY` | sì (per l'AI) | Chiave API Claude |
| `AI_ATTIVA` | sì (per l'AI) | Interruttore: l'AI vera è accesa solo con il valore esatto `true`; altrimenti 503 `ai_disabled` |
| `AI_CODICI_ACCESSO` | sì (per l'AI) | Codici di accesso all'AI vera, separati da virgola. Senza, l'AI è spenta per tutti |
| `AI_LIMITE_TOTALE_CODICE` | no | Chiamate all'AI per codice, in tutto e senza azzeramento (default 2) |
| `AI_LIMITE_BOLLETTE_SITO` / `AI_LIMITE_TOTALE_SITO` | no | Tetti giornalieri del sito (default 5 e 5, bollette comprese nel totale) |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | sì in produzione (per l'AI) | Contatori dei limiti condivisi tra le istanze. Se mancano valgono `KV_REST_API_URL` / `KV_REST_API_TOKEN`, i nomi che può usare l'integrazione di Vercel (sempre una coppia completa, mai mescolate). In produzione, senza, l'AI è spenta (503 `ai_disabled`); in locale i contatori stanno in memoria |
| `ANTHROPIC_MODEL_BOLLETTA` | no | Modello per la lettura della bolletta (default `claude-sonnet-4-6`; vale anche `ANTHROPIC_MODEL`, il nome di prima) |
| `ANTHROPIC_MODEL_DOCUMENTI` | no | Modello per documenti CER e report ESG (default `claude-haiku-5-5`, con effort basso) |
| `ALLOWED_ORIGINS` | no | Origini aggiuntive autorizzate, separate da virgola |

## Test

**640 test** in 52 file (Vitest), più **309 test nel browser** (Playwright), tutti bloccanti in CI. I test coprono la logica di business e la sicurezza dell'API:

- calcolo dei costi delle offerte (fisse, indicizzate, PLACET), offerte applicabili (scadenza, consumo, potenza), varianti, filtri e prime 20, formattazione numerica, scoring ESG (inclusi valori fuori intervallo)
- importazione delle offerte: parser XML e CSV, un caso per ogni filtro di selezione e per i limiti di plausibilità, su un estratto reale dei file del Portale Offerte (`tests/fixtures/`)
- validazione della Partita IVA con cifra di controllo
- tipi: ogni file di `src/domain/` e `api/_lib/` inizia con `// @ts-check` e ha JSDoc completi, controllati da `tsc` con `noImplicitAny` (`npm run typecheck`, anche in CI); un test verifica che il controllo non venga tolto da file, script o CI
- import dei backup (dati malformati, chiavi sconosciute, tentativi di prototype pollution)
- endpoint `/api/ai`: origine, metodo, content type, task non ammessi, errori upstream non esposti, modello e limiti imposti dal server
- codice di accesso: senza codice o con codice sbagliato nessuna chiamata al modello (401), blocco dopo 5 errori, codice valido accettato, nessun codice nei log; controprova: togliendo la verifica i test falliscono
- IP del client: in produzione solo `x-vercel-forwarded-for` (cambiando `x-forwarded-for` a ogni tentativo il blocco scatta comunque); in locale anche gli altri header
- corpo della richiesta: JSON stretto, 400 per JSON non valido, vuoto, non oggetto o con testo intorno, anche quando `req.body` di Vercel lancia un errore
- quota restituita solo se il modello non ha lavorato (429, 529, connessione fallita), una volta sola, al giorno in cui era stata consumata; non dopo timeout, errori interni, connessione chiusa o risposte inutilizzabili; con richieste contemporanee al modello non arrivano mai più chiamate pagate della quota (controprove: restituendo sempre o mai falliscono 4 test)
- tempi: `maxDuration` a 60 secondi, client di Anthropic con timeout più breve e nessun nuovo tentativo; nel browser timeout di 60 secondi con un messaggio suo e richiesta annullata lasciando la pagina (bolletta, documento CER, report ESG); connessione chiusa dal browser: chiamata al modello interrotta, ma non dopo una risposta già inviata
- interruttore `AI_ATTIVA`: con qualunque valore diverso da `true` (anche `TRUE`, `1`, con spazi) 503 `ai_disabled` prima di ogni altro controllo, anche per metodo, origine o codice sbagliati; nessun limite letto o contato
- fail-closed: in produzione senza Upstash, o con Upstash che non risponde, 503 `ai_disabled` e nessuna chiamata al modello (nemmeno dopo molte richieste); in sviluppo locale contatori in memoria e ripiego in memoria se Upstash non risponde; URL e token di Upstash mai nei log
- quota a vita per codice (2 chiamate in tutto, nessun azzeramento nemmeno dopo un mese, non consumata se la chiamata è fermata da un limite del sito); quote del sito, ciascuna con il suo codice d'errore, azzerate a mezzanotte UTC, nessun consumo per le richieste rifiutate; stessa logica in memoria e su Upstash
- esempi della demo: la bolletta di esempio coincide con ciò che restituirebbe il server (`validateBillExtraction`); i file degli esempi CER ed ESG ci sono tutti, sono scritti per i dati inventati e non contengono email, link, IBAN, partite IVA o telefoni
- README: data del catalogo, numero di decisioni, peso del bundle (su una build vera), quote dell'AI e link LinkedIn restano allineati al codice
- **flussi dell'utente** (`src/flussi/`): l'app vera in jsdom, guidata con clic e digitazione (Testing Library e user-event), con controlli su ciò che l'utente vede. L'AI è simulata solo al posto di Claude: le richieste passano dal vero handler di `/api/ai`, quindi anche dalla validazione del server. Flussi:
  1. caricamento di una bolletta; senza codice di accesso (nessuna richiesta, invito a inserirlo), con un codice inserito nel campo o sbagliato; bolletta di esempio (nessuna richiesta all'AI, valori di esempio, nessun verdetto, niente storico);
  2. primo avvio (profilo, pagina richiesta, valori di esempio, dati dell'utente);
  3. storico (salvataggio, stesso mese aggiornato, variazione, cancellazione con conferma; il timer del messaggio "Salvato" annullato alla chiusura e a un nuovo salvataggio);
  4. backup (esportazione, cancella tutto, reimportazione dopo il ricaricamento; file non valido; import annullato);
  5. ESG (questionario, score, report generato, report superato dopo una risposta cambiata; errore del servizio AI; report di esempio senza codice);
  6. CER (modulo in quattro passi, dettaglio, documenti generati, documento interrotto per lunghezza che blocca l'avanzamento, stato dopo il ricaricamento; i 4 documenti di esempio senza codice).

```bash
npm run test
```

**Test nel browser** (`e2e/`, Playwright con Chromium), per ciò che jsdom non vede:
- impaginazione misurata (173 casi: 21 schermate × 4 larghezze × 2 lingue, più 5 sulla scheda offerta: una colonna sotto i 480 px), a 340, 360, 390 e 1280 px, in italiano e in inglese: nessun testo o campo sovrapposto, nessun testo fuori dal riquadro o dallo schermo; con una finestra aperta (documento di esempio) si misura la finestra;
- accessibilità (112) con axe-core, regole WCAG 2.0/2.1 A e AA: le stesse 21 schermate e 7 messaggi d'errore del codice e delle quote, a 390 e 1280 px, in italiano e in inglese (vedi [Qualità](#qualità));
- modalità demo (3): bolletta di esempio, documenti CER e report ESG di esempio, senza chiamate a `/api/ai`;
- avanti/indietro del browser (3), con indirizzo, titolo della scheda e focus sul titolo della pagina;
- stati HTTP (17) della build servita da `vite preview`, con le regole di `vercel.json`: pagine, 404 vera, barra finale, header di sicurezza, `/api/ai` (senza codici configurati l'AI è spenta).

Girano in un job separato della CI, senza retry. Il server di prova parte in modalità e2e, senza chiavi né codici di accesso e con l'interruttore `AI_ATTIVA` acceso, per misurare i controlli dell'endpoint: nessun test può chiamare Claude, e ogni chiamata a `/api/ai` che una pagina facesse senza motivo fa fallire il test.

```bash
npm run e2e
```

**Stati HTTP del sito pubblicato:** `bash scripts/verifica-anteprima.sh [indirizzo]` confronta ogni stato con quello atteso. Senza indirizzo controlla il sito pubblico, e alla richiesta del codice basta premere Invio. Per un'anteprima protetta serve il codice "Protection Bypass for Automation", che lo script chiede senza mostrarlo e senza salvarlo. Per `/api/ai` confronta anche il codice d'errore, e con una richiesta senza codice di accesso controlla che l'AI sia pronta: la risposta attesa è 401 `access_required`, che arriva solo se `AI_ATTIVA`, i codici e Upstash sono a posto, senza chiamare il modello né consumare quote. Se l'AI risulta spenta lo script dice quale variabile controllare ed esce con 1. Un test (`tests/scripts/verifica-anteprima.test.js`) lo esegue contro un server finto.

## Struttura

```
api/
  ai.js              endpoint AI: routing dei task, chiamata a Claude, gestione errori
  _lib/validate.js   validazione dei payload e dell'output del modello
  _lib/prompts.js    costruzione dei prompt (solo server-side)
  _lib/accesso.js    codici di accesso: lettura, confronto a tempo costante, impronta per i log
  _lib/limiti.js     tentativi, quota a vita per codice e quote giornaliere del sito: in produzione solo su Upstash, in locale anche in memoria
src/
  components/        UI dei tre moduli
  services/ai.js     client dell'endpoint AI con errori localizzati
  store/             persistenza in localStorage (persistito.js, sincronizzata tra schede), versione dei dati
                     e aggiornamenti (archivio.js), stato dell'organizzazione
  router/            indirizzi delle pagine (rotte.js, funzioni pure) e History API (navigazione.js)
  domain/            regole di business pure: consumo annuo, confronto col PUN, prezzo e quota fissa
                     dalla bolletta (energia.js), scoring ESG (usate anche dal server); stato del
                     calcolatore: valori di esempio e da inserire (stato-calcolatore.js)
  data/              PUN e fattore di emissione, indicatori ESG con le soglie; bolletta di esempio
                     e dati inventati degli esempi della demo; autore e link LinkedIn
  utils/             calcoli, validazione, backup, PDF
public/data/         offerte.json, generato dallo script e scaricato dall'app con fetch
public/esempi/       documenti CER e report ESG di esempio, generati una volta dall'AI
tests/api/           test dell'endpoint e dei moduli server
                     (fuori da api/: su Vercel ogni file in api/ diventa un endpoint)
scripts/             importazione delle offerte dai dati aperti, generazione degli esempi della demo,
                     immagini e GIF del README (solo Node, fuori dal bundle)
tests/data/          test dei dati statici della demo
tests/scripts/       test dello script, con estratti dei file reali in tests/fixtures/
```

## Cosa calcola l'app: ipotesi e limiti

### Consumo annuo da bolletta

Una bolletta copre di solito uno o due mesi, mentre tutti i confronti dell'app sono annui. Il consumo annuo si ricava con una sola funzione (`annualizzaConsumo` in `src/domain/energia.js`), che usa la prima fonte disponibile in quest'ordine:

| Fonte | Quando | Calcolo | Stima? |
|---|---|---|---|
| `bolletta_annuo` | La bolletta riporta il consumo degli ultimi 12 mesi (Bolletta 2.0 ARERA) | Valore usato così com'è, con le fasce F1/F2/F3 se stampate | No |
| `periodo` | Manca il dato annuo, ma ci sono le date di inizio e fine del periodo fatturato | consumo del periodo × 365 / giorni del periodo | Sì |
| `utente` | Mancano sia il dato annuo sia le date | consumo del periodo × 12 / mesi indicati dall'utente (1, 2, 3, 6 o 12) | Sì |

Il "consumo da inizio fornitura" (fornitura attiva da meno di 12 mesi) non è un dato annuo e viene ignorato. Viene ignorato anche un consumo annuo inferiore ai consumi del solo periodo fatturato, che è quasi certamente un errore di lettura. Senza nessuna delle tre fonti l'app non fa ipotesi e chiede all'utente quanti mesi copre la bolletta. L'interfaccia mostra sempre la fonte del valore.

**Dati salvati con versioni precedenti.** Prima di questa regola il consumo di una bolletta mensile veniva salvato come annuo. Per questo un consumo annuo salvato senza fonte è marcato "da verificare": il calcolatore mostra un avviso e la sezione ESG non lo usa per precompilare le risposte, finché l'utente non ricarica la bolletta o conferma il valore.

**Limite.** La stima dal periodo ignora la stagionalità: una bolletta di agosto di un'azienda che chiude per ferie sottostima il consumo annuo. Per questo il dato stampato in bolletta ha la precedenza.

### Valori di esempio

Al primo avvio il calcolatore mostra consumo 15.000 kWh, prezzo 0,18 €/kWh e quota fissa 180 €/anno. Sono valori di esempio e sono marcati come tali. Finché uno di questi entra in un risultato, l'app mostra i numeri ma non dà verdetti: niente "paghi più/meno del PUN", avviso sul contratto o risparmio potenziale, e niente salvataggio nello storico. Al loro posto invita a caricare una bolletta o a inserire i propri dati. Un valore smette di essere un esempio quando l'utente lo scrive o quando arriva da una bolletta.

### Confronto con il PUN

Il calcolatore confronta il prezzo dell'energia del contratto attuale con il PUN di riferimento, solo sulla componente energia (consumo × prezzo) di entrambi i lati: il PUN non ha quota fissa, che viene mostrata a parte ed esclusa dal confronto. Sotto i 70 € all'anno di differenza (`SOGLIA_VERDETTO_PUN_EURO` in `src/domain/energia.js`) il costo è in linea con il PUN e non si dà un verdetto; da 70 € in su si dice se il contratto costa più o meno del PUN (`verdettoPun`, con test).

Il confronto avviene su una base comune, la stessa dei prezzi del Portale Offerte: **energia al lordo delle perdite di rete, senza dispacciamento, rete e oneri**. Dalla bolletta si leggono le righe del Box dell'offerta (prezzo del contratto, perdite di rete, dispacciamento) e la "spesa per la vendita di energia elettrica" dello Scontrino dell'energia:

1. prezzo = prezzo del contratto + perdite di rete (Box dell'offerta);
2. se il Box manca: spesa per la vendita − dispacciamento;
3. se mancano Box e Scontrino (formato vecchio): righe di dettaglio della materia energia, quote energia per fascia con perdite incluse, media pesata sui kWh = Σ € / Σ kWh. Controllo: (totale materia energia − quota fissa − dispacciamento) / kWh deve dare lo stesso prezzo;
4. altrimenti il prezzo non si ricava: il campo resta vuoto, "da inserire".

**Una bolletta nuova sostituisce tutti i dati della precedente.** Prezzo, quota fissa, potenza impegnata, tipo di cliente e fasce annue vengono dalla bolletta appena caricata: quelli che non si leggono restano vuoti e marcati "da inserire", mai con il valore di una bolletta precedente. Finché il prezzo manca non si mostrano costo attuale, differenza col PUN e salvataggio nello storico; finché manca uno dei quattro valori non si mostrano avviso contratto e risparmio potenziale.

Se contratto + perdite + dispacciamento non corrisponde alla spesa per la vendita (tolleranza 0,001 €/kWh), l'app lo segnala. Il "prezzo medio energia attiva" e il costo medio della bolletta non si usano mai: includono rete, oneri di sistema e a volte l'IVA. Il PUN viene portato sulla stessa base: PUN × (1 + λ), con λ = 10%, il fattore di perdita per i prelievi in bassa tensione della Tabella 4 del TIS (ARERA), confermato per il 2027 dalla delibera 459/2026/R/eel.

La quota fissa letta dalla bolletta è quella di **vendita** (ad esempio 12,10 €/mese, cioè 145,20 €/anno), non il totale con la quota di rete: è la voce confrontabile con la "commercializzazione quota fissa" delle offerte. Il PUN è un prezzo all'ingrosso, non un'offerta sottoscrivibile: il risparmio raggiungibile cambiando fornitore (energia + quota fissa delle offerte reali) è nella scheda Offerte.

### Fasce orarie

Le fasce F1/F2/F3 servono solo a inserire il consumo: vengono sommate nel consumo annuo totale. Il calcolatore e il confronto offerte usano il totale e un prezzo medio per offerta, anche per le offerte triorarie, perché i dati delle offerte non contengono i prezzi per fascia. Un'azienda che consuma soprattutto in F3 può quindi trovare un'offerta trioraria più conveniente di quanto mostrato.

### Storico

Ogni salvataggio registra la stima annua del periodo (mese), sulla sola componente energia; salvare di nuovo nello stesso mese aggiorna la voce. Lo storico mostra l'ultima stima, la variazione rispetto al periodo precedente e l'andamento: le stime annue non vengono mai sommate. Le voci salvate con un calcolo precedente (quota fissa inclusa nel confronto, oppure PUN senza perdite di rete) restano in tabella ma sono escluse dal riepilogo.

### Scoring ESG

Lo score (`src/domain/esg.js`, versione del metodo `SCORING_VERSION`) è calcolato con la stessa funzione nel browser e sul server. Ogni indicatore vale peso × 10 punti; il punteggio di ciascuna dimensione E, S e G è la percentuale dei punti ottenuti sul massimo applicabile.

- **Direzione.** Ogni indicatore numerico dichiara se è meglio più alto (rinnovabili, formazione), più basso (infortuni, turnover, pay gap) o vicino a un valore ideale (50% di donne nel management e nel CdA). Tra le soglie il punteggio varia in modo lineare.
- **Non applicabile e non risposto.** Una domanda che non si applica esce dal calcolo; una domanda applicabile senza risposta vale 0. Con amministratore unico (domanda di contesto G00) le domande sul CdA (G04, G08) non si applicano. Infortuni, spesa in formazione e investimenti green sono rapportati al numero di dipendenti: senza S01 sono esclusi.
- **Trasparenza.** Emissioni, consumi energetici e consumi idrici non hanno un benchmark valido per tutti i settori: dichiararli vale metà dei punti, qualunque sia il valore, con peso ridotto.

**Report salvato.** Il report generato dall'AI salva lo score e le risposte da cui è nato. Se le risposte o il metodo di calcolo cambiano, il report è segnalato come superato e il PDF riporta solo lo score del report, mai quello attuale sopra il testo vecchio. Un documento interrotto per lunghezza (report ESG o documento CER) è marcato incompleto; una CER non può passare in attivazione con documenti incompleti.

**Limite.** Le soglie sono scelte di progetto, non benchmark ufficiali né il metodo di una banca: sono elencate con le motivazioni in [`docs/DECISIONI.md`](docs/DECISIONI.md). Gli score salvati con un metodo precedente vengono segnalati come non confrontabili.

## Fonte dati

### Offerte

Le offerte vengono dai **dati aperti del [Portale Offerte](https://www.ilportaleofferte.it)** (ARERA / Acquirente Unico): l'XML delle offerte del mercato libero e il CSV delle offerte PLACET del giorno. **Fonte: "Portale Offerte".** Secondo le Informazioni legali del Portale, i dati della sezione Open data sono di uso libero, con l'obbligo di citare la fonte "Portale Offerte"; i marchi del Portale, di Acquirente Unico e di ARERA non possono essere usati, e Lumia non li usa.

**Nome del venditore.** L'XML del mercato libero contiene solo la Partita IVA: la ragione sociale viene dal CSV PLACET dello stesso giorno e, se il venditore non ha PLACET, dall'[Elenco venditori energia elettrica (EVE)](https://www.mase.gov.it/portale/elenco-venditori-energia-elettrica-eve) del MASE, allegato al decreto del 03/11/2026 (`scripts/dati/venditori-eve.csv`, 808 venditori, rigenerabile con `scripts/aggiorna-venditori-eve.js`). Il dominio del sito resta solo come ultima risorsa; oggi non serve per nessuna offerta.

**Dati attuali: 14/12/2026.** `npm run importa-offerte` scarica i due file, applica i filtri e scrive `public/data/offerte.json` e il report [`docs/import-offerte.md`](docs/import-offerte.md). I file sorgente non sono nel repository: il catalogo e il report registrano URL, data di download e SHA-256 di ciascuno, così si può verificare da quale file viene ogni numero. L'interfaccia mostra la data delle offerte accanto al mese del PUN e, se il catalogo ha più di 14 giorni, un avviso con la data.

**Aggiornamento.** Le offerte si aggiornano dal proprio computer con `npm run aggiorna-offerte`. Il comando importa le offerte del giorno, esegue lint, test, build e test nel browser, crea il ramo `dati/offerte-AAAA-MM-GG` e indica come aprire la pull request; al primo errore si ferma e ne dice la causa. Non è automatico perché il Portale Offerte non consente il download dai server di GitHub (HTTP 403). Ogni lunedì il workflow [`controlla-dati.yml`](.github/workflows/controlla-dati.yml) apre la issue "Offerte da aggiornare" se il catalogo ha più di 14 giorni. Dopo l'importazione va aggiornata a mano la data del catalogo nel riassunto in cima (italiano e inglese): se resta quella vecchia, `tests/readme.test.js` ferma i test.

**Criterio di selezione** (dettagli e conteggi nel report, motivazioni in [`docs/DECISIONI.md`](docs/DECISIONI.md)): offerte di sola energia elettrica per clienti in bassa tensione altri usi, valide alla data, a prezzo fisso o indicizzato al solo PUN, monorarie o F1/F2/F3, valide in tutta Italia, con componenti in €/anno o €/kWh senza scaglioni; per le PLACET, non domestiche, nazionali e con prezzi completi. Sono escluse anche le offerte fuori da limiti di plausibilità dichiarati (prezzo fisso 0,05–0,50 €/kWh, spread 0,02 €/kWh in meno fino a 0,15 in più, quota fissa fino a 1.500 €/anno): sono soprattutto PLACET a prezzi dissuasivi fino a 1,15 €/kWh, verificati sui documenti dei venditori.

**Come si calcola il costo.** Consumo annuo × prezzo dell'energia + quota fissa di vendita, sulla stessa base del prezzo dell'utente (energia al lordo delle perdite, senza dispacciamento):

- fissa: il prezzo del Portale, già comprensivo delle perdite;
- indicizzata del mercato libero: (1 + λ) · PUN + spread, perché lo spread include già le perdite;
- indicizzata PLACET: (1 + λ) · (PUN + α), perché α è al netto delle perdite.

Con prezzi diversi per fascia F1/F2/F3 si usa la **media semplice**: è un'approssimazione, dichiarata accanto all'offerta. Sono escluse le offerte scadute, quelle fuori dai limiti di consumo e, se la potenza impegnata è nota (dalla bolletta o inserita a mano), quelle riservate ad altre potenze; se non è nota, l'offerta resta con la nota "riservata a potenze…". La lista mostra le 20 righe più convenienti dopo i filtri (verde, fissa/indicizzata); le varianti della stessa offerta (stesso fornitore e nome) sono raccolte in una riga con la più economica. L'avviso contratto, il confronto fissa/indicizzata e il sovrapprezzo verde usano invece tutte le offerte valide.

**PUN di pareggio.** Un solo mese di PUN non basta per scegliere tra fissa e indicizzata. Il riquadro fissa/indicizzata mostra, accanto al PUN di riferimento, il PUN medio sotto il quale la migliore indicizzata costa meno della migliore fissa per il consumo dell'utente: (costo della fissa − costo dell'indicizzata con PUN 0) / (consumo × (1 + λ)). La migliore indicizzata non cambia con il PUN perché tutte, anche le PLACET, ne dipendono con la stessa pendenza. Il "Risparmio potenziale" confronta la migliore offerta valida con il contratto attuale, con la stessa funzione dell'avviso contratto.

**Limiti noti.**

- Offerte con limitazioni geografiche escluse: in futuro filtrabili con il CAP di fornitura.
- Offerte con componenti in €/kW escluse: ora calcolabili con la potenza impegnata estratta dalla bolletta.
- Dispacciamento proprio del venditore (es. Iren 0,01695 €/kWh) non sommato: l'offerta lo segnala.
- Sconti non considerati: le offerte con sconti sono incluse al prezzo pieno e segnalate.
- 30 offerte indicizzate dichiarano uno spread pari a 0 (prodotti "PUN + quota fissa"): sono incluse così come trasmesse. Un'offerta senza alcuna componente in €/kWh (Edison World Business Luce) resta con la nota "spread non indicato nella fonte", che l'app mostra ovunque compaia. Elenco ed esito nel report.

**Dati precedenti.** Fino a dicembre 2026 il catalogo era un elenco di 16 offerte copiate a mano (`src/data/offerte.js`, "aggiornate a giugno 2026"), con errori di prezzo emersi dal confronto con l'XML del 14/12/2026. È stato sostituito dal catalogo generato dallo script.

### PUN

Il PUN di riferimento è la media mensile del PUN Index GME dell'ultimo mese pubblicato: **ottobre 2026, 230,82 €/MWh** (0,23082 €/kWh), letto il 14/12/2026 nella [Newsletter GME n. 208](https://www.mercatoelettrico.org/Portals/0/Documents/Newsletter/20261116Newsletter.pdf). Valore, mese e fonte sono costanti in `src/data/riferimenti.js` e l'interfaccia mostra il mese accanto al valore. È inserito a mano e non in tempo reale: il GME lo pubblica in una newsletter in PDF, e i dati grezzi richiedono una registrazione, quindi leggerlo in automatico non sarebbe affidabile. Lo stesso workflow del lunedì controlla la sua età con `scripts/controlla-dati.js`. Se ha più di 2 mesi rispetto a oggi apre, o aggiorna, la issue "PUN da aggiornare"; quando il PUN è stato aggiornato la chiude. Un test fallisce se il PUN è più vecchio di 3 mesi rispetto ai dati delle offerte, perché il confronto fisse/indicizzate dipende da questo valore: in quel caso il catalogo nuovo non passa i controlli e `npm run aggiorna-offerte` si ferma. **I dati GME sono pubblici, ma il loro uso commerciale richiede un accordo con il GME**: Lumia è un progetto dimostrativo e non li usa a fini commerciali.

**Glossario.** **PUN**: Prezzo Unico Nazionale, il prezzo all'ingrosso dell'energia elettrica. **F1/F2/F3**: fasce orarie ARERA. **CER**: Comunità Energetica Rinnovabile (D.Lgs. 199/2021). **GSE**: Gestore dei Servizi Energetici.

## Roadmap

- [ ] PUN in tempo reale tramite le API GME
- [ ] Calcolo di oneri di sistema e imposte
- [ ] Supporto multi-azienda
- [ ] Test end-to-end dei flussi principali

## Disclaimer

Progetto dimostrativo/portfolio, non destinato all'uso commerciale. I prezzi, i valori PUN e i dati ESG mostrati sono indicativi. Lumia non è un consulente energetico autorizzato: per decisioni contrattuali consulta un professionista. I documenti generati dall'AI vanno sempre rivisti da un esperto prima dell'uso.

---

Progetto portfolio di Piergiuseppe Fava — Ingegneria Gestionale, Politecnico di Milano. Codice rilasciato con [licenza MIT](LICENSE).
