import { useId, useState } from 'react'
import { annualizzaConsumo, confrontoConPun, MESI_INDICABILI, FATTORE_PERDITE_BT, TIPI_CLIENTE, verdettoPun } from '../domain/energia'
import { CAMPI_ESEMPIO, campiDaInserire, campiDiEsempio, conValoreInserito, fontePrezzo, inputsDaBolletta, origineQuotaFissa, senzaEsempio } from '../domain/stato-calcolatore'
import { fmt, fmtSign, monthLabel, prezzoNelCampo } from '../utils/calc'
import { FATTORE_EMISSIONI, PUN_RIFERIMENTO, PUN_MESE, PUN_FONTE_URL } from '../data/riferimenti'
import BollettaUpload from './BollettaUpload'
import styles from './CalcTab.module.css'

function MetricCard({ label, value, sub, highlight }) {
  return (
    <div className={styles.metric}>
      <div className={styles.mlabel}>{label}</div>
      <div className={`${styles.mval} ${highlight ?? ''}`}>
        {value}
      </div>
      {sub && <div className={styles.msub}>{sub}</div>}
    </div>
  )
}

function CompareBar({ label, attualeCost, punCost }) {
  const max = Math.max(attualeCost, punCost, 0.01)
  const pctA = Math.round((attualeCost / max) * 100)
  const pctP = Math.round((punCost / max) * 100)
  return (
    <div className={styles.barRow}>
      <span className={styles.barLabel}>{label}</span>
      <div className={styles.bars}>
        <div className={styles.track}>
          <div className={styles.fillA} style={{ width: `${pctA}%` }} />
        </div>
        <div className={styles.track}>
          <div className={styles.fillP} style={{ width: `${pctP}%` }} />
        </div>
      </div>
      <span className={styles.barVal}>
        {fmt(attualeCost)} / {fmt(punCost)} €
      </span>
    </div>
  )
}

