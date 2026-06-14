# 🌿 NutriPlan – Smart Nutrition Planner

A full-stack nutrition tracking web application built with **Python Flask**, **MySQL**, and **vanilla HTML/CSS/JavaScript**. Track daily food intake, manage meal plans, monitor water intake, and visualize nutritional goals — all through a clean, responsive interface.

---

## 📸 Features

| Feature | Description |
|---|---|
| 🔐 **Authentication** | JWT-based register & login with password hashing |
| 📊 **Dashboard** | Calorie ring, macro breakdown, weekly bar chart |
| 📝 **Daily Log** | Log food by meal (breakfast, lunch, dinner, snack), water tracking |
| 📅 **Meal Plans** | Create, view, and manage reusable meal plans |
| 🥗 **Food Library** | 50+ seeded foods, search/filter, add custom foods |
| 👤 **Profile** | BMI calculator, TDEE estimator, personalized calorie targets |
| 📱 **Responsive** | Mobile-first sidebar with hamburger menu |

---

## 🏗️ Project Structure

```
nutrition_planner/
├── backend/
│   ├── app.py              # Flask REST API (all routes)
│   ├── schema.sql          # MySQL schema + seed data
│   ├── requirements.txt    # Python dependencies
│   └── .env.example        # Environment variable template
│
├── frontend/
│   ├── templates/
│   │   └── index.html      # Single-page application shell
│   └── static/
│       ├── css/
│       │   └── style.css   # Full design system & responsive styles
│       └── js/
│           └── app.js      # All client-side logic
│
└── README.md
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Python 3.10+, Flask 3.x, Flask-CORS |
| **Auth** | PyJWT (JWT tokens), SHA-256 password hashing |
| **Database** | MySQL 8.x, mysql-connector-python |
| **Frontend** | HTML5, CSS3 (custom design system), Vanilla JavaScript |
| **Fonts** | DM Serif Display, Inter, JetBrains Mono (Google Fonts) |

---

## ⚙️ Prerequisites

Make sure you have the following installed:

- **Python 3.10+** → [python.org](https://www.python.org/downloads/)
- **MySQL 8.0+** → [dev.mysql.com](https://dev.mysql.com/downloads/mysql/)
- **pip** (comes with Python)
- A terminal / command prompt

---

## 🚀 How to Run the Project (Step by Step)

### Step 1 – Clone or Download the Project

```bash
# If using git:
git clone https://github.com/your-username/nutrition-planner.git
cd nutrition-planner

# Or extract the downloaded ZIP and open a terminal inside the folder
```

---

### Step 2 – Set Up the MySQL Database

Open your MySQL client (MySQL Workbench, DBeaver, or terminal):

```bash
mysql -u root -p
```

Then run the schema file to create the database, tables, and seed food data:

```sql
SOURCE /full/path/to/nutrition_planner/backend/schema.sql;
```

**Or** paste the contents of `backend/schema.sql` directly into your MySQL client and execute it.

Verify it worked:
```sql
USE nutrition_planner;
SHOW TABLES;
SELECT COUNT(*) FROM foods;   -- Should return ~52
```

---

### Step 3 – Configure Environment Variables

Navigate to the `backend/` folder and copy the example env file:

```bash
cd backend
cp .env.example .env
```

Open `.env` and fill in your MySQL credentials:

```env
DB_HOST=localhost
DB_NAME=nutrition_planner
DB_USER=root
DB_PASSWORD=your_actual_mysql_password
DB_PORT=3306
SECRET_KEY=any_long_random_string_here
```

> **Tip:** The `SECRET_KEY` is used to sign JWT tokens. Use any random string (e.g. `openssl rand -hex 32`).

---

### Step 4 – Create a Python Virtual Environment

From the project root directory:

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS / Linux
python3 -m venv venv
source venv/bin/activate
```

You should see `(venv)` in your terminal prompt.

---

### Step 5 – Install Python Dependencies

```bash
pip install -r backend/requirements.txt
```

This installs:
- `Flask` – web framework
- `Flask-Cors` – cross-origin request handling
- `mysql-connector-python` – MySQL adapter
- `PyJWT` – JSON Web Token authentication
- `python-dotenv` – loads `.env` file

---

### Step 6 – Run the Flask Server

Make sure you are inside the `backend/` folder:

```bash
cd backend
python app.py
```

