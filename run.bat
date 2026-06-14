@echo off
:: ─── NutriPlan Startup Script (Windows) ────────────────────────
echo.
echo 🌿 NutriPlan – Nutrition Planner
echo ==================================

:: Check .env
if not exist "backend\.env" (
    echo ⚠️  No .env file found.
    copy backend\.env.example backend\.env
    echo    Created backend\.env from template.
    echo    Please edit backend\.env with your MySQL credentials and run again.
    pause
    exit /b 1
)

:: Create venv if missing
if not exist "venv\" (
    echo 📦 Creating virtual environment...
    python -m venv venv
)

:: Activate and install
call venv\Scripts\activate.bat
echo 📥 Installing dependencies...
pip install -q -r backend\requirements.txt

echo.
echo 🚀 Starting Flask server on http://localhost:5000
echo    Press Ctrl+C to stop.
echo.

cd backend
python app.py
