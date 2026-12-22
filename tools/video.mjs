// Graba la demostración (unos 75 s) con Playwright: textos en pantalla y cursor visible.
// Uso: node video.mjs   (con la web servida en http://localhost:5180)
import { chromium } from 'playwright'
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = process.env.URL || 'http://localhost:5180/'
const OUT = fileURLToPath(new URL('../media/', import.meta.url))
const TMP = join(OUT, 'tmp')
const W = 1440, H = 900
mkdirSync(TMP, { recursive: true })

const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: TMP, size: { width: W, height: H } } })
const p = await ctx.newPage()
const K = 0.7 // ritmo: acorta todas las pausas
const espera = (ms) => p.waitForTimeout(Math.round(ms * K))

// Capa de presentación: cursor, subtítulos y tarjetas de título.
const capa = () => p.evaluate(() => {
  if (document.getElementById('demo-css')) return
  const st = document.createElement('style'); st.id = 'demo-css'
  st.textContent = `
  #demo-cursor{position:fixed;z-index:9999;width:22px;height:22px;border-radius:50%;pointer-events:none;
    background:rgba(21,21,28,.85);border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.35);transform:translate(-50%,-50%);transition:width .15s,height .15s}
  #demo-cursor.click{width:34px;height:34px;background:rgba(240,103,154,.7)}
  #demo-cap{position:fixed;z-index:9998;left:50%;bottom:34px;transform:translate(-50%,20px);opacity:0;transition:all .45s cubic-bezier(.2,.8,.2,1);
    background:rgba(21,21,28,.92);color:#fff;padding:16px 26px;border-radius:999px;font:700 21px Manrope,sans-serif;letter-spacing:-.01em;
    box-shadow:0 20px 40px -12px rgba(0,0,0,.5);white-space:nowrap;display:flex;gap:12px;align-items:center}
  #demo-cap.on{opacity:1;transform:translate(-50%,0)}
  #demo-cap i{width:12px;height:12px;border-radius:50%;background:linear-gradient(100deg,#B794F6,#F0679A,#FF9F6B);flex:none}
  #demo-title{position:fixed;inset:0;z-index:10000;display:grid;place-content:center;text-align:center;gap:18px;
    background:radial-gradient(60% 60% at 50% 40%,#FFE3EC 0,#F3ECFF 45%,#ECECEF 100%);opacity:0;transition:opacity .6s;pointer-events:none;font-family:Manrope,sans-serif}
  #demo-title.on{opacity:1}
  #demo-title h1{font-size:64px;font-weight:800;letter-spacing:-.035em;margin:0;color:#15151C}
  #demo-title p{font-size:26px;font-weight:600;color:#4A4A57;margin:0}
  #demo-title .tag{justify-self:center;background:linear-gradient(100deg,#B794F6,#F0679A,#FF9F6B);color:#fff;font-weight:800;padding:10px 22px;border-radius:999px;font-size:18px}`
  document.head.appendChild(st)
  const c = document.createElement('div'); c.id = 'demo-cursor'; c.style.left = '720px'; c.style.top = '450px'; document.body.appendChild(c)
  const cap = document.createElement('div'); cap.id = 'demo-cap'; cap.innerHTML = '<i></i><span></span>'; document.body.appendChild(cap)
  const t = document.createElement('div'); t.id = 'demo-title'; document.body.appendChild(t)
  addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px' })
  addEventListener('mousedown', () => c.classList.add('click')); addEventListener('mouseup', () => c.classList.remove('click'))
})
const texto = async (t) => {
  await p.evaluate((t) => { const c = document.getElementById('demo-cap'); c.classList.remove('on'); setTimeout(() => { c.querySelector('span').textContent = t; if (t) c.classList.add('on') }, t ? 250 : 0) }, t)
  await espera(400)
}
const titulo = async (html, ms) => {
  await p.evaluate((h) => { const t = document.getElementById('demo-title'); t.innerHTML = h; t.classList.add('on') }, html)
  await espera(ms)
  await p.evaluate(() => document.getElementById('demo-title').classList.remove('on'))
  await espera(700)
}
let pos = { x: 720, y: 450 }
const mover = async (x, y, ms = 700) => { await p.mouse.move(x, y, { steps: Math.max(8, Math.round(ms * K / 16)) }); pos = { x, y } }
const centro = async (loc) => { const bb = await loc.boundingBox(); return { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 } }
const clic = async (loc, ms = 650) => { await loc.scrollIntoViewIfNeeded(); const c = await centro(loc); await mover(c.x, c.y, ms); await espera(150); await p.mouse.down(); await espera(90); await p.mouse.up(); await espera(250) }
const scroll = async (dy, pasos = 30) => { for (let i = 0; i < pasos; i++) { await p.mouse.wheel(0, dy / pasos); await espera(22) } }

