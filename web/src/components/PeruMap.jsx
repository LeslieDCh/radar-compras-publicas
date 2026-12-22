import { useMemo, useState } from 'react'
import { geoMercator, geoPath } from 'd3-geo'
import { useJSON, REGION_LABEL } from '../lib/data.js'
import { soles, pct } from '../lib/format.js'

const W = 420
const H = 560

// Escala de color suave: de lavanda claro a coral intenso según el monto.
const PALETA = ['#F3EEFB', '#E7DCF8', '#D9C4F3', '#E6B3E0', '#F29BB8', '#F27D8F', '#E65A6A']

export default function PeruMap({ datos, seleccion, onSelect, metrica = 'monto', compacto }) {
  const { data: geo } = useJSON('peru')
  const [hover, setHover] = useState(null)

  const { paths, porRegion } = useMemo(() => {
    if (!geo) return { paths: [], porRegion: {} }
    const proj = geoMercator().fitSize([W, H], geo)
    const path = geoPath(proj)
    const porRegion = Object.fromEntries(datos.map((d) => [d.region, d]))
    return {
      porRegion,
      paths: geo.features.map((f) => ({ id: f.properties.NOMBDEP, d: path(f), c: path.centroid(f) })),
    }
  }, [geo, datos])

  const valores = datos.map((d) => d[metrica])
  // Escala logarítmica: Lima concentra tanto que una escala lineal apagaría el resto.
  const lmin = Math.log10(Math.max(1e-9, Math.min(...valores)))
  const lmax = Math.log10(Math.max(...valores))
  const color = (v) => {
    if (v == null) return '#EEE'
    const k = lmax === lmin ? 1 : (Math.log10(Math.max(1e-9, v)) - lmin) / (lmax - lmin)
    return PALETA[Math.min(PALETA.length - 1, Math.floor(k * PALETA.length))]
  }

  const h = hover && porRegion[hover]
  return (
    <div className={`peru-map ${compacto ? 'compacto' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Mapa del Perú por regiones">
        <defs>
          <linearGradient id="selGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8B7CF6" />
            <stop offset="0.5" stopColor="#F0679A" />
            <stop offset="1" stopColor="#FF9F6B" />
          </linearGradient>
          <filter id="mapShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#5B3FD0" floodOpacity="0.18" />
          </filter>
        </defs>
        <g filter="url(#mapShadow)">
          {paths.map((p) => {
            const sel = seleccion === p.id
            return (
              <path key={p.id} d={p.d}
                className={`region ${sel ? 'sel' : ''} ${seleccion && seleccion !== 'PERU' && !sel ? 'dim' : ''}`}
                fill={sel ? 'url(#selGrad)' : color(porRegion[p.id]?.[metrica])}
                onMouseEnter={() => setHover(p.id)} onMouseLeave={() => setHover(null)}
                onClick={() => onSelect(sel ? 'PERU' : p.id)}
                tabIndex={0} role="button" aria-label={REGION_LABEL(p.id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(sel ? 'PERU' : p.id)}>
                <title>{REGION_LABEL(p.id)}</title>
              </path>
            )
          })}
        </g>
      </svg>
      {h && (
        <div className="map-tip">
          <strong>{REGION_LABEL(hover)}</strong>
          <span>{soles(h.monto)}</span>
          <span>{h.procesos.toLocaleString('es-PE')} procesos · {pct(h.sin_concurso)} sin concurso</span>
        </div>
      )}
      <div className="map-scale">
        <span>Menos</span>
        {PALETA.map((c) => <i key={c} style={{ background: c }} />)}
        <span>Más</span>
      </div>
    </div>
  )
}
