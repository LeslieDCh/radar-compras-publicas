import { useEffect, useState } from 'react'
import Icon from './components/Icon.jsx'
import { RoundBtn } from './components/ui.jsx'
import Resumen from './views/Resumen.jsx'
import Regiones from './views/Regiones.jsx'
import Entidades from './views/Entidades.jsx'
import Competencia from './views/Competencia.jsx'
import { useJSON, REGION_LABEL } from './lib/data.js'
import { pct, soles } from './lib/format.js'

const VISTAS = [
  { id: 'resumen', label: 'Resumen', icon: 'grid' },
  { id: 'regiones', label: 'Regiones', icon: 'map' },
  { id: 'entidades', label: 'Entidades', icon: 'building' },
  { id: 'competencia', label: 'Competencia', icon: 'scale' },
]

function leerHash() {
  const id = window.location.hash.replace('#/', '')
  return VISTAS.some((v) => v.id === id) ? id : 'resumen'
}

// Títulos que dicen el hallazgo, no el nombre de la sección.
function encabezado(vista, v, region) {
  const lugar = region === 'PERU' ? '' : ` en ${REGION_LABEL(region)}`
  const c = v.concentracion
  switch (vista) {
    case 'regiones':
      return { t: 'Dónde se adjudica el dinero', s: 'Monto adjudicado según la región de la entidad compradora, 2024–2025' }
    case 'entidades':
      return { t: 'A quién le compra cada entidad', s: 'Busca una entidad pública y mira qué tanto depende de pocos proveedores' }
    case 'competencia':
      return { t: `${pct(v.kpi.sin_concurso, 0)} del dinero se adjudicó sin concurso${lugar}`, s: 'Modalidades, competencia por rubro y casos que merecen una segunda mirada' }
    default:
      return {
        t: `El 1 % de los proveedores se llevó ${Math.round(c.top1pct * 100)} de cada 100 soles${lugar}`,
        s: `${c.top_n.toLocaleString('es-PE')} de ${c.proveedores.toLocaleString('es-PE')} proveedores concentran ${soles(c.top1pct * v.kpi.monto, { corto: true })} en compras convocadas en 2024 y 2025`,
      }
  }
}

export default function App() {
  const { data: resumen, error } = useJSON('resumen')
  const [vista, setVista] = useState(leerHash)
  const [region, setRegion] = useState('PERU')
  const [busqueda, setBusqueda] = useState('')
  const [consulta, setConsulta] = useState(null)
  const [info, setInfo] = useState(false)

  useEffect(() => {
    const f = () => setVista(leerHash())
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])

  const go = (id) => {
    window.location.hash = `/${id}`
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (error) return <div className="loading">No se pudieron cargar los datos: {error}</div>
  if (!resumen) return <div className="loading"><div className="blob-mini" />Cargando el radar…</div>

  const v = resumen.vistas[region] || resumen.vistas.PERU
  const h = encabezado(vista, v, region)
  const regiones = Object.keys(resumen.vistas).filter((r) => r !== 'PERU')

  const buscar = (e) => {
    e.preventDefault()
    setConsulta(busqueda)
    go('entidades')
  }

  return (
    <div className="page">
      <div className="shell">
        <header className="topbar">
          <a className="brand" href="#/resumen" aria-label="Radar de Compras Públicas, inicio">
            <span className="brand-mark"><Icon name="wallet" size={22} /></span>
            <span className="brand-name">RADAR<em>compras públicas</em></span>
          </a>
          <nav className="nav-pills" aria-label="Secciones">
            {VISTAS.map((x) => (
              <a key={x.id} href={`#/${x.id}`} className={vista === x.id ? 'on' : ''} aria-current={vista === x.id ? 'page' : undefined}>
                <Icon name={x.icon} size={15} /> {x.label}
              </a>
            ))}
          </nav>
          <form className="search" onSubmit={buscar} role="search">
            <Icon name="search" size={16} />
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar entidad" aria-label="Buscar entidad" />
          </form>
          <div className="top-actions">
            <span className="flag" title="Perú" aria-label="Perú"><i /><i /><i /></span>
            <RoundBtn icon="info" label="Sobre los datos" onClick={() => setInfo(true)} />
          </div>
        </header>

        <div className="body">
          <aside className="rail" aria-label="Accesos rápidos">
            <RoundBtn icon="back" label="Volver al resumen" onClick={() => go('resumen')} />
            <div className="rail-group">
              {VISTAS.map((x) => (
                <RoundBtn key={x.id} icon={x.icon} label={x.label} dark={vista === x.id} onClick={() => go(x.id)} />
              ))}
              <RoundBtn icon="globe" label="Fuente de datos" onClick={() => setInfo(true)} />
            </div>
          </aside>

          <main className="main">
            <div className="page-head">
              <div>
                <h1 key={h.t}>{h.t}</h1>
                <p>{h.s}</p>
              </div>
              <div className="head-actions">
                <span className="round-btn ghost" aria-hidden="true"><Icon name="filter" size={17} />{region !== 'PERU' && <span className="badge">1</span>}</span>
                <label className="select-pill">
                  <Icon name="map" size={15} />
                  <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Filtrar por región">
                    <option value="PERU">Todo el Perú</option>
                    {regiones.map((r) => <option key={r} value={r}>{REGION_LABEL(r)}</option>)}
                  </select>
                  <Icon name="chevron" size={14} />
                </label>
                <span className="pill-light"><Icon name="calendar" size={15} /> 2024 – 2025</span>
              </div>
            </div>

            <div className="view" key={vista + region}>
              {vista === 'resumen' && <Resumen v={v} region={region} go={go} />}
              {vista === 'regiones' && <Regiones resumen={resumen} region={region} setRegion={setRegion} go={go} />}
              {vista === 'entidades' && <Entidades region={region} setRegion={setRegion} consultaInicial={consulta} />}
              {vista === 'competencia' && <Competencia resumen={resumen} v={v} region={region} />}
            </div>
          </main>
        </div>
      </div>

      <footer className="foot">
        Datos: <a href={resumen.meta.url} target="_blank" rel="noreferrer">SEACE / OECE vía Open Contracting Partnership</a> (CC BY 4.0) ·
        Mapa: juaneladio/peru-geojson (MPL-2.0) · Procesos convocados del 1/1/2024 al 31/12/2025 ·
        Proyecto de portafolio de Leslie Díaz
      </footer>

      {info && (
        <div className="modal-bg" onClick={() => setInfo(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="info-t" onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" onClick={() => setInfo(false)} aria-label="Cerrar"><Icon name="close" size={16} /></button>
            <h2 id="info-t">Sobre los datos</h2>
            <p>Contrataciones públicas del Perú publicadas por el OECE en el SEACE, en formato Open Contracting (licencia CC BY 4.0). Se analizaron {Number(resumen.meta.procesos).toLocaleString('es-PE')} procesos convocados en 2024 y 2025.</p>
            <ul>
              <li>Los montos son lo <strong>adjudicado en soles</strong>; otras monedas se dejan aparte.</li>
              <li>Cada sol se cuenta una vez: se suma por adjudicación.</li>
              <li>Los nombres y RUC de personas naturales se ocultan.</li>
              <li>Un caso inusual es <strong>"por revisar"</strong>: no es una acusación de irregularidad.</li>
            </ul>
            <a className="pill-dark" href={resumen.meta.url} target="_blank" rel="noreferrer">Ver la fuente</a>
          </div>
        </div>
      )}
    </div>
  )
}
