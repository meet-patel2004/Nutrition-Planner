from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import mysql.connector
from mysql.connector import Error
import os
import hashlib
import jwt
import datetime
from functools import wraps

app = Flask(__name__, static_folder='../frontend/static', template_folder='../frontend/templates')
CORS(app)

# ─── Configuration ───────────────────────────────────────────────────────────
app.config['SECRET_KEY'] = 'nutrition_planner_secret_key_2026'

DB_CONFIG = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'database': os.getenv('DB_NAME', 'nutrition_planner'),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', ''),
    'port': int(os.getenv('DB_PORT', 3306))
}


# ─── DB Helper ───────────────────────────────────────────────────────────────
def get_db_connection():
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        return conn
    except Error as e:
        print(f"Database connection error: {e}")
        return None


def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()


# ─── JWT Auth Decorator ──────────────────────────────────────────────────────
def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not token:
            return jsonify({'error': 'Token is missing'}), 401
        try:
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            request.user_id = data['user_id']
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Token has expired'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'error': 'Invalid token'}), 401
        return f(*args, **kwargs)
    return decorated


# ─── Serve Frontend ──────────────────────────────────────────────────────────
@app.route('/')
def index():
    return send_from_directory('../frontend/templates', 'index.html')


@app.route('/static/<path:filename>')
def static_files(filename):
    return send_from_directory('../frontend/static', filename)