await p.goto(BASE + '#/resumen')
await p.waitForSelector('.hero-card')
await capa()

// 1. Portada
await titulo('<span class="tag">Datos abiertos · SEACE / OECE</span><h1>Radar de Compras Públicas</h1><p>¿En qué gasta el Estado peruano y a quién le compra?</p>', 3800)
await p.reload(); await p.waitForSelector('.hero-card'); await capa()
await espera(600)

// 2. Resumen
await texto('S/ 167,5 mil millones adjudicados en procesos convocados en 2024 y 2025')
await mover(350, 640, 900); await espera(2600)
await texto('El 1 % de los proveedores se llevó 46 de cada 100 soles')
await mover(1190, 380, 1000); await espera(3200)
await texto('Compara años: 2025 frente a 2024, mes a mes')
await clic(p.locator('.hero-card .segmented button', { hasText: '2025' })); await espera(1200)
await mover(470, 820, 700); await espera(1400)
await mover(395, 830, 500); await espera(1000)
await texto('Las obras son pocos procesos, pero se llevan más de la mitad del dinero')
await clic(p.locator('.donut-card .segmented button', { hasText: 'Procesos' })); await espera(1800)
await clic(p.locator('.donut-card .segmented button', { hasText: 'Monto' })); await espera(1400)

// 3. Regiones
await texto('Un mapa del Perú que filtra todo lo demás')
await clic(p.locator('.nav-pills a', { hasText: 'Regiones' })); await espera(1500)
const cusco = p.locator('path.region[aria-label="Cusco"]')
const cc = await centro(cusco); await mover(cc.x - 40, cc.y - 30, 900); await mover(cc.x, cc.y, 500); await espera(900)
await p.mouse.down(); await espera(90); await p.mouse.up(); await espera(1600)
await texto('Cusco: cuánto se adjudicó y su lugar en el ranking')
await mover(1100, 340, 800); await espera(2200)
await clic(p.locator('.map-card .segmented button', { hasText: 'sin concurso' })); await espera(1200)
await texto('También se puede ordenar por el porcentaje adjudicado sin concurso')
await espera(2300)
await clic(p.locator('.region-actions button', { hasText: 'Ver su resumen' })); await espera(1200)
await texto('El resumen se recalcula solo para la región elegida')
await mover(560, 170, 800); await espera(2800)
await p.selectOption('select', 'PERU'); await espera(800)

// 4. Entidades
await texto('Busca una entidad: ¿a quién le compra y cuánto depende de pocos proveedores?')
await clic(p.locator('.nav-pills a', { hasText: 'Entidades' })); await espera(1000)
const caja = p.locator('.list-card input')
await clic(caja)
await caja.pressSequentially('hospital', { delay: 80 }); await espera(1000)
await clic(p.locator('.list-card .segmented button', { hasText: 'Dependencia' })); await espera(1000)
await clic(p.locator('.ent-list li button').nth(0)); await espera(1200)
await texto('Dependencia alta: un solo proveedor recibió más de la mitad')
await mover(820, 600, 900); await espera(2600)
await mover(1190, 700, 800); await espera(2200)
await texto('Una cifra alta es un caso por revisar, no una acusación')
await espera(2400)

// 5. Competencia
await clic(p.locator('.nav-pills a', { hasText: 'Competencia' })); await espera(1200)
await texto('15 % del dinero se adjudicó sin concurso (directa, régimen especial, convenios)')
await mover(470, 500, 900); await espera(3000)
await texto('Rubros con menos participantes: combustibles, servicios ambientales, salud')
await mover(1090, 480, 900); await espera(3000)
await scroll(820, 40)
await texto('Casos por revisar: lo adjudicado superó 3 veces su valor referencial')
await mover(760, 520, 900); await espera(3200)
await texto('')

// 6. Cierre
await titulo('<h1>Radar de Compras Públicas</h1><p>Python · DuckDB · SQL · React + Vite</p><p style="font-size:19px">159 216 procesos · sin doble conteo · solo soles · datos personales protegidos</p><span class="tag">Datos: OECE · CC BY 4.0</span>', 4200)

await p.close(); await ctx.close(); await b.close()
const f = readdirSync(TMP).find((x) => x.endsWith('.webm'))
renameSync(join(TMP, f), join(OUT, 'demo.webm'))
rmSync(TMP, { recursive: true, force: true })
console.log('Video:', join(OUT, 'demo.webm'))
