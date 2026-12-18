@echo off
setlocal
cd /d "%~dp0"
title Christmas AR Photo Booth
where.exe node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 24 LTS or newer, then run this file again.
 pause
 exit /b 1
)
if not exist dist\index.html (
 if not exist node_modules\vite\package.json call npm.cmd ci
 call npm.cmd run build
 if errorlevel 1 (
   pause
   exit /b 1
 )
)
node server.mjs --open
if errorlevel 1 pause