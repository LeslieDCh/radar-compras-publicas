// Formatos en español del Perú: "S/ 167,5 mil mill.", "45,9 %".
const nf = (d) => new Intl.NumberFormat('es-PE', { minimumFractionDigits: d, maximumFractionDigits: d })

export function soles(v, { corto = false } = {}) {
  if (v == null || isNaN(v)) return '—'
  const a = Math.abs(v)
  if (a >= 1e9) return `S/ ${nf(1).format(v / 1e9)} ${corto ? 'mil M' : 'mil millones'}`
  if (a >= 1e6) return `S/ ${nf(1).format(v / 1e6)} ${corto ? 'M' : 'millones'}`
  if (a >= 1e3) return `S/ ${nf(0).format(v / 1e3)} mil`
  return `S/ ${nf(0).format(v)}`
}

// Solo el número, para cifras gigantes con su unidad aparte.
export function solesPartes(v) {
  const a = Math.abs(v)
  if (a >= 1e9) return { n: nf(1).format(v / 1e9), u: 'mil millones' }
  if (a >= 1e6) return { n: nf(1).format(v / 1e6), u: 'millones' }
  return { n: nf(0).format(v / 1e3), u: 'mil' }
}

export const num = (v) => (v == null ? '—' : nf(0).format(v))
export const pct = (v, d = 1) => (v == null ? '—' : `${nf(d).format(v * 100)} %`)

export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic']

const MAYUS = new Set(['SAC', 'SA', 'EIRL', 'SRL', 'SAA', 'MTC', 'PNP', 'SIS', 'ESSALUD', 'II', 'III', 'IV', 'UGEL', 'PNSU', 'ANIN', 'SEDAPAL', 'OEFA', 'FISSAL', 'INPE', 'SUNAT', 'ONP', 'MINSA', 'MINEDU', 'PRONIS', 'PRONIED', 'FAP', 'DIRESA', 'GR', 'EPS', 'SENASA', 'INEN', 'CENARES', 'PCM', 'UNMSM', 'UNI', 'RENIEC', 'ONPE', 'JNE', 'INVERMET', 'SAC.', 'EP', 'IREN', 'CENEPRED', 'INDECI', 'OSCE', 'OECE'])
const MINUS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'en', 'para', 'por', 'el', 'a', 'al'])

// "MTC-PROYECTO ESPECIAL DE ... (PROVIAS NACIONAL)" -> "MTC-Proyecto Especial de ... (Provias Nacional)"
export function titulo(s) {
  if (!s) return 'Sin dato'
  let i = 0
  return s.replace(/\s+/g, ' ').trim().replace(/[\p{L}\p{N}.]+/gu, (w) => {
    const pos = i++
    const sinPunto = w.replace(/\./g, '').toUpperCase()
    if (MAYUS.has(sinPunto)) return w.toUpperCase()
    const l = w.toLowerCase()
    if (pos > 0 && MINUS.has(l)) return l
    return l.charAt(0).toUpperCase() + l.slice(1)
  })
}

export function iniciales(s) {
  if (!s) return '?'
  const p = s.replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter((w) => w.length > 2 && !MINUS.has(w.toLowerCase()))
  return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || s[0].toUpperCase()
}

// Normaliza para buscar sin tildes ni mayúsculas.
export const normal = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
