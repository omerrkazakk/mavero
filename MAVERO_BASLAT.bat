@echo off
chcp 65001 >nul
title Mavero
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\mavero.ps1" start
set "MAVERO_RESULT=%errorlevel%"
if not defined MAVERO_NO_PAUSE pause
exit /b %MAVERO_RESULT%
