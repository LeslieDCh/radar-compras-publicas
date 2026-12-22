"""Exporta los indicadores ya calculados que lee la web (JSON) y los datos limpios (CSV).

La web no hace cálculos pesados: todo sale de aquí, con SQL sobre DuckDB.
Regla de oro: los montos se suman por adjudicación y solo en soles (PEN).
"""
import json
from pathlib import Path
import duckdb

RAIZ = Path(__file__).resolve().parent.parent
BD = RAIZ / "data" / "radar.duckdb"
WEB = RAIZ / "web" / "public" / "data"
LIMPIO = RAIZ / "data" / "limpio"
UMBRAL_ENTIDAD = 1_000_000  # entidades con al menos S/ 1 millón adjudicado en el buscador


def filas(c, sql, params=None):
    cur = c.execute(sql, params or [])
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, [round(v, 4) if isinstance(v, float) else v for v in r])) for r in cur.fetchall()]


def vista(c, filtro: str):
    """Todos los indicadores de una vista (Perú completo o una región)."""
    w = f"where {filtro}" if filtro else ""
    y = "where proveedor_id is not null" + (f" and {filtro}" if filtro else "")  # solo con proveedor conocido
    r = "where rubro <> 'Sin clasificar'" + (f" and {filtro}" if filtro else "")
    kpi = filas(c, f"""
      select sum(monto) monto, count(distinct ocid) procesos, count(distinct entidad_id) entidades,
             count(distinct proveedor_id) proveedores,
             coalesce(sum(monto) filter (where not competitivo), 0) / sum(monto) sin_concurso,
             coalesce(sum(monto) filter (where persona_natural), 0) / sum(monto) personas_naturales
      from x {w}""")[0]
    por_anio = filas(c, f"""select anio, sum(monto) monto, count(distinct ocid) procesos from x {w} group by 1 order by 1""")
    # Concentración: qué parte del dinero se lleva el 1% de proveedores con mayor monto.
    conc = filas(c, f"""
      with s as (select proveedor_id, sum(monto) m from x {y} group by 1),
           r as (select m, row_number() over (order by m desc) rk, count(*) over () n, sum(m) over () t from s)
      select any_value(n) proveedores, greatest(1, cast(ceil(any_value(n) * 0.01) as int)) top_n,
             sum(m) filter (where rk <= greatest(1, ceil(n * 0.01))) / any_value(t) top1pct,
             sum(m) filter (where rk <= greatest(1, ceil(n * 0.10))) / any_value(t) top10pct
      from r""")[0]
    serie = filas(c, f"""
      select anio, mes, categoria, sum(monto) monto, count(distinct ocid) procesos
      from x {w} group by all order by anio, mes, categoria""")
    categorias = filas(c, f"""select categoria, sum(monto) monto, count(distinct ocid) procesos from x {w} group by 1 order by 2 desc""")
    rubros = filas(c, f"""
      select rubro, sum(monto) monto, count(distinct ocid) procesos,
             sum(monto) filter (where anio = 2024) m2024, sum(monto) filter (where anio = 2025) m2025
      from x {r} group by 1 order by 2 desc limit 10""")
    metodos = filas(c, f"""
      select metodo, competitivo, sum(monto) monto, count(distinct ocid) procesos
      from x {w} group by 1, 2 order by 3 desc""")
    proveedores = filas(c, f"""
      select proveedor, persona_natural, sum(monto) monto, count(distinct ocid) procesos,
             count(distinct entidad_id) entidades, arg_max(rubro, monto) rubro
      from x {y} group by 1, 2 order by 3 desc limit 8""")
    return {"kpi": kpi, "por_anio": por_anio, "concentracion": conc, "serie": serie,
            "categorias": categorias, "rubros": rubros, "metodos": metodos, "top_proveedores": proveedores}


