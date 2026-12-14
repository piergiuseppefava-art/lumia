# Importazione offerte del 2026-12-14

File generato da `scripts/importa-offerte.js`: non modificarlo a mano.

Fonte: Portale Offerte (ARERA / Acquirente Unico), open data. Licenza: Uso libero dei dati della sezione Open data, citando la fonte "Portale Offerte" (Informazioni legali del Portale).

## File scaricati

| Tipo | URL | Scaricato il | SHA-256 |
|---|---|---|---|
| mercato_libero | https://www.ilportaleofferte.it/portaleOfferte/resources/opendata/csv/offerteML/2026_12/PO_Offerte_E_MLIBERO_20261214.xml | 2026-12-14T15:11:12.550Z | `2c8336d1da4842b8f09a11da822fc193a7fef1a8ee53eb483493f230f67427c2` |
| placet | https://www.ilportaleofferte.it/portaleOfferte/resources/opendata/csv/offerte/2026_12/PO_Offerte_E_PLACET_20261214.csv | 2026-12-14T15:11:10.522Z | `6c12406f78d1a2668094e22fd6839f82c1d54240f8184064f09f28611ce62df5` |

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

## Escluse per plausibilità

Limiti: prezzo fisso 0,05–0,5 €/kWh; spread o α -0,02–0,15 €/kWh; quota fissa 0–1500 €/anno; le fisse devono avere un prezzo energia in €/kWh.

