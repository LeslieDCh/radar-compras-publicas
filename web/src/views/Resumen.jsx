import { useMemo, useState } from 'react'
import { Card, Segmented, Blob, Progress, Avatar, MonthlyBars, Donut, Delta, RoundBtn } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import { soles, solesPartes, num, pct, titulo } from '../lib/format.js'
import { useContador, REGION_LABEL } from '../lib/data.js'

const CAT_COLORS = { Obras: ['#E8364F', '#B3122E'], Servicios: ['#FFB199', '#F26B5B'], Bienes: ['#C8DBF5', '#8FB4EA'], Otros: ['#E6E0FF', '#B9A8F5'] }

export default function Resumen({ v, region, go }) {
  const [anio, setAnio] = useState('Total')
  const [donaModo, setDonaModo] = useState('monto')

  const datosAnio = anio === 'Total' ? { monto: v.kpi.monto, procesos: v.kpi.procesos } : v.por_anio.find((a) => a.anio === anio) || { monto: 0, procesos: 0 }
  const a24 = v.por_anio.find((a) => a.anio === 2024)
  const a25 = v.por_anio.find((a) => a.anio === 2025)
  const contado = useContador(datosAnio.monto)
  const partes = solesPartes(contado || 0)

  const serie = useMemo(() => {
    const porMes = {}
    for (const s of v.serie) {
      if (anio === 'Total') {
        const k = s.mes
        porMes[k] ??= { anio: '2024 vs 2025', mes: s.mes }
        porMes[k][`y${s.anio}`] = (porMes[k][`y${s.anio}`] || 0) + s.monto
      } else if (s.anio === anio) {
        porMes[s.mes] ??= { anio, mes: s.mes }
        porMes[s.mes][s.categoria] = (porMes[s.mes][s.categoria] || 0) + s.monto
      }
    }
    return Array.from({ length: 12 }, (_, i) => porMes[i + 1] || { anio, mes: i + 1 })
  }, [v, anio])

  const series = anio === 'Total'
    ? [{ key: 'y2025', label: '2025', className: 'red' }, { key: 'y2024', label: '2024', className: 'blue' }]
    : [{ key: 'Obras', label: 'Obras', className: 'red' }, { key: 'Bienes', label: 'Bienes', className: 'blue' }, { key: 'Servicios', label: 'Servicios', className: 'coral' }]

  const sinConcurso = v.kpi.sin_concurso * v.kpi.monto
  const cats = v.categorias.filter((c) => c.categoria !== 'Otros')
  const totalDona = cats.reduce((a, c) => a + c[donaModo], 0)
  const c = v.concentracion
  const maxRubro = v.rubros[0]?.monto || 1
  const lugar = region === 'PERU' ? 'el Perú' : REGION_LABEL(region)

  return (
    <div className="grid-resumen">
      <Card className="hero-card" title="Lo adjudicado" actions={<RoundBtn icon="map" label="Ver mapa" onClick={() => go('regiones')} />}>
        <div className="hero-visual">
          <Blob size={250} />
          <Segmented glass options={['Total', 2024, 2025].map((o) => ({ value: o, label: String(o) }))} value={anio} onChange={setAnio} />
        </div>
        <div className="hero-glass">
          <p className="eyebrow">Adjudicado en {anio === 'Total' ? '2024 y 2025' : anio} · {lugar}</p>
          <div className="big-number"><span className="cur">S/</span>{partes.n}<span className="unit">{partes.u}</span></div>
          <div className="hero-subs">
            <div><span>Procesos</span><strong>{num(datosAnio.procesos)}</strong></div>
            <div>
              <span>{anio === 2025 ? 'Frente a 2024' : 'Entidades'}</span>
              <strong>{anio === 2025 ? <Delta actual={a25?.monto} anterior={a24?.monto} /> : num(v.kpi.entidades)}</strong>
            </div>
          </div>
          <MonthlyBars serie={serie} series={series} height={170} />
        </div>
      </Card>

      <Card title="Adjudicado sin concurso" actions={<RoundBtn icon="expand" label="Ver competencia" onClick={() => go('competencia')} />}>
        <div className="budget-row">
          <div><span>Sin concurso / total</span><strong>{soles(sinConcurso, { corto: true })} <em>/ {soles(v.kpi.monto, { corto: true })}</em></strong></div>
          <div className="right"><span>Proporción</span><strong>{pct(v.kpi.sin_concurso)}</strong></div>
        </div>
        <Progress value={v.kpi.sin_concurso} tone="iri" label="Proporción sin concurso" />
        <p className="note">Contratación directa, régimen especial y convenios: modalidades donde la ley permite no competir.</p>
      </Card>

      <Card className="donut-card" title="¿En qué se gasta?"
        actions={<Segmented small options={[{ value: 'monto', label: 'Monto' }, { value: 'procesos', label: 'Procesos' }]} value={donaModo} onChange={setDonaModo} />}>
        <div className="donut-wrap">
          <Donut size={168} stroke={22}
            items={cats.map((x) => ({ label: x.categoria, value: x[donaModo] }))}
            colors={cats.map((x) => CAT_COLORS[x.categoria])}
            sub={donaModo === 'monto' ? 'Obras' : 'Procesos'}
            center={donaModo === 'monto' ? pct((cats.find((x) => x.categoria === 'Obras')?.monto || 0) / totalDona, 0) : num(totalDona)} />
          <ul className="legend-list">
            {cats.map((x) => (
              <li key={x.categoria}>
                <i className="dot" style={{ background: `linear-gradient(135deg, ${CAT_COLORS[x.categoria][0]}, ${CAT_COLORS[x.categoria][1]})` }} />
                <span>{x.categoria}</span>
                <strong>{donaModo === 'monto' ? soles(x.monto, { corto: true }) : num(x.procesos)}</strong>
              </li>
            ))}
          </ul>
        </div>
        <p className="note">Las obras son pocos procesos, pero se llevan la mayor parte del dinero.</p>
      </Card>

      <Card className="rubros-card" title="Rubros con más gasto" actions={<RoundBtn icon="dots" label="Ver competencia por rubro" onClick={() => go('competencia')} />}>
        <ul className="rubros">
          {v.rubros.slice(0, 5).map((r, i) => (
            <li key={r.rubro}>
              <div className="rubro-top"><span>{r.rubro}</span><strong>{soles(r.monto, { corto: true })}</strong></div>
              <Progress value={r.monto / maxRubro} tone={i === 0 ? 'iri' : 'blue'} height={7} label={r.rubro} />
            </li>
          ))}
        </ul>
      </Card>

      <div className="col-right">
        <div className="card-stack">
          <div className="iri-card" role="group" aria-label="Concentración de proveedores">
            <div className="iri-top"><span>Concentración</span><span className="iri-brand">TOP 1 %</span></div>
            <span className="iri-label">Se llevó el</span>
            <div className="iri-value">{pct(c.top1pct)}</div>
            <div className="iri-bottom">
              <span>···· {num(c.top_n)} proveedores</span>
              <span>de {num(c.proveedores)}</span>
            </div>
          </div>
        </div>
        <button className="pill-outline" onClick={() => go('entidades')}><Icon name="plus" size={15} /> Buscar una entidad</button>

        <Card title="Mayores proveedores" className="quick-card">
          <div className="avatars">
            <button className="avatar add" aria-label="Ver entidades" onClick={() => go('entidades')}><Icon name="plus" size={16} /></button>
            {v.top_proveedores.slice(0, 6).map((p, i) => <Avatar key={p.proveedor} name={p.proveedor} i={i} anon={p.persona_natural} />)}
          </div>
        </Card>

        <div className="tx-list">
          <h3>Quién recibió más</h3>
          {v.top_proveedores.slice(0, 4).map((p, i) => (
            <div className="tx" key={p.proveedor}>
              <Avatar name={p.proveedor} i={i} size={40} anon={p.persona_natural} />
              <div className="tx-name"><strong title={p.proveedor}>{titulo(p.proveedor)}</strong><span>{p.entidades} entidades · {p.rubro}</span></div>
              <strong className="tx-amount">{soles(p.monto, { corto: true })}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