def main():
    WEB.mkdir(parents=True, exist_ok=True)
    LIMPIO.mkdir(parents=True, exist_ok=True)
    c = duckdb.connect(str(BD), read_only=True)
    c.execute("""create temp view x as
      select p.ocid, p.anio, p.mes, p.entidad_id, p.entidad, p.region, p.categoria, p.metodo, p.competitivo,
             p.n_postores, p.valor_referencial, a.monto, a.proveedor_id, a.proveedor, a.persona_natural, a.rubro
      from procesos p join adjudicaciones a using (ocid) where a.moneda = 'PEN' and a.monto > 0""")

    regiones = [r[0] for r in c.execute("select distinct region from x where region <> 'SIN DATO' order by 1").fetchall()]
    vistas = {"PERU": vista(c, "")}
    for r in regiones:
        vistas[r] = vista(c, f"region = '{r}'")

    mapa = filas(c, """
      select region, sum(monto) monto, count(distinct ocid) procesos, count(distinct entidad_id) entidades,
             coalesce(sum(monto) filter (where not competitivo), 0) / sum(monto) sin_concurso
      from x where region <> 'SIN DATO' group by 1 order by 2 desc""")

    otras_monedas = filas(c, """
      select moneda, count(*) adjudicaciones, sum(monto) monto from adjudicaciones
      where moneda <> 'PEN' and moneda is not null group by 1 order by 2 desc""")

    # Competencia: participantes registrados por rubro (procesos competitivos).
    competencia = filas(c, """
      with pr as (select distinct ocid, rubro, n_postores from x where competitivo and n_postores is not null)
      select rubro, count(*) procesos, median(n_postores) mediana_participantes,
             avg(case when n_postores <= 2 then 1 else 0 end) pocos_participantes
      from pr group by 1 having count(*) >= 300 order by 4 desc""")

    # Buscador de entidades: a quién le compra cada una y cuánto depende de pocos proveedores.
    entidades = filas(c, f"""
      with e as (select entidad_id, proveedor_id, any_value(proveedor) proveedor, sum(monto) m
                 from x where proveedor_id is not null group by 1, 2),
           t as (select entidad_id, sum(m) tot, count(*) np, max(m) / sum(m) top1,
                        sum((m / tot_e) ^ 2) hhi
                 from (select *, sum(m) over (partition by entidad_id) tot_e from e) group by 1),
           info as (select entidad_id, any_value(entidad) entidad, any_value(region) region,
                           count(distinct ocid) procesos,
                           coalesce(sum(monto) filter (where not competitivo), 0) / sum(monto) sin_concurso,
                           arg_max(rubro, monto) filter (where rubro <> 'Sin clasificar') rubro
                    from x group by 1)
      select i.entidad_id id, i.entidad nombre, i.region, i.procesos, i.rubro, i.sin_concurso,
             t.tot monto, t.np proveedores, t.top1, t.hhi
      from info i join t using (entidad_id) where t.tot >= {UMBRAL_ENTIDAD} order by t.tot desc""")
    top = {}
    for r in c.execute(f"""
      with e as (select entidad_id, proveedor, persona_natural, sum(monto) m,
                        row_number() over (partition by entidad_id order by sum(monto) desc) rk
                 from x where proveedor_id is not null group by 1, 2, 3)
      select entidad_id, proveedor, persona_natural, m from e where rk <= 5""").fetchall():
        top.setdefault(r[0], []).append({"proveedor": r[1], "persona_natural": r[2], "monto": round(r[3], 2)})
    for e in entidades:
        e["top"] = top.get(e["id"], [])
        tot = e["monto"]
        e["top3"] = round(sum(p["monto"] for p in e["top"][:3]) / tot, 4) if tot else 0

    por_revisar = filas(c, """
      with s as (select ocid, sum(monto) m from x group by 1)
      select p.codigo_proceso, p.entidad, p.region, p.anio, s.m monto, p.valor_referencial,
             s.m / p.valor_referencial veces
      from s join procesos p using (ocid)
      where p.valor_referencial > 0 and s.m / p.valor_referencial > 3 order by s.m desc limit 40""")

    meta = filas(c, """select min(fecha) desde, max(fecha) hasta, count(*) procesos from procesos""")[0]
    meta = {k: str(v) for k, v in meta.items()}
    meta.update({"fuente": "SEACE / OECE vía Open Contracting Partnership (CC BY 4.0)",
                 "url": "https://data.open-contracting.org/en/publication/135",
                 "archivos": ["2024", "2025", "2026"], "moneda": "PEN"})

    resumen = {"meta": meta, "vistas": vistas, "mapa": mapa, "competencia": competencia,
               "otras_monedas": otras_monedas, "por_revisar": por_revisar}
    (WEB / "resumen.json").write_text(json.dumps(resumen, ensure_ascii=False, default=str), encoding="utf-8")
    (WEB / "entidades.json").write_text(json.dumps(entidades, ensure_ascii=False, default=str), encoding="utf-8")

    # Datos limpios para una versión en Power BI (ya anonimizados). Sin textos largos,
    # para que cada archivo quede bajo 50 MB y se pueda subir a GitHub.
    c.execute(f"copy (select * exclude (archivo, descripcion) from procesos) to '{(LIMPIO / 'procesos.csv').as_posix()}' (header, delimiter ',')")
    c.execute(f"copy (select * exclude (item) from adjudicaciones) to '{(LIMPIO / 'adjudicaciones.csv').as_posix()}' (header, delimiter ',')")
    c.execute(f"copy (select * from proveedores) to '{(LIMPIO / 'proveedores.csv').as_posix()}' (header, delimiter ',')")

    for f in sorted(WEB.glob("*.json")) + sorted(LIMPIO.glob("*.csv")):
        print(f.name, round(f.stat().st_size / 1e6, 2), "MB")
    print("entidades en buscador:", len(entidades), "| regiones:", len(regiones))
    k = vistas["PERU"]
    print("KPI Perú:", k["kpi"], k["concentracion"])


if __name__ == "__main__":
    main()
