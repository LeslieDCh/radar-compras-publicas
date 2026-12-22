import { useEffect, useState } from 'react'

const cache = {}
const base = import.meta.env.BASE_URL

export function cargar(nombre) {
  if (!cache[nombre]) {
    cache[nombre] = fetch(`${base}data/${nombre}.json`).then((r) => {
      if (!r.ok) throw new Error(`No se pudo leer ${nombre}.json`)
      return r.json()
    })
  }
  return cache[nombre]
}

export function useJSON(nombre) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    let vivo = true
    cargar(nombre).then((x) => vivo && setD(x)).catch((e) => vivo && setError(e.message))
    return () => { vivo = false }
  }, [nombre])
  return { data: d, error }
}

// Anima un número de 0 al valor final (suave, sin librerías).
export function useContador(valor, ms = 1100) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (valor == null) return
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducido) { setV(valor); return }
    let raf
    const t0 = performance.now()
    const desde = 0
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / ms)
      const e = 1 - Math.pow(1 - k, 3)
      setV(desde + (valor - desde) * e)
      if (k < 1) raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [valor, ms])
  return v
}

export const REGION_LABEL = (r) =>
  r === 'PERU' ? 'Todo el Perú' : r.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase())
    .replace('Ancash', 'Áncash').replace('Apurimac', 'Apurímac').replace('Huanuco', 'Huánuco')
    .replace('Junin', 'Junín').replace('San Martin', 'San Martín')