# ═══════════════════════════════════════════════════════════════════════════════
#  AUTH ROUTES
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json()
    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    age = data.get('age')
    weight = data.get('weight')
    height = data.get('height')
    gender = data.get('gender', 'other')
    activity_level = data.get('activity_level', 'moderate')
    goal = data.get('goal', 'maintain')

    if not all([name, email, password]):
        return jsonify({'error': 'Name, email and password are required'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute('SELECT id FROM users WHERE email = %s', (email,))
        if cursor.fetchone():
            return jsonify({'error': 'Email already registered'}), 409

        hashed = hash_password(password)
        cursor.execute(
            '''INSERT INTO users (name, email, password, age, weight_kg, height_cm, gender, activity_level, goal)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)''',
            (name, email, hashed, age, weight, height, gender, activity_level, goal)
        )
        conn.commit()
        user_id = cursor.lastrowid

        token = jwt.encode({
            'user_id': user_id,
            'exp': datetime.datetime.utcnow() + datetime.timedelta(days=7)
        }, app.config['SECRET_KEY'], algorithm='HS256')

        return jsonify({'message': 'Registration successful', 'token': token, 'user': {'id': user_id, 'name': name, 'email': email}}), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not email or not password:
        return jsonify({'error': 'Email and password are required'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute('SELECT * FROM users WHERE email = %s AND password = %s', (email, hash_password(password)))
        user = cursor.fetchone()
        if not user:
            return jsonify({'error': 'Invalid email or password'}), 401

        token = jwt.encode({
            'user_id': user['id'],
            'exp': datetime.datetime.utcnow() + datetime.timedelta(days=7)
        }, app.config['SECRET_KEY'], algorithm='HS256')

        return jsonify({
            'message': 'Login successful',
            'token': token,
            'user': {'id': user['id'], 'name': user['name'], 'email': user['email'],
                     'goal': user['goal'], 'activity_level': user['activity_level']}
        })
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


# ═══════════════════════════════════════════════════════════════════════════════
#  USER PROFILE
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/user/profile', methods=['GET'])
@token_required
def get_profile():
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute('SELECT id, name, email, age, weight_kg, height_cm, gender, activity_level, goal, created_at FROM users WHERE id = %s', (request.user_id,))
        user = cursor.fetchone()
        if not user:
            return jsonify({'error': 'User not found'}), 404

        # Calculate BMI and TDEE
        if user['weight_kg'] and user['height_cm']:
            h_m = user['height_cm'] / 100
            user['bmi'] = round(user['weight_kg'] / (h_m ** 2), 1)
            user['tdee'] = calculate_tdee(user)
            user['daily_calories'] = adjust_calories_for_goal(user['tdee'], user['goal'])

        if user.get('created_at'):
            user['created_at'] = str(user['created_at'])
        return jsonify(user)
    finally:
        cursor.close()
        conn.close()


@app.route('/api/user/profile', methods=['PUT'])
@token_required
def update_profile():
    data = request.get_json()
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor()
        cursor.execute(
            '''UPDATE users SET name=%s, age=%s, weight_kg=%s, height_cm=%s,
               gender=%s, activity_level=%s, goal=%s WHERE id=%s''',
            (data.get('name'), data.get('age'), data.get('weight_kg'),
             data.get('height_cm'), data.get('gender'), data.get('activity_level'),
             data.get('goal'), request.user_id)
        )
        conn.commit()
        return jsonify({'message': 'Profile updated successfully'})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


def calculate_tdee(user):
    w, h, a = user.get('weight_kg'), user.get('height_cm'), user.get('age')
    if not all([w, h, a]):
        return 2000
    gender = user.get('gender', 'other')
    if gender == 'male':
        bmr = 10 * w + 6.25 * h - 5 * a + 5
    elif gender == 'female':
        bmr = 10 * w + 6.25 * h - 5 * a - 161
    else:
        bmr = 10 * w + 6.25 * h - 5 * a - 78

    multipliers = {'sedentary': 1.2, 'light': 1.375, 'moderate': 1.55, 'active': 1.725, 'very_active': 1.9}
    return round(bmr * multipliers.get(user.get('activity_level', 'moderate'), 1.55))


def adjust_calories_for_goal(tdee, goal):
    adjustments = {'lose_weight': -500, 'gain_muscle': 300, 'maintain': 0}
    return tdee + adjustments.get(goal, 0)


# ═══════════════════════════════════════════════════════════════════════════════
#  FOOD DATABASE
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/foods', methods=['GET'])
@token_required
def get_foods():
    search = request.args.get('search', '')
    category = request.args.get('category', '')
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 20))
    offset = (page - 1) * per_page

    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor(dictionary=True)
        query = 'SELECT * FROM foods WHERE 1=1'
        params = []
        if search:
            query += ' AND name LIKE %s'
            params.append(f'%{search}%')
        if category:
            query += ' AND category = %s'
            params.append(category)

        cursor.execute(query.replace('SELECT *', 'SELECT COUNT(*)'), params)
        total = cursor.fetchone()['COUNT(*)']

        query += ' ORDER BY name LIMIT %s OFFSET %s'
        params.extend([per_page, offset])
        cursor.execute(query, params)
        foods = cursor.fetchall()
        return jsonify({'foods': foods, 'total': total, 'page': page, 'per_page': per_page, 'pages': (total + per_page - 1) // per_page})
    finally:
        cursor.close()
        conn.close()


@app.route('/api/foods/<int:food_id>', methods=['GET'])
@token_required
def get_food(food_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute('SELECT * FROM foods WHERE id = %s', (food_id,))
        food = cursor.fetchone()
        if not food:
            return jsonify({'error': 'Food not found'}), 404
        return jsonify(food)
    finally:
        cursor.close()
        conn.close()


@app.route('/api/foods', methods=['POST'])
@token_required
def add_custom_food():
    data = request.get_json()
    required = ['name', 'calories_per_100g', 'protein_g', 'carbs_g', 'fat_g']
    if not all(data.get(f) is not None for f in required):
        return jsonify({'error': 'Missing required fields'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor()
        cursor.execute(
            '''INSERT INTO foods (name, category, calories_per_100g, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg, created_by)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)''',
            (data['name'], data.get('category', 'custom'), data['calories_per_100g'],
             data['protein_g'], data['carbs_g'], data['fat_g'],
             data.get('fiber_g', 0), data.get('sugar_g', 0), data.get('sodium_mg', 0), request.user_id)
        )
        conn.commit()
        return jsonify({'message': 'Food added successfully', 'id': cursor.lastrowid}), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


# ═══════════════════════════════════════════════════════════════════════════════
#  MEAL PLANS
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/meal-plans', methods=['GET'])
@token_required
def get_meal_plans():
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            'SELECT * FROM meal_plans WHERE user_id = %s ORDER BY plan_date DESC LIMIT 30',
            (request.user_id,)
        )
        plans = cursor.fetchall()
        for p in plans:
            p['plan_date'] = str(p['plan_date'])
            if p.get('created_at'):
                p['created_at'] = str(p['created_at'])
        return jsonify({'meal_plans': plans})
    finally:
        cursor.close()
        conn.close()


@app.route('/api/meal-plans', methods=['POST'])
@token_required
def create_meal_plan():
    data = request.get_json()
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor()
        cursor.execute(
            'INSERT INTO meal_plans (user_id, plan_date, name, notes) VALUES (%s, %s, %s, %s)',
            (request.user_id, data.get('plan_date', datetime.date.today()),
             data.get('name', 'My Meal Plan'), data.get('notes', ''))
        )
        conn.commit()
        plan_id = cursor.lastrowid
        return jsonify({'message': 'Meal plan created', 'id': plan_id}), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/meal-plans/<int:plan_id>', methods=['GET'])
@token_required
def get_meal_plan(plan_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute('SELECT * FROM meal_plans WHERE id = %s AND user_id = %s', (plan_id, request.user_id))
        plan = cursor.fetchone()
        if not plan:
            return jsonify({'error': 'Meal plan not found'}), 404

        plan['plan_date'] = str(plan['plan_date'])
        if plan.get('created_at'):
            plan['created_at'] = str(plan['created_at'])

        cursor.execute(
            '''SELECT mi.*, f.name AS food_name, f.calories_per_100g, f.protein_g, f.carbs_g,
                      f.fat_g, f.fiber_g,
                      ROUND(f.calories_per_100g * mi.quantity_g / 100, 1) AS total_calories,
                      ROUND(f.protein_g * mi.quantity_g / 100, 1) AS total_protein,
                      ROUND(f.carbs_g * mi.quantity_g / 100, 1) AS total_carbs,
                      ROUND(f.fat_g * mi.quantity_g / 100, 1) AS total_fat
               FROM meal_items mi JOIN foods f ON mi.food_id = f.id
               WHERE mi.meal_plan_id = %s ORDER BY mi.meal_type, mi.id''',
            (plan_id,)
        )
        items = cursor.fetchall()
        plan['items'] = items

        totals = {'calories': 0, 'protein': 0, 'carbs': 0, 'fat': 0}
        for item in items:
            totals['calories'] += item.get('total_calories') or 0
            totals['protein'] += item.get('total_protein') or 0
            totals['carbs'] += item.get('total_carbs') or 0
            totals['fat'] += item.get('total_fat') or 0
        plan['totals'] = {k: round(v, 1) for k, v in totals.items()}

        return jsonify(plan)
    finally:
        cursor.close()
        conn.close()


@app.route('/api/meal-plans/<int:plan_id>', methods=['DELETE'])
@token_required
def delete_meal_plan(plan_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor()
        cursor.execute('DELETE FROM meal_plans WHERE id = %s AND user_id = %s', (plan_id, request.user_id))
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({'error': 'Meal plan not found'}), 404
        return jsonify({'message': 'Meal plan deleted'})
    finally:
        cursor.close()
        conn.close()


# ═══════════════════════════════════════════════════════════════════════════════
#  MEAL ITEMS
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/meal-plans/<int:plan_id>/items', methods=['POST'])
@token_required
def add_meal_item(plan_id):
    data = request.get_json()
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute('SELECT id FROM meal_plans WHERE id = %s AND user_id = %s', (plan_id, request.user_id))
        if not cursor.fetchone():
            return jsonify({'error': 'Meal plan not found'}), 404

        cursor.execute(
            '''INSERT INTO meal_items (meal_plan_id, food_id, meal_type, quantity_g)
               VALUES (%s, %s, %s, %s)''',
            (plan_id, data['food_id'], data.get('meal_type', 'breakfast'), data.get('quantity_g', 100))
        )
        conn.commit()
        return jsonify({'message': 'Item added', 'id': cursor.lastrowid}), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/meal-items/<int:item_id>', methods=['DELETE'])
@token_required
def delete_meal_item(item_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor()
        cursor.execute(
            '''DELETE mi FROM meal_items mi
               JOIN meal_plans mp ON mi.meal_plan_id = mp.id
               WHERE mi.id = %s AND mp.user_id = %s''',
            (item_id, request.user_id)
        )
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({'error': 'Item not found'}), 404
        return jsonify({'message': 'Item removed'})
    finally:
        cursor.close()
        conn.close()


# ═══════════════════════════════════════════════════════════════════════════════
#  NUTRITION LOGS (Daily Tracking)
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/logs', methods=['GET'])
@token_required
def get_logs():
    date = request.args.get('date', str(datetime.date.today()))
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            '''SELECT nl.*, f.name AS food_name,
                      ROUND(f.calories_per_100g * nl.quantity_g / 100, 1) AS calories,
                      ROUND(f.protein_g * nl.quantity_g / 100, 1) AS protein,
                      ROUND(f.carbs_g * nl.quantity_g / 100, 1) AS carbs,
                      ROUND(f.fat_g * nl.quantity_g / 100, 1) AS fat
               FROM nutrition_logs nl JOIN foods f ON nl.food_id = f.id
               WHERE nl.user_id = %s AND nl.log_date = %s ORDER BY nl.meal_type, nl.id''',
            (request.user_id, date)
        )
        logs = cursor.fetchall()
        for l in logs:
            l['log_date'] = str(l['log_date'])
            if l.get('created_at'):
                l['created_at'] = str(l['created_at'])

        totals = {'calories': 0, 'protein': 0, 'carbs': 0, 'fat': 0}
        for l in logs:
            for k in totals:
                totals[k] += l.get(k) or 0

        return jsonify({'logs': logs, 'date': date, 'totals': {k: round(v, 1) for k, v in totals.items()}})
    finally:
        cursor.close()
        conn.close()


@app.route('/api/logs', methods=['POST'])
@token_required
def add_log():
    data = request.get_json()
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor()
        cursor.execute(
            '''INSERT INTO nutrition_logs (user_id, food_id, meal_type, quantity_g, log_date)
               VALUES (%s, %s, %s, %s, %s)''',
            (request.user_id, data['food_id'], data.get('meal_type', 'breakfast'),
             data.get('quantity_g', 100), data.get('log_date', str(datetime.date.today())))
        )
        conn.commit()
        return jsonify({'message': 'Food logged', 'id': cursor.lastrowid}), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/logs/<int:log_id>', methods=['DELETE'])
@token_required
def delete_log(log_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor()
        cursor.execute('DELETE FROM nutrition_logs WHERE id = %s AND user_id = %s', (log_id, request.user_id))
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({'error': 'Log entry not found'}), 404
        return jsonify({'message': 'Log entry deleted'})
    finally:
        cursor.close()
        conn.close()


@app.route('/api/logs/weekly', methods=['GET'])
@token_required
def get_weekly_logs():
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            '''SELECT nl.log_date,
                      ROUND(SUM(f.calories_per_100g * nl.quantity_g / 100), 1) AS total_calories,
                      ROUND(SUM(f.protein_g * nl.quantity_g / 100), 1) AS total_protein,
                      ROUND(SUM(f.carbs_g * nl.quantity_g / 100), 1) AS total_carbs,
                      ROUND(SUM(f.fat_g * nl.quantity_g / 100), 1) AS total_fat
               FROM nutrition_logs nl JOIN foods f ON nl.food_id = f.id
               WHERE nl.user_id = %s AND nl.log_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
               GROUP BY nl.log_date ORDER BY nl.log_date''',
            (request.user_id,)
        )
        rows = cursor.fetchall()
        for r in rows:
            r['log_date'] = str(r['log_date'])
        return jsonify({'weekly_data': rows})
    finally:
        cursor.close()
        conn.close()


# ═══════════════════════════════════════════════════════════════════════════════
#  WATER TRACKING
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/water', methods=['GET'])
@token_required
def get_water():
    date = request.args.get('date', str(datetime.date.today()))
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            'SELECT COALESCE(SUM(amount_ml), 0) AS total_ml FROM water_logs WHERE user_id = %s AND log_date = %s',
            (request.user_id, date)
        )
        result = cursor.fetchone()
        return jsonify({'date': date, 'total_ml': result['total_ml'], 'glasses': round(result['total_ml'] / 250, 1)})
    finally:
        cursor.close()
        conn.close()


@app.route('/api/water', methods=['POST'])
@token_required
def add_water():
    data = request.get_json()
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor()
        cursor.execute(
            'INSERT INTO water_logs (user_id, amount_ml, log_date) VALUES (%s, %s, %s)',
            (request.user_id, data.get('amount_ml', 250), data.get('log_date', str(datetime.date.today())))
        )
        conn.commit()
        return jsonify({'message': 'Water logged'}), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


# ═══════════════════════════════════════════════════════════════════════════════
#  DASHBOARD STATS
# ═══════════════════════════════════════════════════════════════════════════════

@app.route('/api/dashboard', methods=['GET'])
@token_required
def dashboard():
    today = str(datetime.date.today())
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    try:
        cursor = conn.cursor(dictionary=True)

        # User info
        cursor.execute(
            'SELECT name, weight_kg, height_cm, age, gender, activity_level, goal FROM users WHERE id = %s',
            (request.user_id,)
        )
        user = cursor.fetchone()
        tdee = calculate_tdee(user)
        daily_target = adjust_calories_for_goal(tdee, user.get('goal', 'maintain'))

        # Today's nutrition
        cursor.execute(
            '''SELECT COALESCE(ROUND(SUM(f.calories_per_100g * nl.quantity_g / 100), 1), 0) AS calories,
                      COALESCE(ROUND(SUM(f.protein_g * nl.quantity_g / 100), 1), 0) AS protein,
                      COALESCE(ROUND(SUM(f.carbs_g * nl.quantity_g / 100), 1), 0) AS carbs,
                      COALESCE(ROUND(SUM(f.fat_g * nl.quantity_g / 100), 1), 0) AS fat
               FROM nutrition_logs nl JOIN foods f ON nl.food_id = f.id
               WHERE nl.user_id = %s AND nl.log_date = %s''',
            (request.user_id, today)
        )
        today_nutrition = cursor.fetchone()

        # Water today
        cursor.execute(
            'SELECT COALESCE(SUM(amount_ml), 0) AS total_ml FROM water_logs WHERE user_id = %s AND log_date = %s',
            (request.user_id, today)
        )
        water = cursor.fetchone()

        # Active meal plans
        cursor.execute(
            'SELECT COUNT(*) AS count FROM meal_plans WHERE user_id = %s',
            (request.user_id,)
        )
        plans_count = cursor.fetchone()['count']

        return jsonify({
            'user_name': user['name'],
            'daily_target': daily_target,
            'tdee': tdee,
            'goal': user.get('goal', 'maintain'),
            'today': {
                'nutrition': today_nutrition,
                'water_ml': water['total_ml'],
                'date': today
            },
            'meal_plans_count': plans_count
        })
    finally:
        cursor.close()
        conn.close()


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
