@echo off
title Panic Buttons
cd /d "%~dp0"
where node >nul 2>nul || (echo Panic Buttons needs Node.js. Get the LTS version from https://nodejs.org and start again. & pause & exit /b 1)
rem One line, because an update may replace this file while it runs.
node scripts\start.mjs %* & exit /b
