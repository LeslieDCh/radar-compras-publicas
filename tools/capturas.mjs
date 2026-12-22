// Toma capturas de cada vista en computadora y celular para revisar el diseño.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const URL = process.env.URL || 'http://localhost:5180/'
const OUT = process.argv[2] || 'capturas'
mkdirSync(OUT, { recursive: true })
const vistas = ['resumen', 'regiones', 'entidades', 'competencia']
const b = await chromium.launch()
for (const [disp, vp, mobile] of [['pc', { width: 1440, height: 900 }, false], ['cel', { width: 390, height: 844 }, true]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile })
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  for (const v of vistas) {
    await p.goto(URL + '#/' + v)
    await p.waitForTimeout(1800)
    await p.screenshot({ path: `${OUT}/${disp}-${v}.png`, fullPage: true })
  }
  console.log(disp, errs.length ? errs : 'sin errores')
}
await b.close()
