# Importazione offerte del 2026-12-14

File generato da `scripts/importa-offerte.js`: non modificarlo a mano.

Fonte: Portale Offerte (ARERA / Acquirente Unico), open data. Licenza: Uso libero dei dati della sezione Open data, citando la fonte "Portale Offerte" (Informazioni legali del Portale).

## File scaricati

| Tipo | URL | Scaricato il | SHA-256 |
|---|---|---|---|
| mercato_libero | https://www.ilportaleofferte.it/portaleOfferte/resources/opendata/csv/offerteML/2026_12/PO_Offerte_E_MLIBERO_20261214.xml | 2026-12-14T18:38:50.437Z | `2c8336d1da4842b8f09a11da822fc193a7fef1a8ee53eb483493f230f67427c2` |
| placet | https://www.ilportaleofferte.it/portaleOfferte/resources/opendata/csv/offerte/2026_12/PO_Offerte_E_PLACET_20261214.csv | 2026-12-14T18:38:48.390Z | `6c12406f78d1a2668094e22fd6839f82c1d54240f8184064f09f28611ce62df5` |

## Mercato libero: filtri di selezione

| # | Filtro | Restano |
|---|---|---|
| — | Offerte nel file | 3380 |
| 1 | Offerta singola di energia elettrica (escluse quelle vendibili solo con il gas) | 3335 |
| 2 | Cliente BT altri usi (TIPO_CLIENTE 02) | 1572 |
| 3 | Valida alla data di importazione | 1572 |
| 4 | Prezzo fisso (01) o variabile (02): escluse FLAT e MISTA | 1572 |
| 5 | Se variabile: un solo indice, il PUN, senza coefficiente | 1572 |
| 6 | Fasce monoraria (01) o F1/F2/F3 (03) | 1556 |
| 7 | Nessuna limitazione geografica | 1428 |
| 8 | Componenti solo in €/anno o €/kWh (escluse €/kW e una tantum) | 1368 |
| 9 | Nessun prezzo a scaglioni di consumo o a tempo | 1357 |

## PLACET: filtri di selezione

| # | Filtro | Restano |
|---|---|---|
| — | Offerte nel file | 989 |
| P1 | Cliente non domestico | 477 |
| P2 | Valida alla data di importazione | 477 |
| P3 | Nessuna limitazione geografica | 436 |
| P4 | Prezzi completi (α per le variabili, PVOL F1/F2/F3 per le fisse) | 436 |

