import { useMemo, useState } from 'react'
import { fmt, dataIt } from '../utils/calc'
import { PUN_RIFERIMENTO, PUN_MESE, PUN_FONTE, PUN_FONTE_URL } from '../data/riferimenti'
import { useCatalogoOfferte } from '../hooks/useCatalogoOfferte'
import { catalogoDaAggiornare, classificaOfferte, confrontoContrattoAttuale, etichettaOfferta, giorniDalCatalogo, notaPotenza, oggiIso, punDiPareggio } from '../domain/offerte'
import { FATTORE_PERDITE_BT, confrontoOfferteApplicabile, statoTipoCliente } from '../domain/energia'
import { campiDaInserire, campiDiEsempio } from '../domain/stato-calcolatore'
import GreenBadge from './GreenBadge'
import PremiumVerde from './PremiumVerde'
import styles from './CompareTab.module.css'

const PORTALE_URL = 'https://www.ilportaleofferte.it'
const TIPI = ['tutte', 'fissa', 'indicizzata']

function StrategyBox({ label, offerta, t }) {
  return (
    <div className={styles.strategyBox}>
      <div className={styles.strategyLabel}>{label}</div>
      <div className={styles.strategyName}>{etichettaOfferta(offerta, t.spreadNonIndicato)}</div>
      <div className={styles.strategyPrice}>{fmt(offerta.costoAnnuo)} {t.perYear}</div>
    </div>
  )
}

/** Come si calcola il prezzo dell'energia di questa offerta, con i numeri. */
function formulaPrezzo(o, t) {
  const fattore = fmt(1 + FATTORE_PERDITE_BT, 2)
  if (o.tipo === 'fissa') return t.prezzoFisso(fmt(o.prezzoEnergia, 4))
  if (o.formula === 'placet') return t.prezzoPlacet(fmt(o.prezzoEnergia, 4), fattore)
  return t.prezzoIndicizzato(fmt(o.prezzoEnergia, 4), fattore)
}

function noteOfferta(o, potenzaImpegnata, t) {
  const note = []
  const potenza = notaPotenza(o, potenzaImpegnata)
  if (potenza) note.push(t.notaPotenza(potenza.min && fmt(potenza.min, 1), potenza.max && fmt(potenza.max, 1)))
  if (o.conSconti) note.push(t.notaSconti)
  if (o.dispacciamentoProprio) note.push(t.notaDispacciamento(fmt(o.dispacciamentoProprio, 4)))
  if (o.fasce === 'trioraria') note.push(t.notaFasce)
  note.push(t.validaFino(dataIt(o.validaFino)))
  return note
}

