import { useState } from 'react'
import { Card, Segmented, Progress, RoundBtn } from '../components/ui.jsx'
import PeruMap from '../components/PeruMap.jsx'
import { soles, num, pct } from '../lib/format.js'
import { REGION_LABEL } from '../lib/data.js'

export default function Regiones({ resumen, region, setRegion, go }) {
  const [metrica, setMetrica] = useState('monto')
  const mapa = resumen.mapa
  const orden = [...mapa].sort((a, b) => b[metrica] - a[metrica])
  const max = orden[0]?.[metrica] || 1
  const sel = region !== 'PERU' ? mapa.find((m) => m.region === region) : null
  const v = resumen.vistas[region]
  const total = mapa.reduce((a, m) => a + m.monto, 0)
  const lima = mapa.find((m) => m.region === 'LIMA')

  return (
    <div className="grid-regiones">
      <Card className="map-card" title="Haz clic en una región"
        actions={<Segmented small options={[{ value: 'monto', label: 'Monto' }, { value: 'sin_concurso', label: '% sin concurso' }]} value={metrica} onChange={setMetrica} />}>
        <PeruMap datos={mapa} seleccion={region} onSelect={setRegion} metrica={metrica} />
        <p className="note">El color usa escala logarítmica: Lima concentra tanto que, en escala lineal, el resto del país se vería igual.</p>
      </Card>

      <div className="col-right">
        <div className="iri-card big">
          <div className="iri-top"><span>{sel ? 'Región seleccionada' : 'Todo el país'}</span><span className="iri-brand">{sel ? REGION_LABEL(region).toUpperCase() : 'PERÚ'}</span></div>
          <span className="iri-label">Adjudicado 2024–2025</span>
          <div className="iri-value">{soles(sel ? sel.monto : total, { corto: true })}</div>
          <div className="iri-bottom">
            <span>{num(sel ? sel.procesos : v.kpi.procesos)} procesos</span>
            <span>{pct(sel ? sel.monto / total : 1)} del total</span>
          </div>
        </div>
        {sel ? (
          <div className="region-actions">
            <button className="pill-dark" onClick={() => go('resumen')}>Ver su resumen</button>
            <button className="pill-outline" onClick={() => go('entidades')}>Sus entidades</button>
            <button className="pill-outline" onClick={() => setRegion('PERU')}>Quitar filtro</button>
          </div>
        ) : (
          <p className="note pad">Lima reúne el {pct(lima.monto / total, 0)} del monto porque allí tienen sede los ministerios y programas nacionales, aunque ejecuten obras en todo el país.</p>
        )}

        <Card title={metrica === 'monto' ? 'Ranking por monto' : 'Ranking por % sin concurso'} className="ranking-card"
          actions={<RoundBtn icon="filter" label="Cambiar métrica" onClick={() => setMetrica(metrica === 'monto' ? 'sin_concurso' : 'monto')} />}>
          <ol className="ranking">
            {orden.map((m, i) => (
              <li key={m.region} className={m.region === region ? 'on' : ''}>
                <button onClick={() => setRegion(m.region === region ? 'PERU' : m.region)}>
                  <span className="rk">{i + 1}</span>
                  <span className="rn">{REGION_LABEL(m.region)}</span>
                  <span className="rv">{metrica === 'monto' ? soles(m.monto, { corto: true }) : pct(m.sin_concurso)}</span>
                  <Progress value={m[metrica] / max} tone={m.region === region ? 'iri' : i < 3 ? 'red' : 'blue'} height={5} label={REGION_LABEL(m.region)} />
                </button>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  )
}