Ragione sociale dei venditori: dal CSV PLACET per Partita IVA, poi da Elenco venditori energia elettrica (EVE), MASE: allegato al decreto direttoriale n. 290 del 03/11/2026 (aggiornato al 2026-10-31, https://www.mase.gov.it/portale/documents/d/guest/dd_290_03-11-2026-pdf, SHA-256 del PDF `7b6665fbae8577123090e30e34cc4759242bc323d5f8e5b8bca5999c4a541bd1`); il dominio del sito solo se la P.IVA non è in nessuno dei due.

## Componenti marcate "opzionale"

La specifica SII (Trasmissione Offerte v5.0, §12) definisce "opzionale" solo per l'energia verde: le altre componenti opzionali entrano nel prezzo.

| Offerte del mercato libero dopo i filtri | Numero |
|---|---|
| Con almeno una componente opzionale (non verde) contata nel prezzo | 153 |
| Senza prezzo dell'energia se si contassero solo le componenti standard | 66 |

## Indicizzate con spread zero

"Dichiarato pari a 0": il venditore trasmette una componente spread a 0. "Spread non indicato nella fonte": nessuna componente in €/kWh; l'offerta resta e l'app la segnala sempre.

| Id | Fornitore | Offerta | Esito |
|---|---|---|---|
| ml:042641ESVOL05XXAU000009ANE202610 | ABY POWER SRL | ABY NETWORK ENERGIA 202610 | spread dichiarato pari a 0 |
| ml:024492ESVFL01XXMINORIMICROBUSINE | ARCADIA ITALIA SPA | COSTI MINORI IMPRESA LUCE | spread dichiarato pari a 0 |
| ml:000190ESVFL19XXLEWD1X002X19XXXX5 | Edison Energia S.p.A. | Edison World Business Luce | spread non indicato nella fonte |
| ml:024492ESVFL02XXMINORIMICROBUSINE | ARCADIA ITALIA SPA | ENERGIA EQUILIBRATA IMPRESA LUCE | spread dichiarato pari a 0 |
| ml:039612ESVOL05XXBUSINGIULDOM00015 | DOMINO ENERGIA S.R.L. | LUCE BUSINESS | spread dichiarato pari a 0 |
| ml:039612ESFOL04XXDOMBLBROKBUS00002 | DOMINO ENERGIA S.R.L. | LUCE BUSINESS ZERO 0 - 10.000 kWh/ANNO | spread dichiarato pari a 0 |
| ml:039612ESFOL04XXDOMBLBROKBUS00001 | DOMINO ENERGIA S.R.L. | LUCE BUSINESS ZERO 0 - 5.000 kWh/ANNO | spread dichiarato pari a 0 |
| ml:039612ESFOL05XXBUSINGIULDOM00011 | DOMINO ENERGIA S.R.L. | LUCE IMPRESA MIA - ZERO (0 - 10.000 kWh/ANNO) | spread dichiarato pari a 0 |
| ml:039612ESFOL05XXFGMANAGEMENTBUS02 | DOMINO ENERGIA S.R.L. | LUCE IMPRESA MIA - ZERO (0 - 10.000 kWh/ANNO) | spread dichiarato pari a 0 |
| ml:039612ESFOL05XXBUSINGIULDOM00010 | DOMINO ENERGIA S.R.L. | LUCE IMPRESA MIA - ZERO (0 - 5.000 kWh/ANNO) | spread dichiarato pari a 0 |
| ml:039612ESFOL05XXFGMANAGEMENTBUS01 | DOMINO ENERGIA S.R.L. | LUCE IMPRESA MIA - ZERO (0 - 5.000 kWh/ANNO) | spread dichiarato pari a 0 |
| ml:039612ESFOL04XXDOMBLBROKBUS00004 | DOMINO ENERGIA S.R.L. | LUCE IMPRESA ZERO 0 - 10.000 kWh/ANNO | spread dichiarato pari a 0 |
| ml:039612ESFOL04XXDOMBLBROKBUS00003 | DOMINO ENERGIA S.R.L. | LUCE IMPRESA ZERO 0 - 5.000 kWh/ANNO | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXP32202607PLUGBUSN | START SRL - SB UNIPERSONALE | P32202607PLUGBUSN | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXP45202607PLUGBUSN | START SRL - SB UNIPERSONALE | P45202607PLUGBUSN | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE2026010PLUGA13 | START SRL - SB UNIPERSONALE | PEE2026010PLUGA13 | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE2026010PLUGA18 | START SRL - SB UNIPERSONALE | PEE2026010PLUGA18 | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE2026010PLUGA25 | START SRL - SB UNIPERSONALE | PEE2026010PLUGA25 | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE2026010PLUGA30 | START SRL - SB UNIPERSONALE | PEE2026010PLUGA30 | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE202607CAEBUSN1 | START SRL - SB UNIPERSONALE | PEE202607CAEBUSN1 | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE202607CAEBUSN2 | START SRL - SB UNIPERSONALE | PEE202607CAEBUSN2 | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE202607CAUINFIN | START SRL - SB UNIPERSONALE | PEE202607CAUINFIN | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE202607CAUPREMI | START SRL - SB UNIPERSONALE | PEE202607CAUPREMI | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE202607CAUSMART | START SRL - SB UNIPERSONALE | PEE202607CAUSMART | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE202607USEXSMRT | START SRL - SB UNIPERSONALE | PEE202607USEXSMRT | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEE20260PLUGA13WB | START SRL - SB UNIPERSONALE | PEE20260PLUGA13WB | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEEBUSINESSCAF032 | START SRL - SB UNIPERSONALE | PEEBUSINESSCAF032 | spread dichiarato pari a 0 |
| ml:036052ESVFL01XXPEEBUSINESSCAF045 | START SRL - SB UNIPERSONALE | PEEBUSINESSCAF045 | spread dichiarato pari a 0 |
| ml:014629ESVFL01XXFPSTAUVAR2610CBEE | Augusta Ratio S.p.A. | PRESTIGIOSA BUSINESS LUCE | spread dichiarato pari a 0 |
| ml:027220ESVFL01XXP0000000000000145 | EKO 360 S.r.l. | PUN BUSINESS PUB | spread dichiarato pari a 0 |
| ml:024492ESVFL03XXMINORIMICROBUSINE | ARCADIA ITALIA SPA | RISPARMIO ASSOLUTO IMPRESA LUCE | spread dichiarato pari a 0 |

## Offerte identiche tranne il nome

87 gruppi, 217 offerte: stesso venditore e stesse condizioni di prezzo, durata e limiti, nome diverso (spesso marchi o canali di vendita diversi, con siti diversi). Restano tutte nel catalogo; l'app ne mostra una riga sola, con gli altri nomi in "disponibile anche come".

| Fornitore | Nomi | Offerte |
|---|---|---|
| Enel Energia S.p.A. | Enel Fix Business Luce / Enel Business Luce | 2 |
| ALPERIA SMART SERVICES SRL | Alperia Power Index Business / Alperia Power Index Carezza | 2 |
| LORO F.lli SPA | VANTAGGIO CONDOMINIO / VANTAGGIO IMPRESA | 2 |
| Nuovenergie Spa | CON NOI GREEN PUN BUSINESS ATTIVAZIONI / CON NOI GREEN PUN BUSINESS | 2 |
| metamer srl | ENERGIA BUSINESS / PUNT@METAMER PLUS | 2 |
| Energia corrente Srl | Prezzo Chiaro BUS Link LUCE / Prezzo Chiaro BUS LINK Luce 111 / Prezzo Chiaro BUS LINK Luce 121 | 3 |
| Energia corrente Srl | Prezzo Chiaro BUS Luce 111 / Prezzo Chiaro BUS Luce 121 / Prezzo Chiaro BUS LUCE | 3 |
| Energia corrente Srl | Prezzo Relax BUS Luce 111 / Prezzo Relax BUS Luce 121 / Prezzo Relax BUS LUCE | 3 |
| Energia corrente Srl | Prezzo Relax BUS LINK Luce 111 / Prezzo Relax BUS LINK Luce 121 / Prezzo Relax BUS Link LUCE | 3 |
| Energia corrente Srl | Equilibrio Gold Link LUCE / Equilibrio Gold LINK Luce 111 / Equilibrio Gold LINK Luce 121 | 3 |
| Energia corrente Srl | Equilibrio Premium Link LUCE / Equilibrio Premium LINK Luce 111 / Equilibrio Premium LINK Luce 121 | 3 |
| Energia corrente Srl | Equilibrio Special Link LUCE / Equilibrio Special LINK Luce 111 / Equilibrio Special LINK Luce 121 | 3 |
| Energia corrente Srl | Equilibrio Gold Luce / Equilibrio Gold Luce 111 / Equilibrio Gold Luce 121 | 3 |
| Energia corrente Srl | Equilibrio Premium Luce / Equilibrio Premium Luce 111 / Equilibrio Premium Luce 121 | 3 |
| Energia corrente Srl | Equilibrio Special Luce / Equilibrio Special Luce 111 / Equilibrio Special Luce 121 | 3 |
| Energia corrente Srl | Essenza Gold Link LUCE / Essenza Gold LINK Luce 111 / Essenza Gold LINK Luce 121 | 3 |
| Energia corrente Srl | Essenza Premium Link LUCE / Essenza Premium LINK Luce 111 / Essenza Premium LINK Luce 121 | 3 |
| Energia corrente Srl | Essenza Gold Luce / FIDUCIA BUS LUCE / Essenza Gold Luce 111 / Essenza Gold Luce 121 | 4 |
| Energia corrente Srl | Essenza Premium Luce / Essenza Premium Luce 111 / Essenza Premium Luce 121 | 3 |
| Energia corrente Srl | Essenza Special Luce / Essenza Special Luce 111 / Essenza Special Luce 121 | 3 |
| Energia corrente Srl | Essenza Special Link LUCE / Essenza Special LINK Luce 111 / Essenza Special LINK Luce 121 | 3 |
| Energia corrente Srl | Sostanza Gold Luce 111 / Sostanza Gold Luce 121 / Sostanza Gold Luce | 3 |
| Energia corrente Srl | Sostanza Premium Luce 111 / Sostanza Premium Luce 121 / Sostanza Premium Luce | 3 |
| Energia corrente Srl | Sostanza Special Luce 111 / Sostanza Special Luce 121 / Sostanza Special Luce | 3 |
| Energia corrente Srl | Sostanza Gold LINK Luce 111 / Sostanza Gold LINK Luce 121 / Sostanza Gold Link LUCE | 3 |
| Energia corrente Srl | Sostanza Premium LINK Luce 111 / Sostanza Premium LINK Luce 121 / Sostanza Premium Link LUCE | 3 |
| Energia corrente Srl | Sostanza Special LINK Luce 111 / Sostanza Special LINK Luce 121 / Sostanza Special Link LUCE | 3 |
| SOLDOGAS S.R.L. | CARPE DIEM BUSINESS / CARPE DIEM BUILDING | 2 |
| VUS COM SRL | VICHY SERENA AGENZIE / VICHY SERENA | 2 |
| UNION S.P.A. | PRIME Condomini / PRIME Business | 2 |
| UNION S.P.A. | Store Power Condomini / Store Power Business | 2 |
| Vestina Gas & Luce S.p.A. | LUCE SEMPLICE FIX AU / LUCE SEMPLICE FIX PREMIUM AU | 2 |
| ITALIAN GAS S.R.L. | EE VARIABILE ALTRI USI + FIBRA E MOBILE / EE VARIABILE ALTRI USI + FIBRA / EE VARIABILE ALTRI USI FASCE_03 | 3 |
| Luce e Gas Italia S.p.A. | EB1125A / EB1224A | 2 |
| Luce e Gas Italia S.p.A. | EB1125B / EB1224B | 2 |
| Luce e Gas Italia S.p.A. | EB1125C / EB1224C | 2 |
| Augusta Ratio S.p.A. | LUCE SEMPLICE FIX AU / LUCE SEMPLICE FIX PREMIUM AU | 4 |
| PolisEnergia S.r.l. | SEMPLICE BUSINESS EE / NEXT BUSINESS EE | 2 |
| PolisEnergia S.r.l. | ALTO VALORE EE 7.15 / PUN ORARIO EE 7.15 | 2 |
| FIORESE BERNARDINO | ENERGIA BUSINESS VARIABILE S / ENERGIA BUSINESS VARIABILE ROMANO MEDICA | 3 |
| FIORESE BERNARDINO | ENERGIA BUSINESS FINO 55 KW / ENERGIA BUSINESS INDEX A | 2 |
| FIORESE BERNARDINO | ENERGIA BUSINESS FINO 55 KW / ENERGIA BUSINESS INDEX B | 2 |
| FIORESE BERNARDINO | ENERGIA BUSINESS FIORESE / ENERGIA BUSINESS INDEX C | 2 |
| Blu Gas Metano srl | BT - TD - BIORARIA- NON DOMESTICA 3 - PI 3.0 / BT - TD -BIORARIA - NON DOMESTICA 6 PD PI 6.0 / BT - TD - BIORARIA - NON DOMESTICA 6-10 PI 6.0-10-oltre / BT - TD - BIORARIA - NON DOMESTICA>15 PD > 16.5 PI > 15 | 4 |
| Blu Gas Metano srl | BUSINESS TREND POWER NON DOMESTICA >3 PD PI 6.0 / RUBBI POWER | 2 |
| Blu Gas Metano srl | EE_CON_NEW / EE_AU_NEW | 2 |
| THEMA ENERGIA SRL | IMPRESA PURA / Impresa Smart EE L | 2 |
| ATS Power srl | GUEST STAR FLEX LUCE BUSINESS / WEB ATS FLEX BUSINESS LUCE | 2 |
| 4G ENERGIA S.R.L. | COMEBACK EE BIZ / COMEBACK EE BIZ FULL | 2 |
| LIFEGATE Energy Srl – Società Benefit | LGE NEW SOLUTIONS LIGHT MICROBIZ EE 2026 / LGE MICROBIZ EE 2026 | 2 |
| ARCADIA ITALIA SPA | ENJOY1510 / ENJOY BUSINESS 1510 | 2 |
| Olimpia S.r.l. | BUSINESS LUCE 23BN EB B / BUSINESS LUCE D | 2 |
| Olimpia S.r.l. | BUSINESS LUCE F / BIZLUCE APK5-0426 | 2 |
| Olimpia S.r.l. | BUSINESS LUCE ML / BUSINESS LUCE UB | 2 |
| Semplice Gas & Luce S.p.A. | SE_EE_PUN_AU WEB - Pun Altri usi / SE_EE_PUN_COND WEB - Pun Condominio | 2 |
| Semplice Gas & Luce S.p.A. | SE_EE_PUN_AU_CS WEB - Pun Altri usi Logicard / SE_EE_PUN_COND_CS WEB - Pun Condominio | 2 |
| Abaco Energia S.r.l. | Business LUCE / POSEIDONE LUCE | 2 |
| UNION SRL | Corporate 7.0 / Corporate 6.0 Green | 2 |
| PICCHIO GAS SRL | ALTRI USI IMPRESA / PICCHIO INDEX AZIENDA 15 | 2 |
| PICCHIO GAS SRL | SPECIAL PLUS CONDOMINI LUCE / Special plus piu | 2 |
| REVOLUCE SRL | Altri Usi Classic / Altri Usi Classic P.IVA | 2 |
| Eneide Luce e Gas | DCA IDEA LUCE BUSINESS 2 / TOP IDEA LUCE BUSINESS 2 | 2 |
| AMBIENS S.R.L. | POWER FLEXI BUSINESS / PUBLIC POWER / NEW PUBLIC POWER | 3 |
| AMBIENS S.R.L. | ENERGIA SOCIALE / FLEXI MONO ENERGY BUSINESS | 2 |
| AMBIENS S.R.L. | BUSINESS POWER FLEXI GREEN / ENERGIA SOCIALE GREEN | 2 |
| NEXICOM SPA | NEX_EE_CF_AU_DOM WEB - Pun Altri Usi / NEX_EE_CF_COND_WEB - Pun Condomini | 2 |
| NEXICOM SPA | NEX_EE_CF_PUN_AU_CS WEB - Pun Altri Usi Logicard / NEX_EE_CF_PUN_COND_CS WEB - Pun Condomini Logicard | 2 |
| Noi Energetic S.r.l. | BUSINESS LIGHT / BUSINESS LIGHT R | 2 |
| Noi Energetic S.r.l. | BUSINESS VARIABILE TRIO / BUSINESS VARIABILE TRIO R | 2 |
| Noi Energetic S.r.l. | FOTOVOLTAICO LUCE BUSINESS / FOTOVOLTAICO LUCE BUSINESS R | 2 |
| Noi Energetic S.r.l. | BUSINESS VARIABILE MONO / BUSINESS VARIABILE MONO R | 2 |
| Tua Srl | BUSINESS LUCE / BUSINESS LUCE COND | 2 |
| START SRL - SB UNIPERSONALE | P32202607PLUGBUSN / P45202607PLUGBUSN / PEE202607CAEBUSN1 / PEE202607CAEBUSN2 / PEE202607CAUINFIN / PEE202607CAUPREMI / PEE202607CAUSMART / PEE202607USEXSMRT / PEEBUSINESSCAF032 / PEEBUSINESSCAF045 | 10 |
| ONE POWER COMPANY SRL | OPC CONDOMINI LUCE / OPC IMPRESA LUCE | 2 |
| Be One Spa | AGENZIA_NEW_BUSINESS_0-25K / SEU_BUSINESS_0-25K | 2 |
| Be One Spa | AGENZIA_NEW_BUSINESS_25K+ / SEU_BUSINESS_25K+ | 2 |
| Be One Spa | BUSINESS_MEGA_0-10K / BUSINESS_MEGA_10-50K | 2 |
| GAZEL SRL | VS ALTRI USI EE_07.2027 / DICESARE ALTRI USI EE_08.2027 / GAZEL ALTRI USI EE_07.2027 / SGL ALTRI USI EE_07.2027 | 4 |
| GAZEL SRL | CNA ALTRI USI EE_08.2027 / ECCLESIAE EASY | 2 |
| TOUCH SOCIETA' A RESPONSABILITA' LIMITATA | CONTROLUP-POWER / CONTROLUPBP-POWER | 2 |
| Sunrise Energia | PMIVarSmall29med / PMIVarSmall2603 / PMIVarSmall2603med | 3 |
| Sunrise Energia | PMIVarTOP2509med / PMIVarTOP2603 / PMIVarTOP2603med | 3 |
| GREENING ENERGY ITALIA SRL | BUSINESS GREEN DYNAMIC START / BUSINESS GREEN DYNAMIC | 2 |
| SAC Energy srl | SACBUSINESSGREEN25 / SACBUSINESSEE062025 | 2 |
| Orbyta Energy Srl | ASS_EE_COSTELLAZIONE / BUS_EE_SOLAR_26 / COND_EE_INTERSTELLAR | 3 |
| Orbyta Energy Srl | BUS_EE_EARTH_26 / COND_EE_ORION | 2 |
| RESILIA ENERGIA SRL | RESILIA TREND POWER_RIN / RESILIA TREND POWER_ RIN | 2 |

## Escluse per plausibilità

Le PLACET fisse oltre il limite sono "prezzi dissuasivi": prezzi reali, fissati per non essere scelti. Verificate sui documenti del venditore:

- placet:014830ESFFP04XXAUSIFIX261X2301BK: ForGreen, Placet_ForGreen_Fissa.pdf: "PVOL pari a 1,000000 €/kWh … PFIX pari a 999,99 €/POD/anno"
- placet:028269ESFMP01XXPLACLFISNDO260812: 100Energia, scheda sintetica: 0,732642 €/kWh (0,715 nel CSV più dispacciamento) e 420,00 €/anno

Le altre hanno lo stesso schema e non sono state verificate una per una.

Limiti: prezzo fisso 0,05–0,5 €/kWh; spread o α -0,02–0,15 €/kWh; quota fissa 0–1500 €/anno; le fisse devono avere un prezzo energia in €/kWh.

| Fonte | Id | Fornitore | Offerta | Motivo |
|---|---|---|---|---|
| mercato libero | ml:018587ESVFL02XXFREEENERGYMYWORKS | FREE ENERGY SRL | 018587ESVFL02XXFREEENERGYMYWORKS | spread 0,2805 €/kWh fuori dall'intervallo -0,02–0,15 |
| mercato libero | ml:041936ESVFL01XXSACPREZZOFIXRSAEE | SAC Energy srl | SACPREZZOFIXPUAEE | spread 0,22 €/kWh fuori dall'intervallo -0,02–0,15 |
| mercato libero | ml:033379ESVFL00XX24109PREMIUM20265 | VOLT & GAS ITALIA S.R.L: | PREMIUM LUCE BUSINESS | spread 0,150567 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:028269ESFMP01XXPLACLFISNDO260812 | 100ENERGIA SRL | PLACET Fissa Energia Elettrica Business | prezzo dissuasivo 0,715 €/kWh, oltre il limite di 0,5 (verificato sui documenti del venditore) |
| PLACET | placet:020237ESFFP08XXPLACETFISSALUCEBU | 2G energia srl | PLACET FISSA LUCE BUSINESS | prezzo dissuasivo 1,1495 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:044848ESFMP01XX8EPLACETEEFSSAU26 | 8Energy Srl | 8E PLACET EE FISSO ALTRI USI | prezzo dissuasivo 0,55 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:042641ESFMP01XXAU000007FPB202610 | ABY POWER SRL | ABY POWER FISSA PLACET ALTRI USI 202610 | prezzo dissuasivo 0,8 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:042641ESVFP01XXAU000007VPB202610 | ABY POWER SRL | ABY POWER VARIABILE PLACET ALTRI USI 202610 | spread 0,2 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:000029ESFFP01XXELETT0000PLACET02 | AGES TRADE SPA | AGES_TRADE_PLACET-FIX-ELE ATRI-USI | prezzo dissuasivo 0,678633 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000446ESVFP27XXPLACETXIMPRESAVAR | AGESP ENERGIA SRL | AGESP ENERGIA SRL PLACET Variabile Energia Elettrica Al | spread 0,99 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:000446ESFFP27XXPLACETXIMPRESAFIX | AGESP ENERGIA SRL | AGESP ENERGIA SRL PLACET Fissa Energia Elettrica Altri | prezzo dissuasivo 0,99 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:027580ESFMP04XXAGFENERGYPLACETBS | AGF ENERGY S.P.A. | AGF_PLACET_EE_ALTRIUSI_FIX | prezzo dissuasivo 0,605 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:030205ESFFP11XXPLACAZIENDFIX1126 | AJO' ENERGIA S.R.L. | AJO PLACET AZIENDA FIX LUCE | prezzo dissuasivo 0,65 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000432ESFFP01XXAPEPLACETN2026V01 | APE SRL | APE PLACET FISSA LUCE NON DOMESTICI | prezzo dissuasivo 0,681767 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:020034ESVFP01XXART12153202404RCO | ATERNO GAS & POWER S.R.L. | EG PLACET VARIABILE Energia Elettrica Altri Usi | spread 0,3 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:021729ESFMP02XXPLACEFISSAEENON01 | ATS Power srl | PLACET FISSA LUCE NON DOMESTICI | prezzo dissuasivo 0,825 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:001682ESVFP02XXBUTANGMBS26PLACET | ButanGas SpA | BUTANGAS-PLACET VAR ENE-MBS | spread 0,5 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:041316ESFFP01XX2025PLACETA000000 | CLICK TO GREEN SRL | ClickToGreen PLACET Fissa Energia Elettrica Altri usi | prezzo dissuasivo 1,25 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000852ESFFP01XX00PLACETFISSAAUSI | COIMEPA SERVIZI S.R.L. | COIMEPA PLACET FISSA ENERGIA ELETTRICA ALTRI USI | prezzo dissuasivo 0,585667 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000784ESFFP05XXCVAPLACETFISSOIVA | CVA ENERGIE S.R.L. | CVA ENERGIE PLACET FISSA ELE USI DIVERSI | prezzo dissuasivo 0,68 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000938ESFFP05XXPLAFIXAUS202604xx | Colsam Energie srl | COLSAM ENERGIE PLACET FISSA LUCE ALTRI USI | prezzo dissuasivo 0,51 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000938ESVFP05XXPLAVARAUS202604xx | Colsam Energie srl | COLSAM ENERGIE PLACET VARIABILE LUCE ALTRI USI | spread 0,16 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:005784ESFFP01XX000000DPFEBV2026A | DENCO S.R.L. | DENCO PLACET fix energia business | prezzo dissuasivo 0,746667 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:024490ESFMP01XX00000000000013364 | ECOENERGIA S.R.L. | ECO1PLACETFIXEEBTA | prezzo dissuasivo 0,55 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:039464ESVFP01XX0000PLACETAUEEVAR | ELETTRA LUCE E GAS SRL | PLACET AU EE VARIABILE | spread 0,35 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:039464ESFFP02XX00PLACETAUEEFISSA | ELETTRA LUCE E GAS SRL | PLACET AU EE FISSA | prezzo dissuasivo 0,715 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:030231ESVFP01XXENEXPLACETVARAU26 | ENERGIA PIU S.R.L. | ENEXPLACETVARAU26 | spread 0,88 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:026700ESFFP01XXPLACET2024BTAXXXX | ENERGIA SOCIALE S.p.A. | Energia Sociale Placet Fissa Ele BT Altri Usi | prezzo dissuasivo 0,55 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000552ESFFP02XX23_PLACETFISSA_AU | ENERGICA S.r.l. | ENERGICA PLACET FISSA EE | prezzo dissuasivo 0,63 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:035565ESFFP01XXPL194641322306400 | ENERGY TECNO SPA | PLACET PER LA TUA AZIENDA | prezzo dissuasivo 0,7 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:035565ESVFP01XXPL194645610977200 | ENERGY TECNO SPA | PLACET PER LA TUA AZIENDA | spread 0,5 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:003855ESVFP01XX000000ENBPUNAPB26 | ENTRACO S.R.L. | ENTRACO PLACET VARIABILE LUCE ALTRI USI | spread 0,95 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:003855ESFFP01XXXX000000ENBFIXPLA | ENTRACO S.R.L. | ENTRACO PLACET FISSO LUCE ALTRI USI | prezzo dissuasivo 0,84 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:025398ESFFP01XXPL358346347292900 | EUREKA GAS&POWER SRL | PLACET PER LA TUA AZIENDA | prezzo dissuasivo 0,78 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:014821ESFFP02XXPLACET00000000001 | EVISO S.P.A. | PLACET EVISO LUCE BT ALTRI USI FISSA 2022 | prezzo dissuasivo 0,863333 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:028866ESFFP01XXPL166561235142900 | Ecogreen S.r.l. | PLACET PER LA TUA AZIENDA | prezzo dissuasivo 0,77 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:028794ESFFP01XX0000000001LPFB123 | Eneide Luce e Gas | 2 Placet Luce Business FIx | prezzo dissuasivo 0,6 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:026828ESVMP01XXPLACELBVARGEN2024 | Energy Life Srl | PLACET_BUS_PUN | spread 0,8 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:001231ESFFP01XXEP1XX12112603GNPA | Estra Energie | Estra PLACET FISSA LUCE AZIENDA | prezzo dissuasivo 0,715367 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000679ESFOP01XXEXERGIAEE02022026 | Exergia S.p.A. | Exergia Placet Fissa Luce Altri Usi | prezzo dissuasivo 0,9 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000679ESVOP01XXEXERGIAEE02022026 | Exergia S.p.A. | Exergia Placet Variabile Luce Altri Usi | spread 0,7 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:028264ESFFP01XXPL254631837083900 | FONTE ENERGIA S.R.L. | PLACET PER LA TUA AZIENDA | prezzo dissuasivo 0,85 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:014830ESFFP04XXAUSIFIX261X2301BK | ForGreen S.p.a. | ForGreen ForGreen PLACET Fissa Energia Elettrica Altri | prezzo dissuasivo 1 €/kWh, oltre il limite di 0,5 (verificato sui documenti del venditore) |
| PLACET | placet:015274ESVFP01XXMICRO0626FTMM2000 | GEKO S.p.A. | E-Solution Flex Placet | spread 0,55 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:015274ESFFP01XXMICRO0626O567U000 | GEKO S.p.A. | E-Solution One Placet | prezzo dissuasivo 0,9 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:024416ESVFP01XX00000000LIIPLAF26 | GREEN ENERGY SAVING COMPANY SRL | LIIPLAF26 - LUCE IMPRESA PLACET INDEX | spread 0,25 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:027184ESFFP01XX2601AUEFIXPLACET1 | GREENIUS SRL | BUSINESS PLACET PREZZO FISSO | prezzo dissuasivo 0,689617 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:027129ESVMP01XX00000000000033585 | HYPER ENERGY S.R.L. | IndexPower Placet NRG | spread 0,98 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:027129ESFFP01XX00000000000033583 | HYPER ENERGY S.R.L. | FixPower Placet NRG | prezzo dissuasivo 1,046833 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:035730ESFFP03XXY2501AUE3FFIXPLCT | Issima Srl | ISSIMA PLACET LUCE IMPRESA FISSO | prezzo dissuasivo 0,973333 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:027095ESFMP12XXEEPLACETAZIENDAXX | Italia Gas e Luce S.R.L. | IGL Offerta Placet Fissa Luce Altri Usi | prezzo dissuasivo 0,75 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:027095ESVMP12XXEEPLACETAZIENDAXX | Italia Gas e Luce S.R.L. | IGL Offerta Placet Variabile Luce Altri Usi | spread 0,3 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:001010ESFMP01XX0000EEPLACETFIXAU | LW ENERGY SRL | Offerta Placet Fissa Business | prezzo dissuasivo 0,6 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:038693ESFFP01XX00000000000033866 | MARTELIUS SRL | Martelius PLACET fissa ele altri usi | prezzo dissuasivo 0,821333 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:035372ESFFP01XXPL429286820763400 | MEGAWATT LUCE & GAS S.R.L. | PLACET PER LA TUA AZIENDA | prezzo dissuasivo 0,8174 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:001604ESFFP01XX0226PLCTFCONDEE01 | METANOSUD ENERGIA S.P.A. | CONDOMINIO PLACET FISSA ENERGIA | prezzo dissuasivo 0,6 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:028232ESVOP03XX0000BUSSPLACETVAR | MOOREN S.R.L. | BUSINESS PLACET EE VARIABILE 2026 - V. 386 | spread 0,3 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:028232ESFMP03XX000BUSSPLACETFISS | MOOREN S.R.L. | BUSINESS PLACET EE FISSO 2026 - V. 386 | prezzo dissuasivo 0,55 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:024639ESVMP01XXPLACETBPUNGEN2024 | Mineral Barium Italia Gas e Luce Srl | PLACET_BUS_PUN | spread 0,4 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:025434ESFFP27XX00000000PLAFENDOM | NOVA AEG S.P.A. | NOVAAEG PLACET FISSA LUCE NON DOMESTICI | prezzo dissuasivo 0,85744 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:024452ESFFP01XX026PLACETBUSFIXEE | NOVA S.R.L. | PLACET_BUS_FIX_EE_26 | prezzo dissuasivo 0,68 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:038103ESFFP01XX00000000000000048 | Nets Energia Srl | PLACET NONDOM FIX 24 | prezzo dissuasivo 0,569187 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000535ESFFP03XXPLACETFISSOAUSIEE | Nuovenergie Spa | Nuovenergie spa Placet Fissa EE Altri Usi | prezzo dissuasivo 0,874967 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:021889ESFFP11XXXXXXXFIXEEPMI2611 | OV ENERGY S.P.A. | OV ENERGY PLACET FISSA ENERGIA BUSINESS | prezzo dissuasivo 0,670333 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:025867ESFMP05XX00000EBPLACET2026 | Olimpia S.r.l. | PLACET BUSINESS | prezzo dissuasivo 0,77 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:022188ESVFP01XX00000PLVARAZIENDE | Orakom Energia Srl | PLACET VARIABILE AZIENDE | spread 0,28 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:026676ESFFP01XX_B_PLCP_34617519_ | PENTACOM SRL | PLACET PER LA TUA AZIENDA | prezzo dissuasivo 1 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:026837ESFFP03XXPLACETAUFIXxx0526 | PLATINUM ENERGY S.P.A. | PLATINUME PLACET FISSO LUCE ALTRI USI | prezzo dissuasivo 0,506667 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:024349ESFFP02XXPLACETEEFISSOBUS2 | PROENERGY SPA | PROENERGY-PLACETFISSO_FISSOALTRIUSI_CONDOMINIO | prezzo dissuasivo 1,041333 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:024349ESVFP02XXPLACETEEVARBUS210 | PROENERGY SPA | PROENERGY-PLACETVAR_ALTRIUSI_CONDOMINIO | spread 0,93 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:B_PLCFIX_0822 | PURA ENERGIA srl | PLACET PER LA TUA AZIENDA | prezzo dissuasivo 0,75 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:028704ESFFP01XXPL197625646572400 | Power.it Srl | PLACET PER LA TUA AZIENDA | prezzo dissuasivo 1 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:044174ESFFP01XX0000RESPLAFIXLUAU | RESILIA ENERGIA SRL | RESILIA PLACET FISSA LUCE ALTRI USI | prezzo dissuasivo 0,55 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:027997ESFFP01XXPL406112991563400 | RIVERENERGIA S.R.L. | PLACET PER LA TUA AZIENDA | prezzo dissuasivo 0,553333 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:038257ESFMP01XX000PLACETEEFIXBUS | Reale Energia Srl | PLACET POWER BUSF | prezzo dissuasivo 0,66 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000758ESFMP01XXPLACETBTA2026FIXX | SEI Energia S.r.l. | Placet_fix_AU26 | prezzo dissuasivo 0,8 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:028159ESFFP01XXPL107697849168200 | SELLING COMPANY | PLACET PER LA TUA AZIENDA | prezzo dissuasivo 1 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:001060ESFFP71XX000SEAUPEAF270112 | SEV S.P.A. | SEV PLACET FISSA ENERGIA ELETTRICA NON DOMESTICA | prezzo dissuasivo 0,797333 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000039ESFFP01XXPLFE2001251250109 | SGR Servizi S.p.A. | SGR SGR PLACET FISSA LUCE Business BT | prezzo dissuasivo 0,516667 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:029845ESFFP03XX00000000000000003 | SKY ENERGY SRL | SKY ENERGY PLACET FISSA EE ALTRI USI AU | prezzo dissuasivo 0,9 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:029845ESVFP03XX00000000000000004 | SKY ENERGY SRL | SKY ENERGY PLACET VARIABILE EE ALTRI USI AU | spread 0,9 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:000238ESFFP01XXPLFE2001251250109 | SMG S.r.l. | SMG PLACET FISSO LUCE BUSINESS | prezzo dissuasivo 0,516667 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:035699ESVFP01XXPLACETBUSINEF2026 | SUNITALY ENERGY SRL | SUNITALY PLACET FISSO BUSINESS | prezzo dissuasivo 0,75 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:028561ESFFP02XX0PLACET0BUS0FIX26 | Sprint Energy Srl | PLACET_BUS_FIX_EE_2 | prezzo dissuasivo 0,673333 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:028561ESVFP02XX0PLACET0BUS0VAR26 | Sprint Energy Srl | PLACET_BUS_VAR_EE_2 | spread 0,2 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:035715ESVFP01XXHSPLLA01012025V06 | Switch luce & Gas S.r.l. | HAPPY SWITCH PLACET LUCE LAVORO V06 | spread 0,18 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:030032ESFFP01XXPLAEEFIXBUS202608 | Tua Energia S.r.l. | TUA PLACET EE FISSO BUSINESS | prezzo dissuasivo 0,891 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:035698ESVFP01XX00EBPLACETPUN2026 | Tua Srl | PLACET BUSINESS | spread 0,3 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:035698ESVFP01XX00000EBPLACET2026 | Tua Srl | PLACET BUSINESS | prezzo dissuasivo 0,77 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:027208ESFFP01XX00000000000032655 | UNION SRL | UO_PLACET_EE_FIX_AU | prezzo dissuasivo 0,894667 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:027208ESVFP01XX00000000000032656 | UNION SRL | UO_PLACET_EE_VAR_AU | spread 0,2 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:000113ESFFP01XX2026PLACET1FIXAZI | VALLE CAMONICA SERVIZI VENDITE S.P.A | PLACET Fissa Luce Azienda | prezzo dissuasivo 0,59 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:027274ESFMP05XX0PLACETBIZ2026FIX | VERONA SERVICE S.R.L. | Placet Business Luce Fix | prezzo dissuasivo 0,55 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:001146ESFFP01XXPLACETBUSFIXE2050 | VISIOLI S.P.A. | Visioli S.p.A. PLACET Fissa Luce Business | prezzo dissuasivo 0,539067 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:001146ESVFP01XXPLACETBUSPUNE2050 | VISIOLI S.P.A. | Visioli S.p.A. PLACET Variabile Luce Business | spread 0,18 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:033379ESVFP00XXPLABUSVAR00000001 | VOLT & GAS ITALIA S.R.L: | PLA_BUS_VAR | spread 0,2 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:024482ESFFP01XXPLFE2W01251250109 | WEEDOO S.P.A. | WEEDOO PLACET FISSA LUCE Business | prezzo dissuasivo 0,516667 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:029748ESFMP01XX261201LPPLAFIX000 | YADA ENERGIA S.R.L | NeN PLACET fissa luce business | prezzo dissuasivo 0,949333 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:029748ESVMP01XX261201LPPLAVAR000 | YADA ENERGIA S.R.L | NeN PLACET variabile luce business | spread 0,25 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:043871ESFFP03XX00000000PLAFENDOM | YEE S.r.l. | YES PLACET FISSA LUCE NON DOMESTICI | prezzo dissuasivo 0,85744 €/kWh, oltre il limite di 0,5 |
| PLACET | placet:000670ESVFP58XXELEPLACETVARIADIV | metamer srl | PLACET EE A PREZZO VARIABILE USI DIVERSI LIBERO | spread 0,6 €/kWh fuori dall'intervallo -0,02–0,15 |

## Risultato

1692 offerte importate: 1354 del mercato libero e 338 PLACET; 264 a prezzo fisso e 1428 indicizzate.
