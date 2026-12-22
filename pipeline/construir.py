"""Construye la base DuckDB del Radar de Compras Públicas a partir de los CSV del OECE.

Decisiones clave (ver docs/METODOLOGIA.md):
- Los archivos anuales del OECE agrupan cada proceso por la fecha de su última
  actualización, no por cuándo ocurrió. Por eso se leen 2024, 2025 y 2026 y se
  filtra por el año de convocatoria (tender_datePublished) 2024 o 2025.
- Cada proceso (ocid) aparece en un solo archivo, con su versión más reciente.
  Igual se deduplica por seguridad, quedándose con la publicación más nueva.
- Los montos se suman a nivel de adjudicación (award), nunca a nivel de ítem o
  proveedor, para no contar un sol dos veces. Solo se suman soles (PEN).
- Los proveedores con RUC 10 son personas naturales: su RUC contiene el DNI, así
  que se reemplazan por un código anónimo.
"""
from pathlib import Path
import duckdb

RAIZ = Path(__file__).resolve().parent.parent
RAW = RAIZ / "data" / "raw"
BD = RAIZ / "data" / "radar.duckdb"
ARCHIVOS = ["2024", "2025", "2026"]
ANIOS = (2024, 2025)


def leer(tabla: str) -> str:
    partes = [
        f"select *, '{a}' as archivo from read_csv_auto('{(RAW / a / f'{tabla}.csv').as_posix()}', all_varchar=true)"
        for a in ARCHIVOS
        if (RAW / a / f"{tabla}.csv").exists()
    ]
    return " union all by name ".join(partes)


# Segmentos del catálogo CUBSO (equivalen a los segmentos UNSPSC de 2 dígitos).
SEGMENTOS = {
    "10": "Animales y plantas vivas", "11": "Minerales y materiales", "12": "Químicos",
    "13": "Plásticos y caucho", "14": "Papel y derivados", "15": "Combustibles y lubricantes",
    "20": "Maquinaria minera", "21": "Maquinaria agrícola", "22": "Maquinaria de construcción",
    "23": "Maquinaria industrial", "24": "Equipos de almacenaje y transporte de carga",
    "25": "Vehículos y accesorios", "26": "Equipos eléctricos y de energía",
    "27": "Herramientas", "30": "Materiales de construcción", "31": "Suministros de fabricación",
    "32": "Componentes electrónicos", "39": "Iluminación y material eléctrico",
    "40": "Agua, climatización y tuberías", "41": "Equipos de laboratorio",
    "42": "Equipos y suministros médicos", "43": "Tecnología de la información",
    "44": "Equipos y útiles de oficina", "45": "Equipos audiovisuales y de impresión",
    "46": "Defensa, seguridad y orden público", "47": "Limpieza y mantenimiento",
    "48": "Equipos deportivos y de servicio", "49": "Deporte y recreación",
    "50": "Alimentos y bebidas", "51": "Medicamentos", "52": "Electrodomésticos y menaje",
    "53": "Ropa, calzado y textiles", "54": "Relojería y joyería", "55": "Material impreso y publicaciones",
    "56": "Muebles y mobiliario", "60": "Material educativo y artístico",
    "70": "Servicios agrícolas y ambientales", "71": "Servicios mineros y petroleros",
    "72": "Construcción y mantenimiento de obras", "73": "Servicios de producción industrial",
    "76": "Limpieza y saneamiento", "77": "Servicios ambientales",
    "78": "Transporte, almacenaje y correo", "80": "Gestión y servicios administrativos",
    "81": "Ingeniería, consultoría y tecnología", "82": "Publicidad, diseño e impresión",
    "83": "Servicios públicos (agua, luz, telecom.)", "84": "Servicios financieros y seguros",
    "85": "Servicios de salud", "86": "Educación y capacitación", "90": "Viajes, alimentación y hospedaje",
    "91": "Servicios personales y domésticos", "92": "Seguridad y vigilancia",
    "93": "Servicios políticos y cívicos", "94": "Organizaciones y clubes",
    "95": "Terrenos y edificaciones",
}

# Agrupa más de 60 variantes de modalidad en familias que se puedan explicar.
METODO_SQL = """
case
  when m ilike 'Licitaci%' then 'Licitación pública'
  when m ilike 'Concurso%' then 'Concurso público'
  when m ilike 'Subasta%' then 'Subasta inversa'
  when m ilike 'Adjudicación Simplificada%' then 'Adjudicación simplificada'
  when m ilike '%Menor Cuant%' then 'Menor cuantía'
  when m ilike 'Comparación%' then 'Comparación de precios'
  when m ilike 'Contratación Directa%' or m ilike 'Exoneraci%' then 'Contratación directa'
  when m ilike 'Adjudicación Directa%' or m ilike 'Adjudicación Selectiva%' or m ilike 'Adjudicación Abreviada%' then 'Adjudicación directa / selectiva'
  when m ilike 'Reg%men Especial%' or m ilike 'Procedimiento Especial%' then 'Régimen especial'
  when m ilike 'Convenio%' or m ilike 'Contratación Internacional%' or m ilike 'Contratos Estandarizados%' then 'Convenios e internacional'
  else 'Otras modalidades'
end
"""
# Modalidades donde, por diseño, no se espera competencia.
NO_COMPETITIVAS = ("Contratación directa", "Régimen especial", "Convenios e internacional")


