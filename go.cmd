@echo off
cd /d "%~dp0"
if "%~1"=="" (node go.cjs ui) else (node go.cjs %*)
if errorlevel 1 echo Check that Node.js 22.12 or newer is installed.
pause