export default function CalcTab({ inputs, setInputs, onSave, onBollettaEstratta, consumoDaVerificare, consumoSalvato, onConfermaConsumo, t, tUpload, lang }) {
  const uid = useId()
  // Bolletta letta ma senza periodo né consumo annuo: si attende che l'utente indichi i mesi
  const [bollettaInAttesa, setBollettaInAttesa] = useState(null)
  // Valori negativi non hanno senso per consumi e prezzi: vengono riportati a 0
  const toNonNegative = (value) => Math.max(0, parseFloat(value) || 0)
  // Consumo scritto dall'utente: non è più un esempio né della bolletta, quindi la fonte mostrata si azzera
  const setConsumo = (e) => setInputs((p) => ({ ...senzaEsempio(p, 'consumoAnnuo'), consumoAnnuo: toNonNegative(e.target.value), fonteConsumo: null }))
  // Valori del contratto inseriti a mano: vedi conValoreInserito (campo vuoto = null).
  // Un prezzo inserito a mano è dell'utente: l'avviso "da verificare" e la provenienza si azzerano
  const inserisci = (campo, valore) => setInputs((p) => conValoreInserito(p, campo, valore))
  const numeroOppureNull = (testo) => (testo.trim() === '' ? null : toNonNegative(testo))
  const setPrezzo = (e) => inserisci('prezzoAttuale', numeroOppureNull(e.target.value))
  const setQuotaFissa = (e) => inserisci('quotaFissaAttuale', numeroOppureNull(e.target.value))
  const setPod = (e) => setInputs((p) => ({ ...p, numeroPod: e.target.value }))
  // Potenza impegnata: vuota = non nota (le offerte con limiti di potenza restano, con una nota)
  const setPotenza = (e) => {
    const v = parseFloat(e.target.value)
    inserisci('potenzaImpegnata', Number.isFinite(v) && v > 0 ? v : null)
  }
  const setTipoCliente = (e) => inserisci('tipoCliente', TIPI_CLIENTE.includes(e.target.value) ? e.target.value : null)
  const daInserire = (campo) => (inputs.daInserire ?? []).includes(campo)
  const esempio = (campo) => (inputs.valoriEsempio ?? []).includes(campo)

  function toggleFasceAvanzate() {
    setInputs((p) => {
      if (!p.fasceAvanzate) {
        // Fasce non note (bolletta senza consumo annuo per fascia): si inseriscono, il totale resta
        if (p.f1 === null || p.f2 === null || p.f3 === null) return { ...p, fasceAvanzate: true }
        const somma = p.f1 + p.f2 + p.f3
        return { ...p, fasceAvanzate: true, consumoAnnuo: somma, fonteConsumo: somma === p.consumoAnnuo ? p.fonteConsumo : null }
      }
      return { ...p, fasceAvanzate: false }
    })
  }

  function setFascia(k) {
    return (e) => {
      const val = toNonNegative(e.target.value)
      setInputs((p) => {
        const next = { ...senzaEsempio(p, 'consumoAnnuo'), [k]: val, fonteConsumo: null }
        if (next.f1 !== null && next.f2 !== null && next.f3 !== null) next.consumoAnnuo = next.f1 + next.f2 + next.f3
        return next
      })
    }
  }

  function applicaConsumoAnnuo(dati, annuo) {
    // Ogni valore della bolletta precedente viene sostituito: quelli non letti diventano "da inserire"
    setInputs((p) => inputsDaBolletta(p, dati, annuo))
    setBollettaInAttesa(null)
    onBollettaEstratta?.(dati, annuo)
  }

  function handleDatiEstratti(dati) {
    const annuo = annualizzaConsumo(dati)
    if (annuo) applicaConsumoAnnuo(dati, annuo)
    else setBollettaInAttesa(dati)
  }

  // Bolletta di esempio (modalità demo): stessi passaggi di una bolletta letta, ma i valori
  // restano "di esempio" (nessun verdetto, niente storico) e la bolletta non viene registrata
  function handleBollettaEsempio(dati) {
    setInputs((p) => ({ ...inputsDaBolletta(p, dati, annualizzaConsumo(dati)), valoriEsempio: CAMPI_ESEMPIO }))
    setBollettaInAttesa(null)
  }

  function handleMesiIndicati(mesi) {
    const annuo = annualizzaConsumo(bollettaInAttesa, { mesiIndicati: mesi })
    if (annuo) applicaConsumoAnnuo(bollettaInAttesa, annuo)
  }

  const { consumoAnnuo, fasceAvanzate, f1, f2, f3, prezzoAttuale, quotaFissaAttuale, numeroPod, fonteConsumo, prezzoBolletta, potenzaImpegnata } = inputs
  const fonteLabel = fonteConsumo ? t.fonteConsumo[fonteConsumo.fonte]?.(fonteConsumo) : null

  // Prezzo da inserire (bolletta senza prezzo ricavabile): nessun risultato finché manca
  const mancaPrezzo = campiDaInserire(inputs, 'confrontoPun').length > 0
  // Consumo o prezzo di esempio: i numeri si mostrano, il verdetto ("paghi più/meno del PUN") no
  const esempiPun = campiDiEsempio(inputs, 'confrontoPun')
  // Solo componente energia su entrambi i lati: il PUN non ha quota fissa
  const { costoEnergiaAttuale: cCurr, costoEnergiaPun: cPun, differenza: deltaAnno } =
    confrontoConPun({ consumoAnnuo, prezzoAttuale, quotaFissaAttuale }, PUN_RIFERIMENTO)

  const co2AnnoKg = consumoAnnuo * FATTORE_EMISSIONI
  const co2AnnoTon = co2AnnoKg / 1000
  const co2MeseKg = co2AnnoKg / 12

  // Differenza positiva = l'energia costa più del PUN (rosso), negativa = meno (verde), come nello storico
  const verdetto = verdettoPun(deltaAnno)
  const esito = esempiPun.length > 0 || verdetto === 'in_linea' ? styles.esitoNeutro : verdetto === 'sopra' ? styles.esitoSu : styles.esitoGiu
  const statusLabel = { in_linea: t.tariffeSim, sopra: t.risparmio, sotto: t.conveniente }[verdetto]

  return (
    <div className={styles.wrap}>
      <div className={styles.inputSection}>
        <div className={styles.sectionTitle}>{t.upload}</div>
        <BollettaUpload onDatiEstratti={handleDatiEstratti} onEsempio={handleBollettaEsempio} t={tUpload} lang={lang} />

        {bollettaInAttesa && (
          <fieldset className={styles.mesiBox}>
            <legend className={styles.mesiTitle}>{t.mesiDomanda}</legend>
            <p className={styles.hint}>{t.mesiSpiegazione}</p>
            <div className={styles.mesiOptions}>
              {MESI_INDICABILI.map((m) => (
                <button key={m} type="button" className={styles.toggleBtn} onClick={() => handleMesiIndicati(m)}>
                  {t.mesiOpzione(m)}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className={styles.divider} />
        <div className={styles.sectionTitle}>{t.consumoTitle}</div>

        {consumoDaVerificare && (
          <div className={styles.verificaBox} role="alert">
            <p>{t.verificaConsumo(fmt(consumoSalvato, 0))}</p>
            <button type="button" className={styles.toggleBtn} onClick={onConfermaConsumo}>
              {t.verificaConferma}
            </button>
          </div>
        )}

        <button
          className={`${styles.toggleBtn} ${fasceAvanzate ? styles.toggleActive : ''}`}
          onClick={toggleFasceAvanzate}
        >
          {fasceAvanzate ? '✓' : '○'} {t.fasceToggle}
        </button>

        {fasceAvanzate ? (
          <div className={styles.campi}>
            <div className={styles.grid3}>
              {[
                { id: 'f1', label: t.f1, sub: t.f1sub, val: f1 },
                { id: 'f2', label: t.f2, sub: t.f2sub, val: f2 },
                { id: 'f3', label: t.f3, sub: t.f3sub, val: f3 },
              ].map((field) => (
                <div key={field.id} className={styles.field}>
                  <label htmlFor={`${uid}-${field.id}`}>{field.label}<span className={styles.fsub}>{field.sub}</span></label>
                  <div className={styles.inputWrap}>
                    <input id={`${uid}-${field.id}`} type="number" value={field.val ?? ''} min={0} onChange={setFascia(field.id)} />
                    <span className={styles.unit}>kWh</span>
                  </div>
                </div>
              ))}
            </div>
            <div className={styles.field} role="group" aria-labelledby={`${uid}-consumo-totale`}>
              <span id={`${uid}-consumo-totale`} className={styles.etichetta}>{t.consumoAnnuo}</span>
              <div className={styles.readonlyBox}>{fmt(consumoAnnuo, 0)} kWh</div>
              {esempio('consumoAnnuo') && <div className={styles.esempio} role="note">{t.valoreEsempio}</div>}
              {fonteLabel && <div className={styles.fonteConsumo}>{fonteLabel}</div>}
              <div className={styles.hint}>{t.fasceToggleOn}</div>
            </div>
          </div>
        ) : (
          <div className={styles.field}>
            <label htmlFor={`${uid}-consumo`}>{t.consumoAnnuo}</label>
            <div className={styles.inputWrap}>
              <input id={`${uid}-consumo`} type="number" value={consumoAnnuo} min={0} onChange={setConsumo} />
              <span className={styles.unit}>kWh</span>
            </div>
            {esempio('consumoAnnuo') && <div className={styles.esempio} role="note">{t.valoreEsempio}</div>}
            {fonteLabel && <div className={styles.fonteConsumo}>{fonteLabel}</div>}
          </div>
        )}

        <div className={styles.divider} />
        <div className={styles.sectionTitle}>{t.contrattoTitle}</div>
        <div className={styles.grid3}>
          <div className={styles.field}>
            <label htmlFor={`${uid}-prezzo`}>{t.prezzoAttuale}</label>
            <div className={styles.inputWrap}>
              <input id={`${uid}-prezzo`} type="number" value={prezzoNelCampo(inputs)} min={0} step="0.0001" onChange={setPrezzo} aria-invalid={daInserire('prezzoAttuale')} />
              <span className={styles.unit}>€/kWh</span>
            </div>
            {daInserire('prezzoAttuale') && <div className={styles.daInserire} role="alert">{t.daInserire}</div>}
            {/* Un solo testo: la fonte del prezzo usato (bolletta senza prezzo: solo la richiesta di verifica sotto) */}
            {fontePrezzo(inputs) && (
              <div className={fontePrezzo(inputs) === 'esempio' ? styles.esempio : styles.fonteConsumo}>{t.prezzoFonte[fontePrezzo(inputs)]?.(prezzoBolletta, fmt)}</div>
            )}
            {prezzoBolletta && (!prezzoBolletta.fonte || prezzoBolletta.coerente === false) && (
              <div className={styles.verificaBox} role="alert">
                {!prezzoBolletta.fonte ? t.prezzoNonRicavato
                  : prezzoBolletta.fonte === 'righe_dettaglio' ? t.prezzoIncoerenteRighe
                    : t.prezzoIncoerente(prezzoBolletta, fmt)}
              </div>
            )}
          </div>
          <div className={styles.field}>
            <label htmlFor={`${uid}-quota`}>{t.quotaFissaAttuale}</label>
            <div className={styles.inputWrap}>
              <input id={`${uid}-quota`} type="number" value={quotaFissaAttuale ?? ''} min={0} step="1" onChange={setQuotaFissa} aria-invalid={daInserire('quotaFissaAttuale')} />
              <span className={styles.unit}>{t.euroAnno}</span>
            </div>
            {daInserire('quotaFissaAttuale') && <div className={styles.daInserire} role="alert">{t.daInserire}</div>}
            {origineQuotaFissa(inputs) === 'esempio' && (
              <div className={styles.esempio} role="note">{t.valoreEsempio}</div>
            )}
            {origineQuotaFissa(inputs) === 'bolletta' && (
              <div className={styles.fonteConsumo}>{t.quotaFissaBolletta}</div>
            )}
          </div>
          <div className={styles.field} role="group" aria-labelledby={`${uid}-pun`}>
            <span id={`${uid}-pun`} className={styles.etichetta}>{t.punRiferimentoLabel}</span>
            <div className={styles.readonlyBox}>{fmt(PUN_RIFERIMENTO, 4)} €/kWh</div>
            <div className={styles.hint}>{t.punConPerdite(fmt(PUN_RIFERIMENTO * (1 + FATTORE_PERDITE_BT), 4), fmt(FATTORE_PERDITE_BT * 100, 0))}</div>
            <div className={styles.hint}>
              <a href={PUN_FONTE_URL} target="_blank" rel="noopener noreferrer">{t.punMese(PUN_MESE)}</a>
            </div>
          </div>
        </div>

        <div className={styles.divider} />
        <div className={styles.sectionTitle}>{t.podTitle}</div>
        <div className={styles.campi}>
          <div className={styles.field}>
            <label htmlFor={`${uid}-pod`}>{t.pod}<span className={styles.fsub}>{t.podSub}</span></label>
            <input id={`${uid}-pod`} type="text" value={numeroPod} onChange={setPod} placeholder="IT001Exxxxxxxxx" />
          </div>
          <div className={styles.field}>
            <label htmlFor={`${uid}-potenza`}>{t.potenzaImpegnata}</label>
            <div className={styles.inputWrap}>
              <input id={`${uid}-potenza`} type="number" value={potenzaImpegnata ?? ''} min={0} step="0.5" onChange={setPotenza} aria-invalid={daInserire('potenzaImpegnata')} />
              <span className={styles.unit}>kW</span>
            </div>
            <div className={styles.hint}>{t.potenzaImpegnataHint}</div>
            {daInserire('potenzaImpegnata') && <div className={styles.daInserire} role="alert">{t.daInserire}</div>}
          </div>
          <div className={styles.field}>
            <label htmlFor={`${uid}-tipo`}>{t.tipoCliente}</label>
            <select id={`${uid}-tipo`} value={inputs.tipoCliente ?? ''} onChange={setTipoCliente} aria-invalid={daInserire('tipoCliente')}>
              <option value="">{t.tipoClienteOpzioni.nonIndicato}</option>
              <option value="altri_usi">{t.tipoClienteOpzioni.altri_usi}</option>
              <option value="domestico">{t.tipoClienteOpzioni.domestico}</option>
            </select>
            {daInserire('tipoCliente') && <div className={styles.daInserire} role="alert">{t.daInserire}</div>}
          </div>
        </div>

        <div className={styles.divider} />
        <div className={styles.sectionTitle}>{t.co2}</div>
        <div className={styles.co2Box}>
          <div className={styles.co2Row}>
            <span className={styles.co2Label}>{t.co2Anno}</span>
            <span className={styles.co2Val}>{fmt(co2AnnoTon, 2)} <span className={styles.co2Unit}>tCO₂</span></span>
          </div>
          <div className={styles.co2Row}>
            <span className={styles.co2Label}>{t.co2Mese}</span>
            <span className={styles.co2Val}>{fmt(co2MeseKg, 1)} <span className={styles.co2Unit}>kgCO₂</span></span>
          </div>
          <div className={styles.co2Note}>{t.co2Note}</div>
        </div>
      </div>

      <div className={styles.resultSection}>
        {mancaPrezzo ? (
          <div className={styles.verificaBox} role="note">{t.risultatiDaInserire}</div>
        ) : (
        <>
        {esempiPun.length > 0 ? (
          <div className={styles.verificaBox} role="note">{t.risultatiEsempio(esempiPun.map((c) => t.nomiCampi[c]).join(', '))}</div>
        ) : (
          <div className={`${styles.statusBar} ${esito}`}>
            {statusLabel}
          </div>
        )}
        <div className={styles.grid3}>
          <MetricCard label={t.costoAttualeAnno} value={`${fmt(cCurr)} €`} sub={`${fmt(consumoAnnuo, 0)} ${t.kwhTotali} · ${t.quotaFissaEsclusa(fmt(quotaFissaAttuale, 0))}`} />
          <MetricCard label={t.costoPunAnno} value={`${fmt(cPun)} €`} sub={t.punConPerdite(fmt(PUN_RIFERIMENTO * (1 + FATTORE_PERDITE_BT), 4), fmt(FATTORE_PERDITE_BT * 100, 0))} />
          <MetricCard label={t.diffAnno} value={`${fmtSign(deltaAnno)} €`} sub={fmtSign(deltaAnno / 12) + ' € / mese'} highlight={esito} />
        </div>

        <div className={styles.barsSection}>
          <div className={styles.barsLegend}>
            {t.legend} <span className={styles.legendaAttuale}>■</span> {t.attuale} vs <span className={styles.legendaPun}>■</span> {t.pun}
          </div>
          <CompareBar label={t.kwhTotali} attualeCost={cCurr} punCost={cPun} />
        </div>

        <div className={styles.note}>{t.note}</div>

        {esempiPun.length === 0 && (
          <button className={styles.saveBtn} onClick={onSave}>
            {t.salva(monthLabel())}
          </button>
        )}
        </>
        )}
      </div>
    </div>
  )
}