| Fonte | Id | Fornitore | Offerta | Motivo |
|---|---|---|---|---|
| mercato libero | ml:018587ESVFL02XXFREEENERGYMYWORKS | freenergy.it | 018587ESVFL02XXFREEENERGYMYWORKS | spread 0,2805 €/kWh fuori dall'intervallo -0,02–0,15 |
| mercato libero | ml:041936ESVFL01XXSACPREZZOFIXRSAEE | sacenergy.it | SACPREZZOFIXPUAEE | spread 0,22 €/kWh fuori dall'intervallo -0,02–0,15 |
| mercato libero | ml:033379ESVFL00XX24109PREMIUM20265 | VOLT & GAS ITALIA S.R.L: | PREMIUM LUCE BUSINESS | spread 0,150567 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:028269ESFMP01XXPLACLFISNDO260812 | 100ENERGIA SRL | PLACET Fissa Energia Elettrica Business | prezzo energia 0,715 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:020237ESFFP08XXPLACETFISSALUCEBU | 2G energia srl | PLACET FISSA LUCE BUSINESS | prezzo energia 1,1495 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:044848ESFMP01XX8EPLACETEEFSSAU26 | 8Energy Srl | 8E PLACET EE FISSO ALTRI USI | prezzo energia 0,55 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:042641ESFMP01XXAU000007FPB202610 | ABY POWER SRL | ABY POWER FISSA PLACET ALTRI USI 202610 | prezzo energia 0,8 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:042641ESVFP01XXAU000007VPB202610 | ABY POWER SRL | ABY POWER VARIABILE PLACET ALTRI USI 202610 | spread 0,2 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:000029ESFFP01XXELETT0000PLACET02 | AGES TRADE SPA | AGES_TRADE_PLACET-FIX-ELE ATRI-USI | prezzo energia 0,678633 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000446ESVFP27XXPLACETXIMPRESAVAR | AGESP ENERGIA SRL | AGESP ENERGIA SRL PLACET Variabile Energia Elettrica Al | spread 0,99 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:000446ESFFP27XXPLACETXIMPRESAFIX | AGESP ENERGIA SRL | AGESP ENERGIA SRL PLACET Fissa Energia Elettrica Altri | prezzo energia 0,99 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:027580ESFMP04XXAGFENERGYPLACETBS | AGF ENERGY S.P.A. | AGF_PLACET_EE_ALTRIUSI_FIX | prezzo energia 0,605 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:030205ESFFP11XXPLACAZIENDFIX1126 | AJO' ENERGIA S.R.L. | AJO PLACET AZIENDA FIX LUCE | prezzo energia 0,65 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000432ESFFP01XXAPEPLACETN2026V01 | APE SRL | APE PLACET FISSA LUCE NON DOMESTICI | prezzo energia 0,681767 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:020034ESVFP01XXART12153202404RCO | ATERNO GAS & POWER S.R.L. | EG PLACET VARIABILE Energia Elettrica Altri Usi | spread 0,3 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:021729ESFMP02XXPLACEFISSAEENON01 | ATS Power srl | PLACET FISSA LUCE NON DOMESTICI | prezzo energia 0,825 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:001682ESVFP02XXBUTANGMBS26PLACET | ButanGas SpA | BUTANGAS-PLACET VAR ENE-MBS | spread 0,5 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:041316ESFFP01XX2025PLACETA000000 | CLICK TO GREEN SRL | ClickToGreen PLACET Fissa Energia Elettrica Altri usi | prezzo energia 1,25 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000852ESFFP01XX00PLACETFISSAAUSI | COIMEPA SERVIZI S.R.L. | COIMEPA PLACET FISSA ENERGIA ELETTRICA ALTRI USI | prezzo energia 0,585667 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000784ESFFP05XXCVAPLACETFISSOIVA | CVA ENERGIE S.R.L. | CVA ENERGIE PLACET FISSA ELE USI DIVERSI | prezzo energia 0,68 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000938ESFFP05XXPLAFIXAUS202604xx | Colsam Energie srl | COLSAM ENERGIE PLACET FISSA LUCE ALTRI USI | prezzo energia 0,51 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000938ESVFP05XXPLAVARAUS202604xx | Colsam Energie srl | COLSAM ENERGIE PLACET VARIABILE LUCE ALTRI USI | spread 0,16 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:005784ESFFP01XX000000DPFEBV2026A | DENCO S.R.L. | DENCO PLACET fix energia business | prezzo energia 0,746667 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:024490ESFMP01XX00000000000013364 | ECOENERGIA S.R.L. | ECO1PLACETFIXEEBTA | prezzo energia 0,55 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:039464ESVFP01XX0000PLACETAUEEVAR | ELETTRA LUCE E GAS SRL | PLACET AU EE VARIABILE | spread 0,35 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:039464ESFFP02XX00PLACETAUEEFISSA | ELETTRA LUCE E GAS SRL | PLACET AU EE FISSA | prezzo energia 0,715 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:030231ESVFP01XXENEXPLACETVARAU26 | ENERGIA PIU S.R.L. | ENEXPLACETVARAU26 | spread 0,88 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:026700ESFFP01XXPLACET2024BTAXXXX | ENERGIA SOCIALE S.p.A. | Energia Sociale Placet Fissa Ele BT Altri Usi | prezzo energia 0,55 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000552ESFFP02XX23_PLACETFISSA_AU | ENERGICA S.r.l. | ENERGICA PLACET FISSA EE | prezzo energia 0,63 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:035565ESFFP01XXPL194641322306400 | ENERGY TECNO SPA | PLACET PER LA TUA AZIENDA | prezzo energia 0,7 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:035565ESVFP01XXPL194645610977200 | ENERGY TECNO SPA | PLACET PER LA TUA AZIENDA | spread 0,5 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:003855ESVFP01XX000000ENBPUNAPB26 | ENTRACO S.R.L. | ENTRACO PLACET VARIABILE LUCE ALTRI USI | spread 0,95 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:003855ESFFP01XXXX000000ENBFIXPLA | ENTRACO S.R.L. | ENTRACO PLACET FISSO LUCE ALTRI USI | prezzo energia 0,84 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:025398ESFFP01XXPL358346347292900 | EUREKA GAS&POWER SRL | PLACET PER LA TUA AZIENDA | prezzo energia 0,78 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:014821ESFFP02XXPLACET00000000001 | EVISO S.P.A. | PLACET EVISO LUCE BT ALTRI USI FISSA 2022 | prezzo energia 0,863333 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:028866ESFFP01XXPL166561235142900 | Ecogreen S.r.l. | PLACET PER LA TUA AZIENDA | prezzo energia 0,77 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:028794ESFFP01XX0000000001LPFB123 | Eneide Luce e Gas | 2 Placet Luce Business FIx | prezzo energia 0,6 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:026828ESVMP01XXPLACELBVARGEN2024 | Energy Life Srl | PLACET_BUS_PUN | spread 0,8 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:001231ESFFP01XXEP1XX12112603GNPA | Estra Energie | Estra PLACET FISSA LUCE AZIENDA | prezzo energia 0,715367 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000679ESFOP01XXEXERGIAEE02022026 | Exergia S.p.A. | Exergia Placet Fissa Luce Altri Usi | prezzo energia 0,9 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000679ESVOP01XXEXERGIAEE02022026 | Exergia S.p.A. | Exergia Placet Variabile Luce Altri Usi | spread 0,7 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:028264ESFFP01XXPL254631837083900 | FONTE ENERGIA S.R.L. | PLACET PER LA TUA AZIENDA | prezzo energia 0,85 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:014830ESFFP04XXAUSIFIX261X2301BK | ForGreen S.p.a. | ForGreen ForGreen PLACET Fissa Energia Elettrica Altri | prezzo energia 1 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:015274ESVFP01XXMICRO0626FTMM2000 | GEKO S.p.A. | E-Solution Flex Placet | spread 0,55 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:015274ESFFP01XXMICRO0626O567U000 | GEKO S.p.A. | E-Solution One Placet | prezzo energia 0,9 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:024416ESVFP01XX00000000LIIPLAF26 | GREEN ENERGY SAVING COMPANY SRL | LIIPLAF26 - LUCE IMPRESA PLACET INDEX | spread 0,25 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:027184ESFFP01XX2601AUEFIXPLACET1 | GREENIUS SRL | BUSINESS PLACET PREZZO FISSO | prezzo energia 0,689617 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:027129ESVMP01XX00000000000033585 | HYPER ENERGY S.R.L. | IndexPower Placet NRG | spread 0,98 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:027129ESFFP01XX00000000000033583 | HYPER ENERGY S.R.L. | FixPower Placet NRG | prezzo energia 1,046833 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:035730ESFFP03XXY2501AUE3FFIXPLCT | Issima Srl | ISSIMA PLACET LUCE IMPRESA FISSO | prezzo energia 0,973333 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:027095ESFMP12XXEEPLACETAZIENDAXX | Italia Gas e Luce S.R.L. | IGL Offerta Placet Fissa Luce Altri Usi | prezzo energia 0,75 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:027095ESVMP12XXEEPLACETAZIENDAXX | Italia Gas e Luce S.R.L. | IGL Offerta Placet Variabile Luce Altri Usi | spread 0,3 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:001010ESFMP01XX0000EEPLACETFIXAU | LW ENERGY SRL | Offerta Placet Fissa Business | prezzo energia 0,6 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:038693ESFFP01XX00000000000033866 | MARTELIUS SRL | Martelius PLACET fissa ele altri usi | prezzo energia 0,821333 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:035372ESFFP01XXPL429286820763400 | MEGAWATT LUCE & GAS S.R.L. | PLACET PER LA TUA AZIENDA | prezzo energia 0,8174 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:001604ESFFP01XX0226PLCTFCONDEE01 | METANOSUD ENERGIA S.P.A. | CONDOMINIO PLACET FISSA ENERGIA | prezzo energia 0,6 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:028232ESVOP03XX0000BUSSPLACETVAR | MOOREN S.R.L. | BUSINESS PLACET EE VARIABILE 2026 - V. 386 | spread 0,3 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:028232ESFMP03XX000BUSSPLACETFISS | MOOREN S.R.L. | BUSINESS PLACET EE FISSO 2026 - V. 386 | prezzo energia 0,55 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:024639ESVMP01XXPLACETBPUNGEN2024 | Mineral Barium Italia Gas e Luce Srl | PLACET_BUS_PUN | spread 0,4 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:025434ESFFP27XX00000000PLAFENDOM | NOVA AEG S.P.A. | NOVAAEG PLACET FISSA LUCE NON DOMESTICI | prezzo energia 0,85744 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:024452ESFFP01XX026PLACETBUSFIXEE | NOVA S.R.L. | PLACET_BUS_FIX_EE_26 | prezzo energia 0,68 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:038103ESFFP01XX00000000000000048 | Nets Energia Srl | PLACET NONDOM FIX 24 | prezzo energia 0,569187 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000535ESFFP03XXPLACETFISSOAUSIEE | Nuovenergie Spa | Nuovenergie spa Placet Fissa EE Altri Usi | prezzo energia 0,874967 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:021889ESFFP11XXXXXXXFIXEEPMI2611 | OV ENERGY S.P.A. | OV ENERGY PLACET FISSA ENERGIA BUSINESS | prezzo energia 0,670333 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:025867ESFMP05XX00000EBPLACET2026 | Olimpia S.r.l. | PLACET BUSINESS | prezzo energia 0,77 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:022188ESVFP01XX00000PLVARAZIENDE | Orakom Energia Srl | PLACET VARIABILE AZIENDE | spread 0,28 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:026676ESFFP01XX_B_PLCP_34617519_ | PENTACOM SRL | PLACET PER LA TUA AZIENDA | prezzo energia 1 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:026837ESFFP03XXPLACETAUFIXxx0526 | PLATINUM ENERGY S.P.A. | PLATINUME PLACET FISSO LUCE ALTRI USI | prezzo energia 0,506667 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:024349ESFFP02XXPLACETEEFISSOBUS2 | PROENERGY SPA | PROENERGY-PLACETFISSO_FISSOALTRIUSI_CONDOMINIO | prezzo energia 1,041333 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:024349ESVFP02XXPLACETEEVARBUS210 | PROENERGY SPA | PROENERGY-PLACETVAR_ALTRIUSI_CONDOMINIO | spread 0,93 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:B_PLCFIX_0822 | PURA ENERGIA srl | PLACET PER LA TUA AZIENDA | prezzo energia 0,75 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:028704ESFFP01XXPL197625646572400 | Power.it Srl | PLACET PER LA TUA AZIENDA | prezzo energia 1 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:044174ESFFP01XX0000RESPLAFIXLUAU | RESILIA ENERGIA SRL | RESILIA PLACET FISSA LUCE ALTRI USI | prezzo energia 0,55 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:027997ESFFP01XXPL406112991563400 | RIVERENERGIA S.R.L. | PLACET PER LA TUA AZIENDA | prezzo energia 0,553333 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:038257ESFMP01XX000PLACETEEFIXBUS | Reale Energia Srl | PLACET POWER BUSF | prezzo energia 0,66 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000758ESFMP01XXPLACETBTA2026FIXX | SEI Energia S.r.l. | Placet_fix_AU26 | prezzo energia 0,8 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:028159ESFFP01XXPL107697849168200 | SELLING COMPANY | PLACET PER LA TUA AZIENDA | prezzo energia 1 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:001060ESFFP71XX000SEAUPEAF270112 | SEV S.P.A. | SEV PLACET FISSA ENERGIA ELETTRICA NON DOMESTICA | prezzo energia 0,797333 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000039ESFFP01XXPLFE2001251250109 | SGR Servizi S.p.A. | SGR SGR PLACET FISSA LUCE Business BT | prezzo energia 0,516667 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:029845ESFFP03XX00000000000000003 | SKY ENERGY SRL | SKY ENERGY PLACET FISSA EE ALTRI USI AU | prezzo energia 0,9 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:029845ESVFP03XX00000000000000004 | SKY ENERGY SRL | SKY ENERGY PLACET VARIABILE EE ALTRI USI AU | spread 0,9 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:000238ESFFP01XXPLFE2001251250109 | SMG S.r.l. | SMG PLACET FISSO LUCE BUSINESS | prezzo energia 0,516667 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:035699ESVFP01XXPLACETBUSINEF2026 | SUNITALY ENERGY SRL | SUNITALY PLACET FISSO BUSINESS | prezzo energia 0,75 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:028561ESFFP02XX0PLACET0BUS0FIX26 | Sprint Energy Srl | PLACET_BUS_FIX_EE_2 | prezzo energia 0,673333 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:028561ESVFP02XX0PLACET0BUS0VAR26 | Sprint Energy Srl | PLACET_BUS_VAR_EE_2 | spread 0,2 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:035715ESVFP01XXHSPLLA01012025V06 | Switch luce & Gas S.r.l. | HAPPY SWITCH PLACET LUCE LAVORO V06 | spread 0,18 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:030032ESFFP01XXPLAEEFIXBUS202608 | Tua Energia S.r.l. | TUA PLACET EE FISSO BUSINESS | prezzo energia 0,891 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:035698ESVFP01XX00EBPLACETPUN2026 | Tua Srl | PLACET BUSINESS | spread 0,3 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:035698ESVFP01XX00000EBPLACET2026 | Tua Srl | PLACET BUSINESS | prezzo energia 0,77 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:027208ESFFP01XX00000000000032655 | UNION SRL | UO_PLACET_EE_FIX_AU | prezzo energia 0,894667 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:027208ESVFP01XX00000000000032656 | UNION SRL | UO_PLACET_EE_VAR_AU | spread 0,2 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:000113ESFFP01XX2026PLACET1FIXAZI | VALLE CAMONICA SERVIZI VENDITE S.P.A | PLACET Fissa Luce Azienda | prezzo energia 0,59 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:027274ESFMP05XX0PLACETBIZ2026FIX | VERONA SERVICE S.R.L. | Placet Business Luce Fix | prezzo energia 0,55 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:001146ESFFP01XXPLACETBUSFIXE2050 | VISIOLI S.P.A. | Visioli S.p.A. PLACET Fissa Luce Business | prezzo energia 0,539067 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:001146ESVFP01XXPLACETBUSPUNE2050 | VISIOLI S.P.A. | Visioli S.p.A. PLACET Variabile Luce Business | spread 0,18 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:033379ESVFP00XXPLABUSVAR00000001 | VOLT & GAS ITALIA S.R.L: | PLA_BUS_VAR | spread 0,2 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:024482ESFFP01XXPLFE2W01251250109 | WEEDOO S.P.A. | WEEDOO PLACET FISSA LUCE Business | prezzo energia 0,516667 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:029748ESFMP01XX261201LPPLAFIX000 | YADA ENERGIA S.R.L | NeN PLACET fissa luce business | prezzo energia 0,949333 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:029748ESVMP01XX261201LPPLAVAR000 | YADA ENERGIA S.R.L | NeN PLACET variabile luce business | spread 0,25 €/kWh fuori dall'intervallo -0,02–0,15 |
| PLACET | placet:043871ESFFP03XX00000000PLAFENDOM | YEE S.r.l. | YES PLACET FISSA LUCE NON DOMESTICI | prezzo energia 0,85744 €/kWh fuori dall'intervallo 0,05–0,5 |
| PLACET | placet:000670ESVFP58XXELEPLACETVARIADIV | metamer srl | PLACET EE A PREZZO VARIABILE USI DIVERSI LIBERO | spread 0,6 €/kWh fuori dall'intervallo -0,02–0,15 |

## Risultato

1692 offerte importate: 1354 del mercato libero e 338 PLACET; 264 a prezzo fisso e 1428 indicizzate.
