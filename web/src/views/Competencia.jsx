import { Card, Progress } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import { soles, num, pct, titulo } from '../lib/format.js'
import { REGION_LABEL } from '../lib/data.js'

export default function Competencia({ resumen, v, region }) {
  const metodos = v.metodos.filter((m) => m.monto > 0)
  const total = metodos.reduce((a, m) => a + m.monto, 0)
  const comp = resumen.competencia.slice(0, 8)
  const maxComp = comp[0]?.pocos_participantes || 1
  const USD = resumen.otras_monedas.find((m) => m.moneda === 'USD')
  const extranjeras = resumen.otras_monedas.reduce((a, m) => a + m.adjudicaciones, 0)

  return (
    <div className="grid-competencia">
      <Card title="¿Cómo se adjudica el dinero?" className="metodos-card">
        <p className="note">Por modalidad de contratación{region !== 'PERU' ? ` en ${REGION_LABEL(region)}` : ''}. En rojo, las que no exigen concurso.</p>
        <div className="stack-bar" role="img" aria-label="Distribución del monto por modalidad">
          {metodos.map((m) => (
            <div key={m.metodo} className={m.competitivo ? 'c' : 'nc'} style={{ flexGrow: m.monto }} title={`${m.metodo}: ${pct(m.monto / total)}`} />
          ))}
        </div>
        <ul className="metodos">
          {metodos.map((m) => (
            <li key={m.metodo}>
              <i className={`dot ${m.competitivo ? 'blue' : 'red'}`} />
              <span>{m.metodo}</span>
              <em>{num(m.procesos)} procesos</em>
              <strong>{soles(m.monto, { corto: true })}</strong>
              <b>{pct(m.monto / total, 1)}</b>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Rubros con menos competencia" className="comp-card">
        <p className="note">Procesos competitivos con 2 participantes registrados o menos. Todo el Perú, 2024–2025.</p>
        <ul className="rubros">
          {comp.map((r, i) => (
            <li key={r.rubro}>
              <div className="rubro-top"><span>{r.rubro}</span><strong>{pct(r.pocos_participantes, 0)}</strong></div>
              <Progress value={r.pocos_participantes / maxComp} tone={i < 2 ? 'red' : 'coral'} height={7} label={r.rubro} />
              <em className="sub">{num(r.procesos)} procesos · mediana de {num(r.mediana_participantes)} participantes</em>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Casos por revisar" className="revisar-card"
        actions={<span className="tag"><Icon name="alert" size={13} /> No implica irregularidad</span>}>
        <p className="note">Procesos donde lo adjudicado superó en más de 3 veces su valor referencial. Pueden ser errores de registro, ampliaciones o ítems agrupados: valen una mirada, no una conclusión.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Proceso</th><th>Entidad</th><th>Valor referencial</th><th>Adjudicado</th><th>Veces</th></tr></thead>
            <tbody>
              {resumen.por_revisar.slice(0, 10).map((r) => (
                <tr key={r.codigo_proceso + r.entidad}>
                  <td className="mono">{r.codigo_proceso}</td>
                  <td>{titulo(r.entidad)}<em>{REGION_LABEL(r.region)} · {r.anio}</em></td>
                  <td>{soles(r.valor_referencial, { corto: true })}</td>
                  <td>{soles(r.monto, { corto: true })}</td>
                  <td><span className="pill-x">{r.veces.toLocaleString('es-PE', { maximumFractionDigits: 1 })}×</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Cómo se calculó" className="metodo-card">
        <ul className="checks">
          <li><Icon name="layers" size={16} /><span><strong>Sin doble conteo.</strong> Los montos se suman por adjudicación, nunca por ítem o proveedor.</span></li>
          <li><Icon name="wallet" size={16} /><span><strong>Solo soles.</strong> {num(extranjeras)} adjudicaciones en otras monedas{USD ? ` (USD ${soles(USD.monto, { corto: true }).replace('S/ ', '')} en dólares)` : ''} se dejan aparte.</span></li>
          <li><Icon name="info" size={16} /><span><strong>Datos personales protegidos.</strong> Los RUC 10 (personas naturales) se muestran con un código anónimo.</span></li>
          <li><Icon name="calendar" size={16} /><span><strong>Por fecha de convocatoria.</strong> Se leen los archivos 2024, 2025 y 2026 del OECE, porque cada uno agrupa procesos por su última actualización.</span></li>
          <li><Icon name="scale" size={16} /><span><strong>"Participantes", no "postores".</strong> El dato publicado cuenta a quienes se registraron, no a quienes ofertaron.</span></li>
        </ul>
      </Card>
    </div>
  )
}
