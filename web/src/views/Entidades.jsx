import { useEffect, useMemo, useState } from 'react'
import { Card, Progress, Avatar, Donut, Segmented } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import { soles, num, pct, titulo, normal } from '../lib/format.js'
import { useJSON, REGION_LABEL } from '../lib/data.js'

const DON_COLORS = [['#E8364F', '#B3122E'], ['#FFB199', '#F26B5B'], ['#B9A8F5', '#8B7CF6'], ['#C8DBF5', '#8FB4EA'], ['#FFD7A8', '#F5A25D'], ['#ECECF1', '#DADAE2']]

function nivel(top1) {
  if (top1 >= 0.5) return { t: 'Alta', c: 'alta', d: 'Un solo proveedor recibió más de la mitad de lo adjudicado.' }
  if (top1 >= 0.25) return { t: 'Media', c: 'media', d: 'Su principal proveedor recibió entre un cuarto y la mitad.' }
  return { t: 'Baja', c: 'baja', d: 'El gasto está repartido entre varios proveedores.' }
}

export default function Entidades({ region, setRegion, consultaInicial }) {
  const { data: entidades } = useJSON('entidades')
  const [q, setQ] = useState(consultaInicial || '')
  const [orden, setOrden] = useState('monto')
  const [selId, setSelId] = useState(null)

  useEffect(() => { if (consultaInicial != null) setQ(consultaInicial) }, [consultaInicial])

  const lista = useMemo(() => {
    if (!entidades) return []
    const nq = normal(q)
    return entidades
      .filter((e) => (region === 'PERU' || e.region === region) && (!nq || normal(e.nombre).includes(nq)))
      // Para hablar de dependencia hace falta historia: al menos 10 procesos.
      .filter((e) => orden !== 'top1' || e.procesos >= 10)
      .sort((a, b) => b[orden] - a[orden])
  }, [entidades, q, region, orden])

  const sel = lista.find((e) => e.id === selId) || lista[0]
  if (!entidades) return <div className="loading">Cargando entidades…</div>

  const n = sel && nivel(sel.top1)
  const resto = sel ? Math.max(0, sel.monto - sel.top.reduce((a, p) => a + p.monto, 0)) : 0

  return (
    <div className="grid-entidades">
      <Card className="list-card" title={`${num(lista.length)} entidades${orden === 'top1' ? ' (10+ procesos)' : ''}`}
        actions={<Segmented small options={[{ value: 'monto', label: 'Monto' }, { value: 'top1', label: 'Dependencia' }]} value={orden} onChange={setOrden} />}>
        <label className="search big">
          <Icon name="search" size={17} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca: municipalidad, hospital, ministerio…" aria-label="Buscar entidad" />
          {q && <button onClick={() => setQ('')} aria-label="Borrar búsqueda"><Icon name="close" size={14} /></button>}
        </label>
        {region !== 'PERU' && (
          <button className="chip" onClick={() => setRegion('PERU')}>{REGION_LABEL(region)} <Icon name="close" size={12} /></button>
        )}
        <ul className="ent-list">
          {lista.slice(0, 60).map((e, i) => (
            <li key={e.id}>
              <button className={sel?.id === e.id ? 'on' : ''} onClick={() => setSelId(e.id)}>
                <Avatar name={e.nombre} i={i} size={36} />
                <span className="en"><strong>{titulo(e.nombre)}</strong><em>{REGION_LABEL(e.region)} · {num(e.procesos)} procesos</em></span>
                <span className="ev">{orden === 'monto' ? soles(e.monto, { corto: true }) : pct(e.top1, 0)}</span>
              </button>
            </li>
          ))}
          {lista.length === 0 && <li className="empty">No hay entidades con ese nombre{region !== 'PERU' ? ` en ${REGION_LABEL(region)}` : ''}.</li>}
        </ul>
      </Card>

      {sel && (
        <div className="ent-detail">
          <Card className="ent-head">
            <span className="eyebrow">{REGION_LABEL(sel.region)} · rubro principal: {sel.rubro || 'sin clasificar'}</span>
            <h2>{titulo(sel.nombre)}</h2>
            <div className="kpis">
              <div><span>Adjudicado</span><strong>{soles(sel.monto, { corto: true })}</strong></div>
              <div><span>Procesos</span><strong>{num(sel.procesos)}</strong></div>
              <div><span>Proveedores</span><strong>{num(sel.proveedores)}</strong></div>
              <div><span>Sin concurso</span><strong>{pct(sel.sin_concurso, 0)}</strong></div>
            </div>
          </Card>

          <Card title="¿Cuánto depende de pocos proveedores?" className="dep-card">
            <div className={`dep-level ${n.c}`}><span>Dependencia</span><strong>{n.t}</strong></div>
            <div className="budget-row">
              <div><span>Principal proveedor</span><strong>{pct(sel.top1)}</strong></div>
              <div className="right"><span>Tres principales</span><strong>{pct(sel.top3)}</strong></div>
            </div>
            <Progress value={sel.top1} tone={n.c === 'alta' ? 'red' : 'iri'} label="Participación del principal proveedor" />
            <p className="note">{n.d} Una dependencia alta puede deberse a una sola obra grande: es un caso por revisar, no una irregularidad.</p>
          </Card>

          <Card title="A quién le compra" className="who-card">
            <div className="donut-wrap">
              <Donut size={160} stroke={20} colors={DON_COLORS}
                items={[...sel.top.map((p) => ({ label: p.proveedor, value: p.monto })), { label: 'Resto', value: resto }]}
                sub="Top 5" center={pct(1 - resto / sel.monto, 0)} />
              <ul className="sup-list">
                {sel.top.map((p, i) => (
                  <li key={p.proveedor}>
                    <i className="dot" style={{ background: `linear-gradient(135deg, ${DON_COLORS[i][0]}, ${DON_COLORS[i][1]})` }} />
                    <span title={p.proveedor}>{titulo(p.proveedor)}</span>
                    <strong>{pct(p.monto / sel.monto, 0)}</strong>
                  </li>
                ))}
                <li className="muted"><i className="dot" style={{ background: '#E4E4EA' }} /><span>Resto ({num(Math.max(0, sel.proveedores - sel.top.length))})</span><strong>{pct(resto / sel.monto, 0)}</strong></li>
              </ul>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
