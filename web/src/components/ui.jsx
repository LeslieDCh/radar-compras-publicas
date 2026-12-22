import { useState } from 'react'
import Icon from './Icon.jsx'
import { iniciales, MESES, soles, pct } from '../lib/format.js'

export function Card({ title, actions, children, className = '', style }) {
  return (
    <section className={`card ${className}`} style={style}>
      {(title || actions) && (
        <header className="card-head">
          {title && <h3>{title}</h3>}
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

export function RoundBtn({ icon, label, onClick, dark, badge }) {
  return (
    <button className={`round-btn ${dark ? 'dark' : ''}`} onClick={onClick} aria-label={label} title={label}>
      <Icon name={icon} size={17} />
      {badge != null && <span className="badge">{badge}</span>}
    </button>
  )
}

// Píldoras segmentadas (General / Expenses / Income en la referencia).
export function Segmented({ options, value, onChange, glass, small }) {
  return (
    <div className={`segmented ${glass ? 'glass' : ''} ${small ? 'small' : ''}`} role="tablist">
      {options.map((o) => {
        const v = typeof o === 'object' ? o.value : o
        const l = typeof o === 'object' ? o.label : o
        return (
          <button key={v} role="tab" aria-selected={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
            {l}
          </button>
        )
      })}
    </div>
  )
}

// Figura iridiscente "3D" hecha solo con CSS (capas de degradados que se mueven).
export function Blob({ size = 230, className = '' }) {
  return (
    <div className={`blob ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      <div className="blob-a" />
      <div className="blob-b" />
      <div className="blob-c" />
      <div className="blob-ring" />
      <div className="blob-shine" />
    </div>
  )
}

export function Progress({ value, tone = 'iri', height = 10, label }) {
  return (
    <div className="progress" style={{ height }} role="meter" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={`progress-fill ${tone}`} style={{ width: `${Math.max(1.5, Math.min(100, value * 100))}%` }} />
    </div>
  )
}

const AV_COLORS = [
  ['#FFE1D6', '#C2410C'], ['#E6E0FF', '#5B3FD0'], ['#D9ECFF', '#1D5FA8'], ['#FFE0EA', '#B4234C'],
  ['#FFF1CC', '#9A6B00'], ['#DDF5EA', '#127A4B'], ['#EDE7F6', '#6B3FA0'], ['#FDE2E2', '#B91C1C'],
]
export function Avatar({ name, i = 0, size = 38, anon }) {
  const [bg, fg] = AV_COLORS[i % AV_COLORS.length]
  return (
    <span className="avatar" style={{ width: size, height: size, background: anon ? '#EEEEF2' : bg, color: anon ? '#8A8A99' : fg, fontSize: size * 0.36 }} title={name}>
      {anon ? <Icon name="info" size={size * 0.45} /> : iniciales(name)}
    </span>
  )
}

// Barras agrupadas por mes, como el gráfico de la tarjeta "Balance".
export function MonthlyBars({ serie, series, height = 190, fmt = (v) => soles(v, { corto: true }) }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...serie.flatMap((m) => series.map((s) => m[s.key] || 0)))
  const ticks = [max, max / 2, 0]
  return (
    <div className="mbars">
      <div className="mbars-plot" style={{ height }}>
        <div className="mbars-grid">
          {ticks.map((t, i) => (
            <div key={i} className="mbars-tick"><span>{t === 0 ? '0' : fmt(t).replace('S/ ', '')}</span></div>
          ))}
        </div>
        <div className="mbars-cols">
          {serie.map((m, i) => (
            <div key={i} className={`mbars-col ${hover === i ? 'hover' : ''}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <div className="mbars-group">
                {series.map((s, j) => (
                  <div key={s.key} className={`mbar ${s.className}`}
                    style={{ height: `${((m[s.key] || 0) / max) * 100}%`, animationDelay: `${i * 35 + j * 60}ms` }} />
                ))}
              </div>
              <span className="mbars-label">{MESES[m.mes - 1]}</span>
              {hover === i && (
                <div className="tooltip">
                  <strong>{MESES[m.mes - 1]} {m.anio}</strong>
                  {series.map((s) => (
                    <span key={s.key}><i className={`dot ${s.className}`} />{s.label}: {fmt(m[s.key] || 0)}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="legend">
        {series.map((s) => (
          <span key={s.key}><i className={`dot ${s.className}`} />{s.label}</span>
        ))}
      </div>
    </div>
  )
}

// Dona con segmentos de degradado y espacio entre ellos.
export function Donut({ items, size = 150, stroke = 20, center, sub, colors }) {
  const r = (size - stroke) / 2
  const C = 2 * Math.PI * r
  const total = items.reduce((a, b) => a + b.value, 0) || 1
  const gap = items.length > 1 ? 4 : 0
  let acc = 0
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          {colors.map((c, i) => (
            <linearGradient key={i} id={`dg${i}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={c[0]} />
              <stop offset="1" stopColor={c[1]} />
            </linearGradient>
          ))}
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F1F1F4" strokeWidth={stroke} />
        {items.map((it, i) => {
          const len = Math.max(0, (it.value / total) * C - gap)
          const el = (
            <circle key={it.label} className="donut-seg" cx={size / 2} cy={size / 2} r={r} fill="none"
              stroke={`url(#dg${i % colors.length})`} strokeWidth={stroke} strokeLinecap="round"
              strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc}
              transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ animationDelay: `${i * 120}ms` }}>
              <title>{it.label}: {pct(it.value / total)}</title>
            </circle>
          )
          acc += (it.value / total) * C
          return el
        })}
      </svg>
      <div className="donut-center">
        {sub && <span>{sub}</span>}
        <strong>{center}</strong>
      </div>
    </div>
  )
}

export function Delta({ actual, anterior }) {
  if (!anterior) return null
  const d = actual / anterior - 1
  const sube = d >= 0
  return (
    <span className={`delta ${sube ? 'up' : 'down'}`} title="Variación 2025 frente a 2024">
      <Icon name={sube ? 'arrowUp' : 'arrowDown'} size={13} />
      {pct(Math.abs(d))}
    </span>
  )
}