function RigaOfferta({ r, posizione, maxCost, potenzaImpegnata, t, lang }) {
  const [aperta, setAperta] = useState(false)
  const isBest = posizione === 0
  const pct = Math.round((r.costoAnnuo / maxCost) * 100)
  return (
    <div className={`${styles.resultRow} ${isBest ? styles.bestRow : ''}`}>
      <div className={styles.rank} style={{ color: isBest ? 'var(--amber)' : 'var(--text3)' }}>
        {isBest ? '★' : `${posizione + 1}`}
      </div>
      <div className={styles.rMain}>
        <div className={styles.rNameRow}>
          <span className={styles.rName}>{etichettaOfferta(r, t.spreadNonIndicato)}</span>
          {isBest && <span className={styles.bestBadge}>{t.migliore}</span>}
        </div>
        <div className={styles.rMeta}>
          <span className={`${styles.badgeTipo} ${r.tipo === 'fissa' ? styles.badgeFissa : styles.badgeIndicizzata}`}>
            {r.tipo === 'fissa' ? t.fisso : t.indicizzato}
          </span>
          {r.formula === 'placet' && (
            <span className={`${styles.badgeTipo} ${styles.badgePlacet}`} title={t.placetTitle}>PLACET</span>
          )}
          <span className={styles.rDurata}>{r.durataMesi ? t.durataMesi(r.durataMesi) : t.senzaVincolo}</span>
          <span className={styles.rQuota}>{t.quotaFissa}: {fmt(r.quotaFissaAnnua, 0)} €/anno</span>
        </div>
        <div className={styles.rPrezzo}>
          {formulaPrezzo(r, t)}
          {r.componentiEnergia && (
            <> · {t.componenti(r.componentiEnergia.map((c) => `${c.nome} ${fmt(c.prezzo, 4)}`).join(', '))}</>
          )}
        </div>
        {r.altriNomi.length > 0 && (
          <div className={styles.altriNomi}>
            {t.disponibileAncheCome}:{' '}
            {r.altriNomi.map((a, i) => (
              <span key={a.id}>
                {i > 0 && ', '}
                {a.url && a.url !== r.url
                  ? <a href={a.url} target="_blank" rel="noopener noreferrer" className={styles.rLink}>{a.nome}</a>
                  : a.nome}
              </span>
            ))}
          </div>
        )}
        <ul className={styles.rNote}>
          {noteOfferta(r, potenzaImpegnata, t).map((nota) => <li key={nota}>{nota}</li>)}
        </ul>
        <GreenBadge green={r.verde} lang={lang} />
      </div>
      <div className={styles.rNums}>
        <span className={styles.rMonth}>{fmt(r.costoAnnuo)} €/anno</span>
        <span className={styles.rYear}>~{fmt(r.costoAnnuo / 12)} €/mese</span>
        {r.url && (
          <a href={r.url} target="_blank" rel="noopener noreferrer" className={styles.rLink}>
            {t.attiva}
          </a>
        )}
      </div>
      <div className={styles.rBar}>
        <div className={styles.rTrack}>
          <div
            className={styles.rFill}
            style={{
              width: `${pct}%`,
              background: isBest ? 'var(--green)' : r.verde ? 'rgba(46,204,113,0.3)' : 'var(--border2)',
            }}
          />
        </div>
      </div>
      {r.varianti.length > 0 && (
        <div className={styles.varianti}>
          <button type="button" className={styles.variantiBtn} aria-expanded={aperta} onClick={() => setAperta((a) => !a)}>
            {aperta ? t.nascondiVarianti : t.altreVarianti(r.varianti.length)}
          </button>
          {aperta && (
            <ul className={styles.variantiList}>
              {r.varianti.map((v) => (
                <li key={v.id}>
                  {fmt(v.costoAnnuo)} €/anno · {formulaPrezzo(v, t)}{v.spreadNonIndicato && ` (${t.spreadNonIndicato})`} · {t.quotaFissa} {fmt(v.quotaFissaAnnua, 0)} €
                  {v.url && <> · <a href={v.url} target="_blank" rel="noopener noreferrer" className={styles.rLink}>{t.attiva}</a></>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export default function CompareTab({ inputs, t, tPremium, lang = 'it' }) {
  const [soloVerde, setSoloVerde] = useState(false)
  const [tipo, setTipo] = useState('tutte')
  const { catalogo, errore } = useCatalogoOfferte()
  const { consumoAnnuo, potenzaImpegnata } = inputs

  const classifica = useMemo(() => catalogo && classificaOfferte(catalogo.offerte, {
    consumoAnnuo, potenzaImpegnata, oggi: oggiIso(), pun: PUN_RIFERIMENTO, soloVerde, tipo,
  }), [catalogo, consumoAnnuo, potenzaImpegnata, soloVerde, tipo])

  const mostrate = classifica?.mostrate ?? []
  // Stesso confronto dell'avviso contratto: migliore offerta valida, senza filtri
  const contratto = classifica && confrontoContrattoAttuale(inputs, classifica.migliore)
  const mancanti = campiDaInserire(inputs, 'confrontoOfferte')
  const esempi = campiDiEsempio(inputs, 'confrontoOfferte')
  const maxCost = Math.max(...mostrate.map((r) => r.costoAnnuo), 0.01)

  const strategia = classifica?.migliorFissa && classifica?.migliorIndicizzata && {
    migliorFissa: classifica.migliorFissa,
    migliorIndicizzata: classifica.migliorIndicizzata,
    diff: Math.abs(classifica.migliorIndicizzata.costoAnnuo - classifica.migliorFissa.costoAnnuo),
    convieneIndicizzata: classifica.migliorIndicizzata.costoAnnuo < classifica.migliorFissa.costoAnnuo,
    pareggio: punDiPareggio(consumoAnnuo, classifica.migliorFissa, classifica.migliorIndicizzata),
  }

  return (
    <div className={styles.wrap}>
      {statoTipoCliente(inputs.tipoCliente) === 'domestico' && (
        <div className={styles.domesticoNote} role="note">{t.domesticoNote}</div>
      )}
      {statoTipoCliente(inputs.tipoCliente) === 'non_verificato' && (
        <div className={styles.domesticoNote} role="note">{t.tipoNonVerificatoNote}</div>
      )}
      <div className={styles.sourceBanner}>
        {catalogo && (
          <>
            {t.offerteDel(dataIt(catalogo.fonte.dataImportazione))}{' '}
            (<a href={PORTALE_URL} target="_blank" rel="noopener noreferrer">{t.fontePortale}</a>)
            {' · '}
          </>
        )}
        {t.punDel(PUN_MESE)}{' '}
        (<a href={PUN_FONTE_URL} target="_blank" rel="noopener noreferrer">GME</a>)
      </div>

      {catalogo && catalogoDaAggiornare(catalogo.fonte.dataImportazione, oggiIso()) && (
        <p className={styles.avvisoCatalogo}>
          {t.catalogoVecchio(dataIt(catalogo.fonte.dataImportazione), giorniDalCatalogo(catalogo.fonte.dataImportazione, oggiIso()))}
        </p>
      )}

      <div className={styles.left}>
        <div className={styles.card}>
          <div className={styles.cardTitle}>{t.filtri}</div>
          <button
            type="button"
            className={`${styles.filterBtn} ${soloVerde ? styles.filterActive : ''}`}
            aria-pressed={soloVerde}
            onClick={() => setSoloVerde((p) => !p)}
          >
            {soloVerde ? '✓' : '○'} {t.soloVerde}
          </button>
          <div className={styles.tipoGroup} role="group" aria-label={t.filtroTipo}>
            {TIPI.map((v) => (
              <button
                key={v}
                type="button"
                className={`${styles.filterBtn} ${tipo === v ? styles.filterActive : ''}`}
                aria-pressed={tipo === v}
                onClick={() => setTipo(v)}
              >
                {t.tipoFiltro[v]}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.card}>
          <div className={styles.cardTitle}>{t.punRef}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 12, color: 'var(--text3)', fontFamily: 'DM Mono, monospace' }}>PUN</span>
              <span style={{ fontSize: 22, fontWeight: 800, fontFamily: 'DM Mono, monospace', color: 'var(--amber)' }}>{fmt(PUN_RIFERIMENTO, 4)} €/kWh</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text3)', fontFamily: 'DM Mono, monospace', borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 4 }}>
              {t.punMese(PUN_MESE)} · {t.fonte} <a href={PUN_FONTE_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--amber)', textDecoration: 'none' }}>{PUN_FONTE}</a>
            </div>
          </div>
        </div>

        {contratto && (
          <div className={styles.summaryCard}>
            <div className={styles.cardTitle}>{t.risparmio}</div>
            {!confrontoOfferteApplicabile(inputs.tipoCliente) ? (
              <div className={styles.bigSub}>{t.risparmioNonApplicabile}</div>
            ) : mancanti.length > 0 ? (
              <div className={styles.bigSub}>{t.risparmioDaInserire(mancanti.map((c) => t.nomiCampi[c]).join(', '))}</div>
            ) : esempi.length > 0 ? (
              <div className={styles.bigSub}>{t.risparmioEsempio(esempi.map((c) => t.nomiCampi[c]).join(', '))}</div>
            ) : contratto.risparmioAnno > 0 ? (
              <>
                <div className={styles.bigNum} style={{ color: 'var(--green)' }}>
                  +{fmt(contratto.risparmioAnno)} €/anno
                </div>
                <div className={styles.bigSub}>
                  {t.risparmioRispettoAttuale(etichettaOfferta(classifica.migliore, t.spreadNonIndicato), fmt(contratto.costoAttuale))}
                </div>
              </>
            ) : (
              <div className={styles.bigSub}>{t.nessunRisparmio(fmt(-contratto.risparmioAnno))}</div>
            )}
          </div>
        )}

        {classifica && <PremiumVerde inputs={inputs} valide={classifica.valide} t={tPremium} />}
      </div>

      <div className={styles.right}>
        {strategia && (
          <div className={styles.strategyCard}>
            <div className={styles.cardTitle}>{t.strategyTitle}</div>
            <div className={styles.strategyGrid}>
              <StrategyBox label={t.strategyFissa} offerta={strategia.migliorFissa} t={t} />
              <StrategyBox label={t.strategyIndicizzata} offerta={strategia.migliorIndicizzata} t={t} />
            </div>
            <div className={styles.strategyVerdict}>
              {strategia.convieneIndicizzata
                ? t.strategyVerdictIndicizzata(etichettaOfferta(strategia.migliorIndicizzata, t.spreadNonIndicato), etichettaOfferta(strategia.migliorFissa, t.spreadNonIndicato), fmt(strategia.diff))
                : t.strategyVerdictFissa(etichettaOfferta(strategia.migliorFissa, t.spreadNonIndicato), etichettaOfferta(strategia.migliorIndicizzata, t.spreadNonIndicato), fmt(strategia.diff))
              }
            </div>
            {strategia.pareggio !== null && (
              <div className={styles.pareggio}>
                <div className={styles.pareggioRiga}>
                  <span>{t.punPareggioLabel}</span>
                  <strong>{strategia.pareggio > 0 ? `${fmt(strategia.pareggio, 4)} €/kWh` : '—'}</strong>
                </div>
                <div className={styles.pareggioRiga}>
                  <span>{t.punRiferimentoMese(PUN_MESE)}</span>
                  <strong>{fmt(PUN_RIFERIMENTO, 4)} €/kWh</strong>
                </div>
                <p className={styles.pareggioFrase}>
                  {strategia.pareggio > 0
                    ? t.punPareggioFrase(fmt(strategia.pareggio, 4), fmt(strategia.pareggio * 1000, 0))
                    : t.punPareggioMai}
                </p>
              </div>
            )}
            <div className={styles.rNote}>{t.strategyNota(classifica.valide.length)}</div>
          </div>
        )}

        <div className={styles.card}>
          <div className={styles.cardTitle}>
            {classifica ? t.title(mostrate.length, classifica.righeFiltrate) : t.titleCaricamento}
          </div>
          {errore ? (
            <p className={styles.stato} role="alert">{t.erroreCatalogo}</p>
          ) : !classifica ? (
            <p className={styles.stato} role="status">{t.caricamento}</p>
          ) : mostrate.length === 0 ? (
            <p className={styles.stato}>{t.nessuna}</p>
          ) : (
            <div className={styles.tableWrap}>
              {mostrate.map((r, i) => (
                <RigaOfferta key={r.id} r={r} posizione={i} maxCost={maxCost} potenzaImpegnata={potenzaImpegnata} t={t} lang={lang} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
