/**
 * Testi in inglese del questionario ESG: solo ciò che si mostra all'utente.
 * I valori salvati restano quelli italiani di esg-indicators.js (li usano lo score,
 * le regole di non applicabilità e il prompt del report): qui `options` ha le
 * etichette nello stesso ordine delle opzioni italiane.
 * Un test (esg-indicators.test.js) verifica che ogni indicatore abbia il suo testo.
 */
export const ESG_TESTI_EN = {
  E01: { question: 'Annual Scope 2 emissions (tCO₂)' },
  E02: { question: 'Total annual energy consumption (MWh)' },
  E03: { question: 'Share of energy from renewable sources' },
  E04: { question: 'Are you ISO 14001 certified (environmental management system)?' },
  E05: { question: 'Are you ISO 50001 certified (energy management system)?' },
  E06: { question: 'Do you have solar panels or take part in a renewable energy community?' },
  E07: { question: 'Reduction in energy consumption over the last 3 years' },
  E08: { question: 'Do you have a documented waste management policy?' },
  E09: { question: 'Share of waste recycled' },
  E10: { question: 'Annual water consumption (m³)' },
  E11: { question: 'Do you have Scope 1+2 emission reduction targets for 2030?' },
  E12: { question: 'Do you have an electric or hybrid company fleet?', options: ['none', 'partial', 'majority', 'all'] },
  E13: { question: 'Have you carried out an energy audit in the last three years?' },
  E14: { question: 'Have you purchased Guarantees of Origin (GO) for green energy?' },
  E15: { question: 'Annual investment in the ecological transition (€)' },
  S01: { question: 'Total number of employees' },
  S02: { question: 'Share of women in management positions' },
  S03: { question: 'Annual employee turnover rate' },
  S04: { question: 'Average training hours per employee per year', unit: 'hours' },
  S05: { question: 'Do you have a corporate welfare plan?' },
  S06: { question: 'Are you UNI/PdR 125 certified (gender equality)?' },
  S07: { question: 'Are you SA8000 certified (social responsibility)?' },
  S08: { question: 'Number of workplace injuries in the last year' },
  S09: { question: 'Average gender pay gap' },
  S10: { question: 'Do you have smart working or flexible work policies?' },
  S11: { question: 'Social responsibility initiatives in the local community', options: ['none', '1-2 initiatives', '3-5 initiatives', 'more than 5'] },
  S12: { question: 'Do you assess suppliers on ESG criteria?' },
  S13: { question: 'Annual investment in employee training (€)' },
  G00: { question: 'Management body', options: ['sole director', 'board of directors'] },
  G01: { question: 'Do you have a documented and shared Code of Ethics?' },
  G02: { question: 'Have you adopted a 231 Model (Legislative Decree 231/2001)?' },
  G03: { question: 'Do you have an active Supervisory Body?' },
  G04: { question: 'Share of women on the board' },
  G05: { question: 'Are you ISO 27001 certified (information security)?' },
  G06: { question: 'Do you have a whistleblowing policy compliant with Legislative Decree 24/2023?' },
  G07: { question: 'Do you have a documented anti-corruption policy?' },
  G08: { question: 'Number of independent board members' },
  G09: { question: 'Do you publish an annual sustainability or ESG report?' },
  G10: { question: 'Do you have a formal Risk Management function?' },
  G11: { question: 'Do you have a sustainability committee or manager?' },
  G12: { question: 'Have you faced sanctions or proceedings in the last 3 years?' },
}

/** Testi da mostrare per un indicatore nella lingua scelta. */
export function testiIndicatore(ind, lang) {
  const en = lang === 'en' ? ESG_TESTI_EN[ind.id] : null
  return {
    question: en?.question ?? ind.question,
    unit: en?.unit ?? ind.unit,
    etichettaOpzione: (opt) => en?.options?.[ind.options.indexOf(opt)] ?? opt,
  }
}
