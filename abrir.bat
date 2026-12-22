@echo off
chcp 65001 >nul
title Radar de Compras Publicas
cd /d "%~dp0web"
where node >nul 2>nul || (echo Necesitas Node.js 20 o superior: https://nodejs.org & pause & exit /b 1)
if not exist node_modules (
  echo Instalando dependencias de la web por primera vez...
  call npm install --no-fund --no-audit || (echo Fallo npm install & pause & exit /b 1)
)
echo Construyendo la web...
call npx vite build --logLevel warn || (echo Fallo la construccion & pause & exit /b 1)
echo.
echo  Radar de Compras Publicas en http://localhost:5180
echo  Cierra esta ventana para detenerlo.
echo.
call npx vite preview --port 5180 --open
