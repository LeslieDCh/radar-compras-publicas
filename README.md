# Radar de Compras Públicas

**Análisis de las contrataciones del Estado peruano convocadas en 2024 y 2025:** en qué se gasta, a quién se le compra y dónde hay menos competencia.

![Demostración](media/demo.gif)

[Ver la web](https://lesliedch.github.io/radar-compras-publicas/) · [Video de demostración (82 s)](media/demo.mp4) · [Metodología](docs/METODOLOGIA.md)

---

## Resultado principal

De 62 288 proveedores que recibieron adjudicaciones, **623 (el 1 %) concentraron el 45,9 % del monto**: S/ 76,8 mil millones de un total de S/ 167,5 mil millones.

| Indicador | Valor |
|---|---|
| Procesos analizados | 159 216 |
| Monto adjudicado (soles) | S/ 167,5 mil millones |
| Entidades compradoras | 2 954 |
| Proveedores con adjudicaciones | 62 288 |
| Monto que recibió el 10 % de proveedores con más adjudicaciones | 80,8 % |
| Monto adjudicado sin concurso (directa, régimen especial, convenios) | 14,7 % |
| Participación de las obras | 12 % de los procesos, 54 % del monto |
| Entidades con más de S/ 10 M que entregaron más de la mitad a un solo proveedor | 209 de 1 339 |

Estas cifras describen cómo se distribuye el gasto y no implican irregularidades. Los casos inusuales se presentan como **casos por revisar**.

## La aplicación

| Vista | Qué muestra |
|---|---|
| **Resumen** | Monto adjudicado, evolución mensual 2024 frente a 2025, distribución por categoría, rubros con más gasto y proveedores principales |
| **Regiones** | Mapa del Perú por región de la entidad compradora. Al seleccionar una región se filtra toda la aplicación |
| **Entidades** | Buscador de 2 483 entidades: sus principales proveedores y su nivel de dependencia (participación del primer y de los tres primeros proveedores) |
| **Competencia** | Monto por modalidad de contratación, rubros con menos participantes y procesos cuyo monto superó más de 3 veces su valor referencial |

Funciona en computadora y celular.

## Arquitectura

```mermaid
flowchart LR
  A[OECE · SEACE<br/>CSV en estándar OCDS] -->|descargar.py| B[(DuckDB)]
  B -->|construir.py<br/>limpieza y anonimización| B
  B -->|exportar.py<br/>indicadores en SQL| C[JSON]
  B --> D[CSV limpios]
  C --> E[React + Vite]
  E --> F[GitHub Pages]
```

| Capa | Tecnología | Detalle |
|---|---|---|
| Procesamiento | Python, DuckDB, SQL | 3,6 GB de CSV (21 tablas por año), procesados en unos 10 segundos. La base es un solo archivo, sin servidor |
| Indicadores | SQL | Funciones de ventana, `arg_max`, índice de concentración HHI. Se calculan antes y se exportan en unos 2 MB de JSON |
| Visualización | React, Vite, d3-geo | Gráficos propios en SVG y CSS. Sitio estático, sin backend |
| Automatización | Playwright, ffmpeg | Capturas de revisión y video de demostración reproducibles |

## Tratamiento de los datos

- **Sin doble conteo:** los montos se suman a nivel de adjudicación, nunca después de unir con ítems o proveedores. Hay controles automáticos que detienen el proceso si un registro se repite.
- **Una sola moneda:** se suman solo soles. Las 2 934 adjudicaciones en otras monedas se reportan aparte.
- **Período correcto:** los archivos anuales del OECE agrupan los procesos por su última actualización. Por eso se leen los archivos 2024, 2025 y 2026 y se filtra por la fecha de convocatoria.
- **Datos personales:** los RUC que empiezan en 10 corresponden a personas naturales. Se reemplazan por un código anónimo en todos los archivos publicados.
- **Medición honesta de competencia:** el campo de "postores" cuenta participantes registrados (mediana de 11 por proceso), no ofertas. La aplicación usa el término "participantes".

El detalle de cada decisión y las consultas SQL están en [docs/METODOLOGIA.md](docs/METODOLOGIA.md).

## Ejecución local

Requisito: [Node.js](https://nodejs.org) 20 o superior.

```bash
git clone https://github.com/LeslieDCh/radar-compras-publicas.git
```

En Windows, abre `abrir.bat` con doble clic. La aplicación se abre en `http://localhost:5180`.

Los indicadores ya vienen calculados. Para regenerarlos desde la fuente (Python 3.11+, unos 560 MB de descarga), ejecuta `actualizar_datos.bat` o:

```bash
pip install -r requirements.txt
python pipeline/descargar.py
python pipeline/construir.py
python pipeline/exportar.py
cd web && npm install && npm run dev
```

## Datos limpios

[`data/limpio/`](data/limpio/) contiene los datos procesados y anonimizados en modelo estrella, listos para Power BI u otra herramienta de BI:

| Archivo | Filas | Granularidad |
|---|---|---|
| `procesos.csv` | 159 216 | Un proceso: fecha, entidad, región, categoría, modalidad, participantes, valor referencial |
| `adjudicaciones.csv` | 137 284 | Una adjudicación: monto, moneda, rubro, proveedor. Se une con procesos por `ocid` |
| `proveedores.csv` | 63 661 | Un proveedor. El nombre se oculta si es persona natural |

## Estructura

```
├── pipeline/          descarga, limpieza y exportación (Python + DuckDB)
├── data/limpio/       CSV procesados
├── web/               aplicación React + Vite
├── tools/             capturas y video de demostración (Playwright)
├── media/             video y GIF
├── docs/              metodología
├── abrir.bat          abre la aplicación
└── actualizar_datos.bat   regenera los datos desde la fuente
```

## Fuentes

- Contrataciones públicas del Perú, OECE (SEACE), publicadas por [Open Contracting Partnership](https://data.open-contracting.org/en/publication/135). Licencia CC BY 4.0.
- Límites departamentales: [juaneladio/peru-geojson](https://github.com/juaneladio/peru-geojson). Licencia MPL-2.0.

---

**Leslie Díaz** · [GitHub](https://github.com/LeslieDCh)