def main() -> None:
    BD.unlink(missing_ok=True)
    c = duckdb.connect(str(BD))

    c.execute("create table segmentos(codigo varchar, rubro varchar)")
    c.executemany("insert into segmentos values (?, ?)", list(SEGMENTOS.items()))

    # 1. Procesos convocados en 2024-2025, una fila por ocid.
    c.execute(f"""
    create table procesos as
    with base as (
      select *, row_number() over (partition by ocid order by archivo desc, date desc) rn
      from ({leer('main')})
    ), comprador as (
      select main_ocid, id, any_value(address_department) region
      from ({leer('parties')}) where roles like '%buyer%' group by all
    )
    select
      b.ocid,
      cast(substr(b.tender_datePublished, 1, 19) as timestamp) fecha,
      year(cast(substr(b.tender_datePublished, 1, 19) as timestamp)) anio,
      month(cast(substr(b.tender_datePublished, 1, 19) as timestamp)) mes,
      b.buyer_id entidad_id,
      b.buyer_name entidad,
      coalesce(p.region, 'SIN DATO') region,
      case b.tender_mainProcurementCategory when 'goods' then 'Bienes' when 'services' then 'Servicios'
           when 'works' then 'Obras' else 'Otros' end categoria,
      b.tender_procurementMethodDetails modalidad,
      (select {METODO_SQL} from (select b.tender_procurementMethodDetails m)) metodo,
      try_cast(b.tender_numberOfTenderers as integer) n_postores,
      b.tender_title codigo_proceso,
      b.tender_description descripcion,
      case when b.tender_value_currency = 'PEN' then try_cast(b.tender_value_amount as double) end valor_referencial,
      b.archivo
    from base b left join comprador p on p.main_ocid = b.ocid and p.id = b.buyer_id
    where b.rn = 1
      and year(cast(substr(b.tender_datePublished, 1, 19) as timestamp)) in {ANIOS}
    """)
    c.execute(f"alter table procesos add column competitivo boolean")
    c.execute(f"update procesos set competitivo = metodo not in {NO_COMPETITIVAS}")

    # 2. Adjudicaciones: una fila por adjudicación, con su rubro principal.
    c.execute(f"""
    create table adjudicaciones as
    with a as (
      select main_ocid ocid, id award_id, try_cast(value_amount as double) monto, value_currency moneda,
             cast(substr(date, 1, 19) as timestamp) fecha_adjudicacion, archivo
      from ({leer('awards')})
    ), sup as (
      select main_ocid ocid, awards_id award_id, any_value(id) proveedor_id, any_value(name) proveedor_nombre
      from ({leer('awards_suppliers')}) group by all
    ), it as (
      select main_ocid ocid, awards_id award_id, left(classification_id, 2) segmento,
             try_cast(totalValue_amount as double) v, description
      from ({leer('awards_items')})
    ), rub as (
      select ocid, award_id, arg_max(segmento, coalesce(v, 0)) segmento, arg_max(description, coalesce(v, 0)) item
      from it group by all
    )
    select a.ocid, a.award_id, a.monto, a.moneda, a.fecha_adjudicacion,
           replace(sup.proveedor_id, 'PE-RUC-', '') ruc,
           sup.proveedor_nombre,
           rub.segmento, coalesce(s.rubro, 'Sin clasificar') rubro, rub.item
    from a
    join procesos p on p.ocid = a.ocid and p.archivo = a.archivo
    left join sup on sup.ocid = a.ocid and sup.award_id = a.award_id
    left join rub on rub.ocid = a.ocid and rub.award_id = a.award_id
    left join segmentos s on s.codigo = rub.segmento
    """)

    # 3. Anonimización de personas naturales (RUC 10 = contiene el DNI).
    c.execute("""
    create table proveedores as
    select ruc,
           ruc like '10%' persona_natural,
           case when ruc like '10%' then 'Persona natural ' || upper(left(md5(ruc), 10))
                else any_value(proveedor_nombre) end nombre,
           case when ruc like '10%' then 'PN-' || upper(left(md5(ruc), 10)) else ruc end ruc_publico
    from adjudicaciones where ruc is not null group by ruc
    """)
    c.execute("""
    create or replace table adjudicaciones as
    select a.* exclude (ruc, proveedor_nombre, award_id),
           -- el award_id del OECE es "<proceso>-<RUC>": en personas naturales se reemplaza el RUC
           case when regexp_matches(a.award_id, '10[0-9]{9}')
                then split_part(a.award_id, '-', 1) || '-PN-' || upper(left(md5(a.award_id), 8))
                else a.award_id end award_id,
           pr.ruc_publico proveedor_id, pr.nombre proveedor,
           coalesce(pr.persona_natural, false) persona_natural
    from adjudicaciones a left join proveedores pr using (ruc)
    """)
    c.execute("create table proveedores_ruc as select ruc, persona_natural from proveedores")
    c.execute("create or replace table proveedores as select ruc_publico proveedor_id, nombre, persona_natural from proveedores")

    # 4. Controles: ningún ocid repetido y ningún award repetido.
    dup_p = c.execute("select count(*) - count(distinct ocid) from procesos").fetchone()[0]
    dup_a = c.execute("select count(*) - count(distinct ocid || '|' || award_id) from adjudicaciones").fetchone()[0]
    assert dup_p == 0 and dup_a == 0, (dup_p, dup_a)
    fuga = c.execute("""select count(*) from adjudicaciones
        where regexp_matches(award_id, '10[0-9]{9}') or regexp_matches(proveedor_id, '^10[0-9]{9}$')""").fetchone()[0]
    assert fuga == 0, "Quedó un RUC 10 sin anonimizar"

    c.execute("drop table proveedores_ruc")  # la tabla con RUC reales no se guarda
    for t in ["procesos", "adjudicaciones", "proveedores"]:
        print(t, c.execute(f"select count(*) from {t}").fetchone()[0])
    print(c.execute("""select anio, count(*), round(sum(monto)/1e9, 2) from procesos p
        join adjudicaciones a using (ocid) where moneda = 'PEN' group by 1 order by 1""").fetchall())
    c.close()


if __name__ == "__main__":
    main()
