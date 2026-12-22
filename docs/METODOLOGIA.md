# Metodología

## La idea en 30 segundos

Cada vez que una entidad del Estado compra algo (una municipalidad, un hospital, un ministerio), lo registra en el **SEACE**. El OECE publica esos registros como datos abiertos. Este proyecto los descarga, los limpia y los convierte en una web que responde tres preguntas:

1. **¿En qué gasta el Estado?** En obras, sobre todo: son el 12 % de los procesos y se llevan el 54 % del dinero.
2. **¿A quién le compra?** A muy pocos: el 1 % de los proveedores se llevó el 45,9 % del dinero.
3. **¿Dónde hay poca competencia?** El 14,7 % del dinero se adjudicó sin concurso, y hay rubros, como los combustibles, donde muchos procesos tienen 2 participantes o menos.

## El recorrido de los datos

```
Datos del OECE (3,6 GB de CSV)  →  DuckDB (limpieza con SQL)  →  JSON pequeños  →  Web en React
```

| Paso | Archivo | Qué hace, en simple |
|---|---|---|
| 1. Descargar | `pipeline/descargar.py` | Baja los archivos 2024, 2025 y 2026 del OECE y los descomprime |
| 2. Construir | `pipeline/construir.py` | Une las tablas, se queda con los procesos convocados en 2024–2025, oculta a las personas naturales y revisa que nada se repita |
| 3. Exportar | `pipeline/exportar.py` | Calcula todos los indicadores con SQL y los guarda como JSON para la web y como CSV para Power BI |
| 4. Mostrar | `web/` | La web solo lee los resultados ya calculados, así que es rápida y no necesita servidor |

### Las tablas del OECE (formato OCDS)

Los datos vienen en el estándar internacional **Open Contracting Data Standard**. Cada proceso tiene un `ocid` (su identificador único) y varias tablas hijas:

- `main.csv`: el proceso (entidad, fecha, modalidad, categoría, valor referencial).
- `awards.csv`: las adjudicaciones. Un proceso puede tener varias, por ejemplo una por ítem o por lote.
- `awards_suppliers.csv`: quién ganó cada adjudicación.
- `awards_items.csv`: los ítems de cada adjudicación, con su código de catálogo (CUBSO).
- `parties.csv`: los datos de cada participante, incluida la región de la entidad compradora.

## Las 4 decisiones más importantes (y por qué)

1. **Sumar por adjudicación, no por ítem.** Si unes la adjudicación con sus ítems y sumas, el monto se multiplica por la cantidad de ítems. Por eso el monto se toma una sola vez, de `awards`, y el rubro se asigna con el ítem de mayor valor (`arg_max`).
2. **No mezclar monedas.** Hay unas 2 900 adjudicaciones en dólares, euros y otras monedas. Sumarlas con los soles sería un error, así que se reportan aparte.
3. **Filtrar por fecha de convocatoria.** El archivo "2025" trae procesos de 2015, porque agrupa por la fecha de *actualización*. Por eso se lee también el de 2026 (que tiene procesos de 2025 actualizados después) y se filtra por la fecha real.
4. **Proteger datos personales.** Los RUC 10 contienen el DNI y se reemplazan por un código. El identificador de adjudicación (`award_id`) también incluye el RUC, así que se enmascara igual, y un control automático detiene el proceso si queda algún RUC 10.

### Lo que decidí *no* afirmar

El indicador "procesos con un solo postor" parecía el hallazgo natural, pero el campo tiene una **mediana de 11 por proceso**: cuenta a los *participantes registrados*, no a las empresas que ofertaron. Hablar de "un solo postor" habría sido engañoso, así que la historia principal es la **concentración de proveedores**, que sí se puede medir bien.

## Las consultas SQL más importantes

Las consultas están simplificadas para leerlas mejor. Las completas están en [`pipeline/construir.py`](../pipeline/construir.py) y [`pipeline/exportar.py`](../pipeline/exportar.py).

**1. Procesos convocados en 2024–2025, sin duplicados.** Se queda con la versión más reciente de cada `ocid`.

```sql
with base as (
  select *, row_number() over (partition by ocid order by archivo desc, date desc) rn
  from main_2024_2025_2026
)
select ocid, buyer_name as entidad, tender_procurementMethodDetails as modalidad, ...
from base
where rn = 1
  and year(cast(substr(tender_datePublished, 1, 19) as timestamp)) in (2024, 2025);
```

**2. Rubro de cada adjudicación sin duplicar montos.** De todos sus ítems, toma el de mayor valor.

```sql
select ocid, award_id,
       arg_max(left(classification_id, 2), totalValue_amount) as segmento
from awards_items
group by ocid, award_id;
```

**3. Anonimizar personas naturales.**

```sql
select ruc,
       case when ruc like '10%' then 'Persona natural ' || upper(left(md5(ruc), 6))
            else nombre end as nombre
from proveedores;
```

**4. El hallazgo principal: cuánto se lleva el 1 % de proveedores.**

```sql
with s as (
  select proveedor_id, sum(monto) m
  from x where moneda = 'PEN' and proveedor_id is not null
  group by 1
), r as (
  select m, row_number() over (order by m desc) rk, count(*) over () n, sum(m) over () total
  from s
)
select sum(m) filter (where rk <= ceil(n * 0.01)) / any_value(total) as top1pct  -- 0,459
from r;
```

**5. Dependencia de cada entidad.** Calcula la participación del principal proveedor y el índice HHI.

```sql
with e as (
  select entidad_id, proveedor_id, sum(monto) m from x group by 1, 2
), s as (
  select *, m / sum(m) over (partition by entidad_id) as participacion from e
)
select entidad_id,
       max(participacion)                     as top1,
       sum(participacion * participacion)     as hhi
from s group by entidad_id;
```

**6. Dinero adjudicado sin concurso.**

```sql
select sum(monto) filter (where metodo in ('Contratación directa', 'Régimen especial', 'Convenios e internacional'))
       / sum(monto) as sin_concurso   -- 0,147
from x where moneda = 'PEN';
```

## Glosario rápido

- **SEACE:** Sistema Electrónico de Contrataciones del Estado, donde se registran las compras públicas.
- **OECE:** Organismo Especializado para las Contrataciones Públicas Eficientes (antes OSCE). Publica los datos.
- **OCDS:** estándar internacional para publicar datos de contrataciones.
- **Adjudicación:** la decisión de a quién se le da el contrato y por cuánto.
- **Valor referencial:** lo que la entidad estimó que costaría, antes de convocar.
- **Contratación directa:** modalidad sin concurso, permitida por ley en casos específicos (emergencias, proveedor único, etc.).
