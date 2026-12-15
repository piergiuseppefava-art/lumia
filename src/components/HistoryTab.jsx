import { useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { fmt, fmtSign } from '../utils/calc'
import { riepilogoStorico, voceConfrontabile } from '../domain/storico'
import ConfirmModal from './ConfirmModal'
import styles from './HistoryTab.module.css'

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className={styles.tooltip}>
      <div className={styles.ttLabel}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className={styles.ttItem} style={{ color: p.color }}>
          {p.name}: {fmt(p.value)} €
        </div>
      ))}
    </div>
  )
}

export default function HistoryTab({ history, onClear, t }) {
  const [confirmClear, setConfirmClear] = useState(false)

  if (!history.length) {
    return (
      <div className={styles.empty}>
        <div className={styles.emptyIcon}>📊</div>
        <div className={styles.emptyTitle}>{t.empty}</div>
        <div className={styles.emptySub}>{t.emptySub}</div>
      </div>
    )
  }

  // Ogni voce è una stima annua: si mostra l'ultima e l'andamento, mai la somma
  const { ultima, andamento, variazione, nonConfrontabili } = riepilogoStorico(history)
  // Differenza positiva = si paga l'energia più del PUN (rosso); negativa = meno (verde)
  // Differenza in €: sotto 50 centesimi è neutra, in più rossa, in meno verde
  const colore = (d) => (Math.abs(d) < 0.5 ? styles.diffZero : d > 0 ? styles.diffSu : styles.diffGiu)

  return (
    <div className={styles.wrap}>
      {ultima && (
        <div className={styles.topRow}>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>{t.ultima}</div>
            <div className={`${styles.statVal} ${colore(ultima.differenza)}`}>
              {fmtSign(ultima.differenza)} €
            </div>
            <div className={styles.statSub}>{t.ultimaSub(ultima.label)}</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>{t.variazione}</div>
            <div className={`${styles.statVal} ${variazione === null ? '' : colore(variazione)}`}>
              {variazione === null ? '—' : `${fmtSign(variazione)} €`}
            </div>
            <div className={styles.statSub}>{variazione === null ? t.variazioneNd : t.variazioneSub}</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>{t.consumo}</div>
            <div className={styles.statVal}>{fmt(ultima.consumoAnnuo, 0)}</div>
            <div className={styles.statSub}>{t.consumoSub}</div>
          </div>
        </div>
      )}

      <p className={styles.note}>{t.unoPerPeriodo}</p>
      {nonConfrontabili > 0 && <p className={styles.note} role="note">{t.nonConfrontabili(nonConfrontabili)}</p>}

      {andamento.length > 0 && (
      <div className={styles.chartCard}>
        <div className={styles.cardTitle}>{t.chartTitle}</div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={andamento} barCategoryGap="30%">
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#848484', fontFamily: 'DM Mono, monospace' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#848484', fontFamily: 'DM Mono, monospace' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}€`} />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
            <Legend formatter={(v) => <span className={styles.legendItem}>{v}</span>} />
            <Bar dataKey="costoEnergiaAttuale" name={t.attuale} fill="#4a9eff" radius={[3, 3, 0, 0]} />
            <Bar dataKey="costoEnergiaPun" name={t.pun} fill="#2ecc71" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      )}

      {/* Sul telefono la tabella scorre in orizzontale: regione con nome, raggiungibile con Tab */}
      <div className={styles.tableCard} role="region" aria-labelledby="storico-tabella" tabIndex={0}>
        <div id="storico-tabella" className={styles.cardTitle}>{t.tableTitle}</div>
        <div className={styles.tableHead}>
          <span>{t.mese}</span><span>{t.kwh}</span><span>{t.attuale}</span><span>{t.pun}</span><span>{t.diff}</span>
        </div>
        {history.map((h) => {
          if (!voceConfrontabile(h)) {
            return (
              <div key={h.id} className={`${styles.tableRow} ${styles.rowLegacy}`}>
                <span className={styles.tMonth}>{h.label}</span>
                <span className={styles.tNum}>{fmt(h.consumoAnnuo, 0)}</span>
                <span className={styles.tNum}>—</span>
                <span className={styles.tNum}>—</span>
                <span className={styles.tNum}>{t.calcoloPrecedente}</span>
              </div>
            )
          }
          return (
            <div key={h.id} className={styles.tableRow}>
              <span className={styles.tMonth}>{h.label}</span>
              <span className={styles.tNum}>{fmt(h.consumoAnnuo, 0)}</span>
              <span className={styles.tNum}>{fmt(h.costoEnergiaAttuale)} €</span>
              <span className={styles.tNum}>{fmt(h.costoEnergiaPun)} €</span>
              <span className={`${styles.tNum} ${colore(h.differenza)}`}>
                {fmtSign(h.differenza)} €
              </span>
            </div>
          )
        })}
      </div>

      <div className={styles.clearWrap}>
        <button className={styles.clearBtn} onClick={() => setConfirmClear(true)}>
          {t.cancella}
        </button>
      </div>

      <ConfirmModal
        isOpen={confirmClear}
        message={t.conferma}
        onConfirm={() => { setConfirmClear(false); onClear() }}
        onCancel={() => setConfirmClear(false)}
        confirmLabel={t.cancella}
        cancelLabel={t.annulla}
      />
    </div>
  )
}
