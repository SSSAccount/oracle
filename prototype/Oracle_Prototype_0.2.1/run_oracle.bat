@echo off
cd /d "%~dp0"
py -3 run_oracle.py
if errorlevel 1 (
  echo.
  echo The Python launcher could not start Oracle. Try: python run_oracle.py
  pause
)
