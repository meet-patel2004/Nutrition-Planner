-- ============================================================
--  Nutrition Planner – Database Schema & Seed Data
-- ============================================================

CREATE DATABASE IF NOT EXISTS nutrition_planner
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE nutrition_planner;

-- ─── Users ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(100)  NOT NULL,
    email           VARCHAR(150)  NOT NULL UNIQUE,
    password        VARCHAR(255)  NOT NULL,
    age             INT,
    weight_kg       DECIMAL(5,2),
    height_cm       DECIMAL(5,2),
    gender          ENUM('male','female','other') DEFAULT 'other',
    activity_level  ENUM('sedentary','light','moderate','active','very_active') DEFAULT 'moderate',
    goal            ENUM('lose_weight','maintain','gain_muscle') DEFAULT 'maintain',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_email (email)
) ENGINE=InnoDB;

-- ─── Food Database ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS foods (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    name                VARCHAR(150) NOT NULL,
    category            VARCHAR(80)  DEFAULT 'general',
    calories_per_100g   DECIMAL(7,2) NOT NULL,
    protein_g           DECIMAL(6,2) DEFAULT 0,
    carbs_g             DECIMAL(6,2) DEFAULT 0,
    fat_g               DECIMAL(6,2) DEFAULT 0,
    fiber_g             DECIMAL(6,2) DEFAULT 0,
    sugar_g             DECIMAL(6,2) DEFAULT 0,
    sodium_mg           DECIMAL(7,2) DEFAULT 0,
    created_by          INT NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_name (name),
    INDEX idx_category (category)
) ENGINE=InnoDB;

-- ─── Meal Plans ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS meal_plans (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT          NOT NULL,
    plan_date   DATE         NOT NULL,
    name        VARCHAR(100) DEFAULT 'My Meal Plan',
    notes       TEXT,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_date (user_id, plan_date)
) ENGINE=InnoDB;

