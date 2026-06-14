#!/usr/bin/env bash
# ─── NutriPlan Startup Script ───────────────────────────────────
# Run this from the project root: bash run.sh

set -e

echo ""
echo "🌿 NutriPlan – Nutrition Planner"
echo "================================="

# Check Python
if ! command -v python3 &>/dev/null && ! command -v python &>/dev/null; then
  echo "❌ Python not found. Please install Python 3.10+."
  exit 1
fi

PYTHON=$(command -v python3 || command -v python)
echo "✅ Python: $($PYTHON --version)"

# Check venv exists
if [ ! -d "venv" ]; then
  echo "📦 Creating virtual environment..."
  $PYTHON -m venv venv
fi

# Activate venv
source venv/bin/activate 2>/dev/null || source venv/Scripts/activate 2>/dev/null

# Install deps
echo "📥 Installing dependencies..."
pip install -q -r backend/requirements.txt

# Check .env
if [ ! -f "backend/.env" ]; then
  echo ""
  echo "⚠️  No .env file found in backend/"
  echo "   Copy backend/.env.example to backend/.env and fill in your MySQL credentials."
  echo ""
  cp backend/.env.example backend/.env
  echo "   Created backend/.env from template. Please edit it before running again."
  exit 1
fi

echo ""
echo "🚀 Starting Flask server on http://localhost:5000 ..."
echo "   Press Ctrl+C to stop."
echo ""

cd backend
$PYTHON app.py
