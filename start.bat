@echo off
title LifeLink - Donate Blood, Save Lives
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js is not installed or not in PATH.
  echo Install Node.js LTS from https://nodejs.org or run: winget install OpenJS.NodeJS.LTS
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
)

if not exist "dist" (
  echo Building frontend...
  call npm run build
)

echo Starting LifeLink at http://localhost:3001 ...
start "" "http://localhost:3001"
node server/index.js