-- ─── Meal Items ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS meal_items (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    meal_plan_id    INT NOT NULL,
    food_id         INT NOT NULL,
    meal_type       ENUM('breakfast','lunch','dinner','snack') DEFAULT 'breakfast',
    quantity_g      DECIMAL(7,2) DEFAULT 100,
    FOREIGN KEY (meal_plan_id) REFERENCES meal_plans(id) ON DELETE CASCADE,
    FOREIGN KEY (food_id)      REFERENCES foods(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ─── Daily Nutrition Logs ────────────────────────────────────
CREATE TABLE IF NOT EXISTS nutrition_logs (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT  NOT NULL,
    food_id     INT  NOT NULL,
    meal_type   ENUM('breakfast','lunch','dinner','snack') DEFAULT 'breakfast',
    quantity_g  DECIMAL(7,2) DEFAULT 100,
    log_date    DATE NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (food_id) REFERENCES foods(id) ON DELETE CASCADE,
    INDEX idx_user_date (user_id, log_date)
) ENGINE=InnoDB;

-- ─── Water Logs ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS water_logs (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT  NOT NULL,
    amount_ml   INT  DEFAULT 250,
    log_date    DATE NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_date (user_id, log_date)
) ENGINE=InnoDB;


-- ============================================================
--  Seed Data – Common Foods
-- ============================================================

INSERT INTO foods (name, category, calories_per_100g, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg) VALUES
-- Grains & Cereals
('White Rice (cooked)',       'grains',    130, 2.7,  28.2, 0.3, 0.4,  0.1,  1.0),
('Brown Rice (cooked)',       'grains',    112, 2.6,  23.5, 0.9, 1.8,  0.4,  5.0),
('Oats (rolled, dry)',        'grains',    389, 16.9, 66.3, 6.9, 10.6, 0.0,  6.0),
('Whole Wheat Bread',         'grains',    247, 13.0, 41.3, 4.2, 6.0,  5.0, 400.0),
('White Bread',               'grains',    265, 9.0,  49.0, 3.2, 2.7,  5.2, 491.0),
('Quinoa (cooked)',           'grains',    120, 4.4,  21.3, 1.9, 2.8,  0.9,  7.0),
('Pasta (cooked)',            'grains',    131, 5.0,  25.1, 1.1, 1.8,  0.6,  1.0),

-- Proteins
('Chicken Breast (cooked)',   'protein',   165, 31.0,  0.0, 3.6, 0.0,  0.0, 74.0),
('Salmon (cooked)',           'protein',   206, 28.8,  0.0, 9.7, 0.0,  0.0, 59.0),
('Eggs (whole)',              'protein',   143, 12.6,  0.7, 9.5, 0.0,  0.4, 142.0),
('Tuna (canned in water)',    'protein',   116, 25.5,  0.0, 0.8, 0.0,  0.0, 337.0),
('Beef (lean, cooked)',       'protein',   215, 26.3,  0.0,11.7, 0.0,  0.0, 60.0),
('Tofu (firm)',               'protein',    76,  8.0,  1.9, 4.8, 0.3,  0.5,  7.0),
('Greek Yogurt (plain)',      'dairy',      59, 10.0,  3.6, 0.4, 0.0,  3.2, 36.0),
('Cottage Cheese (low-fat)',  'dairy',      72, 12.4,  2.7, 1.0, 0.0,  2.7, 321.0),
('Lentils (cooked)',          'legumes',   116,  9.0, 20.1, 0.4, 7.9,  1.8,  2.0),
('Chickpeas (cooked)',        'legumes',   164,  8.9, 27.4, 2.6, 7.6,  4.8, 24.0),
('Black Beans (cooked)',      'legumes',   132,  8.9, 23.7, 0.5, 8.7,  0.3,  1.0),

-- Vegetables
('Broccoli',                  'vegetables', 34,  2.8,  6.6, 0.4, 2.6,  1.7, 33.0),
('Spinach',                   'vegetables', 23,  2.9,  3.6, 0.4, 2.2,  0.4, 79.0),
('Sweet Potato (cooked)',     'vegetables', 90,  2.0, 20.7, 0.1, 3.3,  4.2, 36.0),
('Carrot',                    'vegetables', 41,  0.9,  9.6, 0.2, 2.8,  4.7, 69.0),
('Tomato',                    'vegetables', 18,  0.9,  3.9, 0.2, 1.2,  2.6,  5.0),
('Cucumber',                  'vegetables', 15,  0.7,  3.6, 0.1, 0.5,  1.7,  2.0),
('Bell Pepper (red)',         'vegetables', 31,  1.0,  6.0, 0.3, 2.1,  4.2,  4.0),
('Avocado',                   'vegetables',160,  2.0,  9.0,14.7, 6.7,  0.7,  7.0),
('Kale',                      'vegetables', 49,  4.3,  8.8, 0.9, 3.6,  2.3, 38.0),
('Mushrooms (white)',         'vegetables', 22,  3.1,  3.3, 0.3, 1.0,  2.0,  5.0),

-- Fruits
('Banana',                    'fruits',     89,  1.1, 22.8, 0.3, 2.6, 12.2,  1.0),
('Apple',                     'fruits',     52,  0.3, 13.8, 0.2, 2.4, 10.4,  1.0),
('Orange',                    'fruits',     47,  0.9, 11.8, 0.1, 2.4,  9.4,  0.0),
('Strawberries',              'fruits',     32,  0.7,  7.7, 0.3, 2.0,  4.9,  1.0),
('Blueberries',               'fruits',     57,  0.7, 14.5, 0.3, 2.4,  9.9,  1.0),
('Mango',                     'fruits',     60,  0.8, 15.0, 0.4, 1.6, 13.7,  1.0),
('Grapes',                    'fruits',     69,  0.7, 18.1, 0.2, 0.9, 15.5,  2.0),
('Watermelon',                'fruits',     30,  0.6,  7.6, 0.2, 0.4,  6.2,  1.0),

-- Dairy
('Whole Milk',                'dairy',      61,  3.2,  4.8, 3.3, 0.0,  5.1, 44.0),
('Cheddar Cheese',            'dairy',     402, 24.9,  1.3,33.1, 0.0,  0.5, 621.0),
('Butter',                    'dairy',     717,  0.9,  0.1,81.1, 0.0,  0.1, 714.0),

-- Nuts & Seeds
('Almonds',                   'nuts',      579, 21.2, 21.6,49.9, 12.5, 4.4,  1.0),
('Walnuts',                   'nuts',      654, 15.2, 13.7,65.2,  6.7, 2.6,  2.0),
('Peanut Butter',             'nuts',      588, 25.1, 19.6,50.4,  6.0, 9.2, 429.0),
('Chia Seeds',                'nuts',      486, 16.5, 42.1,30.7, 34.4, 0.0,  16.0),
('Flaxseeds',                 'nuts',      534, 18.3, 28.9,42.2, 27.3, 1.6,  30.0),

-- Oils & Fats
('Olive Oil',                 'oils',      884,  0.0,  0.0,100.0, 0.0, 0.0,  2.0),
('Coconut Oil',               'oils',      892,  0.0,  0.0,99.1,  0.0, 0.0,  0.0),

-- Beverages
('Orange Juice',              'beverages',  45,  0.7, 10.4, 0.2, 0.2,  8.4,  1.0),
('Whole Milk Latte (std)',    'beverages',  66,  3.8,  6.0, 2.9, 0.0,  5.5, 52.0),
('Green Tea (brewed)',        'beverages',   1,  0.0,  0.0, 0.0, 0.0,  0.0,  0.0),

-- Snacks
('Dark Chocolate (70%+)',     'snacks',    598,  7.8, 45.9,42.6,  10.9, 24.0, 20.0),
('Popcorn (air-popped)',      'snacks',    387, 12.9, 77.8, 4.5, 14.5,  0.9,  8.0),
('Rice Cakes',                'snacks',    387,  8.2, 80.9, 2.9,  4.0,  0.0, 275.0),
('Hummus',                    'snacks',    166,  7.9, 14.3, 9.6,  6.0,  0.3, 298.0);