You should see:

```
 * Running on http://0.0.0.0:5000
 * Debug mode: on
```

---

### Step 7 – Open the App in Your Browser

Visit: **[http://localhost:5000](http://localhost:5000)**

1. Click **"Create one"** to register a new account
2. Fill in your name, email, password, and body stats
3. You'll be taken to the **Dashboard** automatically
4. Start logging food, creating meal plans, and tracking water!

---

## 📡 REST API Reference

All endpoints (except register/login) require the `Authorization: Bearer <token>` header.

### Auth

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Create a new account |
| `POST` | `/api/auth/login` | Log in, receive JWT token |

### User Profile

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/user/profile` | Get profile + BMI + TDEE |
| `PUT` | `/api/user/profile` | Update profile details |

### Food Library

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/foods` | List/search foods (supports `?search=`, `?category=`, `?page=`) |
| `GET` | `/api/foods/:id` | Get single food details |
| `POST` | `/api/foods` | Add a custom food item |

### Nutrition Logs (Daily Tracking)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/logs?date=YYYY-MM-DD` | Get logs for a specific date |
| `POST` | `/api/logs` | Log a food item |
| `DELETE` | `/api/logs/:id` | Remove a log entry |
| `GET` | `/api/logs/weekly` | Get last 7 days' calorie totals |

### Water Tracking

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/water?date=YYYY-MM-DD` | Get water intake for a date |
| `POST` | `/api/water` | Log water intake |

### Meal Plans

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/meal-plans` | List all meal plans |
| `POST` | `/api/meal-plans` | Create a meal plan |
| `GET` | `/api/meal-plans/:id` | Get plan details with items + totals |
| `DELETE` | `/api/meal-plans/:id` | Delete a meal plan |
| `POST` | `/api/meal-plans/:id/items` | Add food to a meal plan |
| `DELETE` | `/api/meal-items/:id` | Remove item from a meal plan |

### Dashboard

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/dashboard` | Aggregated daily stats + goal info |

---

## 🧮 Nutrition Calculations

### TDEE (Total Daily Energy Expenditure)
Uses the **Mifflin-St Jeor** BMR formula:
- Male: `(10 × weight_kg) + (6.25 × height_cm) − (5 × age) + 5`
- Female: `(10 × weight_kg) + (6.25 × height_cm) − (5 × age) − 161`

Then multiplied by activity factor (1.2 → 1.9).

### Calorie Targets by Goal

| Goal | Adjustment |
|---|---|
| Lose Weight | TDEE − 500 kcal |
| Maintain | TDEE |
| Gain Muscle | TDEE + 300 kcal |

### BMI
`weight_kg / (height_m)²`

---

## 🗄️ Database Schema

```
users              – account info, body stats, goal
foods              – food items with macros per 100g
meal_plans         – named meal plans with date
meal_items         – foods assigned to a meal plan + quantity
nutrition_logs     – daily food diary entries
water_logs         – daily water intake records
```

---

## 🐛 Troubleshooting

**"Database connection failed"**
- Check that MySQL is running
- Verify your `.env` credentials match your MySQL setup
- Make sure the `nutrition_planner` database exists (run `schema.sql` again if needed)

**"Module not found" errors**
- Make sure your virtual environment is activated (`(venv)` in terminal)
- Re-run `pip install -r requirements.txt`

**Port 5000 already in use**
- Change the port: edit the last line of `app.py`: `app.run(port=5001)`
- Then visit `http://localhost:5001`

**Fonts not loading**
- Ensure you have an internet connection (fonts load from Google Fonts CDN)
- The app works without them but may look slightly different

---

## 🔒 Security Notes

- Passwords are hashed with SHA-256 before storage
- JWT tokens expire after 7 days
- All write endpoints verify the JWT token and user ownership
- For production, use HTTPS and a stronger `SECRET_KEY`
- Consider upgrading to bcrypt for production password hashing

---

## 🌱 Extending the Project

Ideas for future features:
- Barcode scanner integration for packaged foods
- Progress photos with weight tracking over time
- Recipe builder (combine ingredients into a dish)
- Email reports / weekly nutrition summary
- Integration with fitness trackers (steps, exercise calories)

---

## 📄 License

This project is open-source and free to use for personal and educational purposes.

---

*Built with Flask, MySQL, and vanilla JS — no frontend framework required.*
