@echo off
chcp 65001 >nul
title THACO AUTO - Phan Tich Dang Ky & Sang Ten Xe Du Lich
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
pause
