"""Descarga y descomprime los datos abiertos del OECE (SEACE, formato OCDS en CSV).

Se bajan 2024, 2025 y 2026: cada archivo agrupa los procesos por la fecha de su
última actualización, así que los procesos convocados en 2025 también aparecen
en el archivo 2026. Unos 560 MB en total.
"""
from pathlib import Path
import tarfile
import urllib.request

RAW = Path(__file__).resolve().parent.parent / "data" / "raw"
URL = "https://data.open-contracting.org/en/publication/135/download?name={anio}.csv.tar.gz"
ANIOS = ["2024", "2025", "2026"]


def main() -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    for anio in ANIOS:
        destino = RAW / f"{anio}.csv.tar.gz"
        if not destino.exists():
            print(f"Descargando {anio}…")
            urllib.request.urlretrieve(URL.format(anio=anio), destino)
        if not (RAW / anio / "main.csv").exists():
            print(f"Descomprimiendo {anio}…")
            with tarfile.open(destino) as t:
                t.extractall(RAW, filter="data")
    print("Listo:", RAW)


if __name__ == "__main__":
    main()
