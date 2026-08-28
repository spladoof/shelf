@echo off
rem Opens the announcement tool. Reuses the Electron already installed here,
rem so there is nothing extra to download or build.
cd /d "%~dp0"
start "" "node_modules\electron\dist\electron.exe" "tools\broadcaster\main.js"
