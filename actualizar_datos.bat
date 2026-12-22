@echo off
chcp 65001 >nul
title Radar - actualizar datos
cd /d "%~dp0"
where python >nul 2>nul || (echo Necesitas Python 3.11 o superior & pause & exit /b 1)
echo [1/4] Instalando DuckDB...
python -m pip install -q -r requirements.txt || (echo Fallo en el paso 1 & pause & exit /b 1)
echo [2/4] Descargando datos del OECE (unos 560 MB)...
python pipeline\descargar.py || (echo Fallo en el paso 2: descarga & pause & exit /b 1)
echo [3/4] Construyendo la base DuckDB...
python pipeline\construir.py || (echo Fallo en el paso 3: construir & pause & exit /b 1)
echo [4/4] Exportando indicadores y CSV limpios...
python pipeline\exportar.py || (echo Fallo en el paso 4: exportar & pause & exit /b 1)
echo Listo. Abre la web con abrir.bat
pause
