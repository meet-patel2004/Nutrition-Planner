/* ═══════════════════════════════════════════════════════════
   NutriPlan – Frontend Application Logic
   ═══════════════════════════════════════════════════════════ */

const API = '';          // Flask on same origin
let TOKEN = localStorage.getItem('np_token') || null;
let currentPage = 'dashboard';
let logMealType = 'breakfast';
let activePlanId = null;
let foodsPage = 1;
let searchTimer = null;
let modalFoodTimer = null;
let planFoodTimer = null;
let selectedFood = null;
let selectedPlanFood = null;

// ── API helper ────────────────────────────────────────────────
async function api(method, path, body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (TOKEN) opts.headers['Authorization'] = `Bearer ${TOKEN}`;
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${API}${path}`, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

// ── Toast ─────────────────────────────────────────────────────
function toast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast' + (isError ? ' error' : '');
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 3000);
}

// ── Init ──────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  if (TOKEN) {
    showApp();
  } else {
    document.getElementById('auth-screen').classList.add('active');
  }
  document.getElementById('log-date-picker').value = todayStr();
  document.getElementById('plan-date-input').value = todayStr();
  setDashDate();
});

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

function setDashDate() {
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const d = new Date();
  document.getElementById('dash-date').textContent =
    `${days[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

  const hour = d.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('dash-greeting').textContent = `${greeting}! 👋`;
}

// ═══════════════════════════════════════════════════════════════
//  AUTH
// ═══════════════════════════════════════════════════════════════

function showLogin() {
  document.getElementById('login-form').classList.remove('hidden');
  document.getElementById('register-form').classList.add('hidden');
}

function showRegister() {
  document.getElementById('register-form').classList.remove('hidden');
  document.getElementById('login-form').classList.add('hidden');
}

async function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  errEl.classList.add('hidden');

  if (!email || !password) {
    errEl.textContent = 'Please enter email and password.';
    errEl.classList.remove('hidden');
    return;
  }

  try {
    const data = await api('POST', '/api/auth/login', { email, password });
    TOKEN = data.token;
    localStorage.setItem('np_token', TOKEN);
    showApp();
  } catch (e) {
    errEl.textContent = e.message;
    errEl.classList.remove('hidden');
  }
}

async function handleRegister() {
  const name     = document.getElementById('reg-name').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const errEl    = document.getElementById('register-error');
  errEl.classList.add('hidden');

  if (!name || !email || !password) {
    errEl.textContent = 'Name, email and password are required.';
    errEl.classList.remove('hidden');
    return;
  }

  try {
    const data = await api('POST', '/api/auth/register', {
      name, email, password,
      age:            parseInt(document.getElementById('reg-age').value) || null,
      weight:         parseFloat(document.getElementById('reg-weight').value) || null,
      height:         parseFloat(document.getElementById('reg-height').value) || null,
      gender:         document.getElementById('reg-gender').value,
      activity_level: document.getElementById('reg-activity').value,
      goal:           document.getElementById('reg-goal').value
    });
    TOKEN = data.token;
    localStorage.setItem('np_token', TOKEN);
    showApp();
  } catch (e) {
    errEl.textContent = e.message;
    errEl.classList.remove('hidden');
  }
}

function handleLogout() {
  TOKEN = null;
  localStorage.removeItem('np_token');
  document.getElementById('app-screen').classList.remove('active');
  document.getElementById('auth-screen').classList.add('active');
  showLogin();
}

// ═══════════════════════════════════════════════════════════════
//  APP SHELL
// ═══════════════════════════════════════════════════════════════

function showApp() {
  document.getElementById('auth-screen').classList.remove('active');
  document.getElementById('app-screen').classList.add('active');
  loadDashboard();
  loadProfile();
  setDashDate();
}

function navigate(page) {
  currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');

  // Close mobile menu
  document.querySelector('.sidebar')?.classList.remove('open');

  if (page === 'dashboard') loadDashboard();
  if (page === 'log') loadDailyLog();
  if (page === 'plans') loadMealPlans();
  if (page === 'foods') searchFoods();
  if (page === 'profile') loadProfile();
}

function toggleMobileMenu() {
  document.querySelector('.sidebar').classList.toggle('open');
}

// ═══════════════════════════════════════════════════════════════
//  DASHBOARD
// ═══════════════════════════════════════════════════════════════

async function loadDashboard() {
  try {
    const dash = await api('GET', '/api/dashboard');
    const n = dash.today.nutrition;
    const target = dash.daily_target;

    // Ring
    const consumed = n.calories || 0;
    const pct = Math.min(consumed / target, 1);
    const circumference = 2 * Math.PI * 80; // r=80
    const offset = circumference * (1 - pct);

    document.getElementById('ring-consumed').textContent = Math.round(consumed);
    document.getElementById('ring-target').textContent = `of ${target} kcal`;
    document.getElementById('calorie-ring').style.strokeDashoffset = offset;

    // Change ring color when over target
    const ring = document.getElementById('calorie-ring');
    ring.style.stroke = pct >= 1 ? '#f74f7a' : pct >= 0.85 ? '#d4a853' : '#5fa882';

    // Macros
    const macroTargets = { protein: target * 0.0625, carbs: target * 0.125, fat: target * 0.0278 };
    document.getElementById('dash-protein').textContent = `${n.protein || 0}g`;
    document.getElementById('dash-carbs').textContent   = `${n.carbs || 0}g`;
    document.getElementById('dash-fat').textContent     = `${n.fat || 0}g`;
    document.getElementById('dash-water').textContent   = `${dash.today.water_ml || 0} ml`;

    document.getElementById('dash-protein-bar').style.width = Math.min((n.protein / macroTargets.protein) * 100, 100) + '%';
    document.getElementById('dash-carbs-bar').style.width   = Math.min((n.carbs / macroTargets.carbs) * 100, 100) + '%';
    document.getElementById('dash-fat-bar').style.width     = Math.min((n.fat / macroTargets.fat) * 100, 100) + '%';
    document.getElementById('dash-water-bar').style.width   = Math.min(((dash.today.water_ml || 0) / 2000) * 100, 100) + '%';

    // Nav name
    document.getElementById('nav-user-name').textContent = dash.user_name;
    document.getElementById('nav-avatar').textContent    = dash.user_name[0].toUpperCase();

    loadWeeklyChart();
  } catch (e) {
    console.error('Dashboard error:', e);
  }
}

async function loadWeeklyChart() {
  try {
    const data = await api('GET', '/api/logs/weekly');
    const rows = data.weekly_data;
    const chart = document.getElementById('weekly-chart');

    if (!rows.length) { chart.innerHTML = '<p style="color:var(--text-muted);font-size:.85rem;text-align:center;padding:2rem;">No data yet for this week</p>'; return; }

    const max = Math.max(...rows.map(r => r.total_calories), 1);
    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

    chart.innerHTML = rows.map(r => {
      const pct = (r.total_calories / max) * 140;
      const d = new Date(r.log_date + 'T12:00:00');
      return `<div class="bar-col">
        <div class="bar-val">${Math.round(r.total_calories)}</div>
        <div class="bar-fill" style="height:${pct}px"></div>
        <div class="bar-label">${days[d.getDay()]}</div>
      </div>`;
    }).join('');
  } catch (e) { console.error('Weekly chart error:', e); }
}

async function addWaterQuick() {
  try {
    await api('POST', '/api/water', { amount_ml: 250 });
    toast('💧 Water logged!');
    loadDashboard();
  } catch (e) { toast(e.message, true); }
}

// ═══════════════════════════════════════════════════════════════
//  DAILY LOG
// ═══════════════════════════════════════════════════════════════

async function loadDailyLog() {
  const date = document.getElementById('log-date-picker').value || todayStr();
  try {
    const [logData, waterData] = await Promise.all([
      api('GET', `/api/logs?date=${date}`),
      api('GET', `/api/water?date=${date}`)
    ]);

    const grouped = { breakfast: [], lunch: [], dinner: [], snack: [] };
    logData.logs.forEach(item => grouped[item.meal_type]?.push(item));

    const mealMeta = {
      breakfast: { label: 'Breakfast', emoji: '☀️' },
      lunch:     { label: 'Lunch',     emoji: '🌿' },
      dinner:    { label: 'Dinner',    emoji: '🌙' },
      snack:     { label: 'Snack',     emoji: '🍎' }
    };

    const container = document.getElementById('meal-sections');
    container.innerHTML = Object.entries(mealMeta).map(([type, meta]) => {
      const items = grouped[type];
      const sectionCal = items.reduce((s, i) => s + (i.calories || 0), 0);
      return `
        <div class="meal-section">
          <div class="meal-section-header">
            <div class="meal-section-title">
              <span class="meal-emoji">${meta.emoji}</span>
              <span>${meta.label}</span>
              <span class="meal-cal-badge">${Math.round(sectionCal)} kcal</span>
            </div>
            <button class="meal-add-btn" onclick="openLogFoodModal('${type}')">+ Add</button>
          </div>
          <div class="meal-items-list">
            ${items.length ? items.map(item => `
              <div class="log-item">
                <div>
                  <div class="log-item-name">${item.food_name}</div>
                  <div class="log-item-qty">${item.quantity_g}g</div>
                </div>
                <div class="log-item-macros">
                  <span class="log-item-cal">${item.calories} kcal</span>
                  <span class="log-item-p">P:${item.protein}g</span>
                  <span class="log-item-c">C:${item.carbs}g</span>
                  <span class="log-item-f">F:${item.fat}g</span>
                </div>
                <button class="log-del-btn" onclick="deleteLogItem(${item.id})">✕</button>
              </div>`).join('') : '<p style="color:var(--text-muted);font-size:.85rem;padding:.5rem 0">Nothing logged yet</p>'}
          </div>
        </div>`;
    }).join('');

    // Water
    document.getElementById('log-water-amount').textContent = `${waterData.total_ml || 0} ml`;

    // Totals bar
    const t = logData.totals;
    if (logData.logs.length) {
      document.getElementById('log-total-cal').textContent   = Math.round(t.calories);
      document.getElementById('log-total-pro').textContent   = t.protein;
      document.getElementById('log-total-carbs').textContent = t.carbs;
      document.getElementById('log-total-fat').textContent   = t.fat;
      document.getElementById('log-totals-bar').classList.remove('hidden');
    } else {
      document.getElementById('log-totals-bar').classList.add('hidden');
    }
  } catch (e) { toast(e.message, true); }
}

async function logWater(ml) {
  const date = document.getElementById('log-date-picker').value || todayStr();
  try {
    await api('POST', '/api/water', { amount_ml: ml, log_date: date });
    toast(`💧 +${ml}ml logged`);
    loadDailyLog();
    if (currentPage === 'dashboard') loadDashboard();
  } catch (e) { toast(e.message, true); }
}

async function deleteLogItem(id) {
  try {
    await api('DELETE', `/api/logs/${id}`);
    toast('Item removed');
    loadDailyLog();
    if (currentPage === 'dashboard') loadDashboard();
  } catch (e) { toast(e.message, true); }
}

// ═══════════════════════════════════════════════════════════════
//  MEAL PLANS
// ═══════════════════════════════════════════════════════════════

async function loadMealPlans() {
  try {
    const data = await api('GET', '/api/meal-plans');
    const grid = document.getElementById('plans-grid');

    if (!data.meal_plans.length) {
      grid.innerHTML = `<div class="empty-state"><div class="empty-icon">📅</div>
        <p>No meal plans yet.</p>
        <button class="btn-primary" onclick="openCreatePlanModal()">Create your first plan</button></div>`;
      return;
    }

    grid.innerHTML = data.meal_plans.map(p => `
      <div class="plan-card" onclick="viewPlanDetail(${p.id})">
        <div class="plan-card-date">${formatDate(p.plan_date)}</div>
        <div class="plan-card-name">${p.name}</div>
        <div class="plan-card-notes">${p.notes || 'No notes'}</div>
        <div class="plan-card-footer">
          <div class="plan-card-action">
            <button class="btn-secondary" onclick="event.stopPropagation();viewPlanDetail(${p.id})">View</button>
            <button class="btn-danger" onclick="event.stopPropagation();deletePlan(${p.id})">Delete</button>
          </div>
        </div>
      </div>`).join('');
  } catch (e) { toast(e.message, true); }
}

function openCreatePlanModal() {
  document.getElementById('plan-date-input').value = todayStr();
  openModal('modal-create-plan');
}

async function createMealPlan() {
  const name  = document.getElementById('plan-name-input').value.trim() || 'My Meal Plan';
  const date  = document.getElementById('plan-date-input').value || todayStr();
  const notes = document.getElementById('plan-notes-input').value.trim();

  try {
    await api('POST', '/api/meal-plans', { name, plan_date: date, notes });
    toast('Meal plan created!');
    closeModal('modal-create-plan');
    loadMealPlans();
  } catch (e) { toast(e.message, true); }
}

async function deletePlan(id) {
  if (!confirm('Delete this meal plan?')) return;
  try {
    await api('DELETE', `/api/meal-plans/${id}`);
    toast('Plan deleted');
    loadMealPlans();
  } catch (e) { toast(e.message, true); }
}

async function viewPlanDetail(id) {
  activePlanId = id;
  try {
    const plan = await api('GET', `/api/meal-plans/${id}`);
    document.getElementById('plan-detail-title').textContent = plan.name;

    const t = plan.totals;
    const mealGroups = { breakfast: [], lunch: [], dinner: [], snack: [] };
    plan.items.forEach(i => mealGroups[i.meal_type]?.push(i));

    const mealEmojis = { breakfast: '☀️', lunch: '🌿', dinner: '🌙', snack: '🍎' };

    document.getElementById('plan-detail-content').innerHTML = `
      <div class="plan-detail-totals">
        <div class="detail-total-item"><div class="detail-total-val" style="color:var(--forest)">${Math.round(t.calories)}</div><div class="detail-total-label">kcal</div></div>
        <div class="detail-total-item"><div class="detail-total-val" style="color:var(--protein-color)">${t.protein}g</div><div class="detail-total-label">Protein</div></div>
        <div class="detail-total-item"><div class="detail-total-val" style="color:var(--carbs-color)">${t.carbs}g</div><div class="detail-total-label">Carbs</div></div>
        <div class="detail-total-item"><div class="detail-total-val" style="color:var(--fat-color)">${t.fat}g</div><div class="detail-total-label">Fat</div></div>
      </div>
      ${Object.entries(mealGroups).map(([type, items]) => `
        <div class="plan-meal-group">
          <h4>${mealEmojis[type]} ${type.charAt(0).toUpperCase() + type.slice(1)}</h4>
          ${items.length ? items.map(i => `
            <div class="plan-item-row">
              <div>
                <strong>${i.food_name}</strong>
                <span style="color:var(--text-muted);font-size:.8rem;margin-left:.5rem">${i.quantity_g}g</span>
              </div>
              <div style="display:flex;gap:.75rem;align-items:center;font-size:.8rem">
                <span style="font-family:'JetBrains Mono',monospace;font-weight:600">${i.total_calories} kcal</span>
                <button class="log-del-btn" onclick="deletePlanItem(${i.id})">✕</button>
              </div>
            </div>`).join('') : '<p style="font-size:.85rem;color:var(--text-muted);padding:.3rem 0">Empty</p>'}
        </div>`).join('')}
      <button class="btn-primary full-width" onclick="openPlanFoodModal(${id})" style="margin-top:.5rem">+ Add Food to Plan</button>`;

    openModal('modal-plan-detail');
  } catch (e) { toast(e.message, true); }
}

async function deletePlanItem(itemId) {
  try {
    await api('DELETE', `/api/meal-items/${itemId}`);
    toast('Item removed');
    viewPlanDetail(activePlanId);
  } catch (e) { toast(e.message, true); }
}

// ═══════════════════════════════════════════════════════════════
//  FOOD LIBRARY
// ═══════════════════════════════════════════════════════════════

async function searchFoods(page = 1) {
  foodsPage = page;
  const search   = document.getElementById('food-search').value.trim();
  const category = document.getElementById('food-category').value;

  let url = `/api/foods?page=${page}&per_page=18`;
  if (search)   url += `&search=${encodeURIComponent(search)}`;
  if (category) url += `&category=${encodeURIComponent(category)}`;

  try {
    const data = await api('GET', url);
    const grid = document.getElementById('foods-grid');

    if (!data.foods.length) {
      grid.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><p>No foods found. Try a different search.</p></div>`;
      document.getElementById('foods-pagination').innerHTML = '';
      return;
    }

    grid.innerHTML = data.foods.map(f => `
      <div class="food-card">
        <div class="food-card-header">
          <div class="food-card-name">${f.name}</div>
          <div class="food-category-badge">${f.category}</div>
        </div>
        <div class="food-card-cal">${f.calories_per_100g} <span>kcal / 100g</span></div>
        <div class="food-macros">
          <span class="food-p">P: ${f.protein_g}g</span>
          <span class="food-c">C: ${f.carbs_g}g</span>
          <span class="food-f">F: ${f.fat_g}g</span>
        </div>
      </div>`).join('');

    // Pagination
    const pag = document.getElementById('foods-pagination');
    if (data.pages <= 1) { pag.innerHTML = ''; return; }

    pag.innerHTML = Array.from({ length: data.pages }, (_, i) => i + 1).map(p =>
      `<button class="page-btn ${p === data.page ? 'active' : ''}" onclick="searchFoods(${p})">${p}</button>`
    ).join('');
  } catch (e) { toast(e.message, true); }
}

function debounceSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => searchFoods(1), 350);
}

async function openAddFoodModal() { openModal('modal-add-food'); }

async function submitCustomFood() {
  const errEl = document.getElementById('add-food-error');
  errEl.classList.add('hidden');

  const body = {
    name:             document.getElementById('cf-name').value.trim(),
    category:         document.getElementById('cf-category').value,
    calories_per_100g: parseFloat(document.getElementById('cf-calories').value),
    protein_g:         parseFloat(document.getElementById('cf-protein').value),
    carbs_g:           parseFloat(document.getElementById('cf-carbs').value),
    fat_g:             parseFloat(document.getElementById('cf-fat').value),
    fiber_g:           parseFloat(document.getElementById('cf-fiber').value) || 0,
    sodium_mg:         parseFloat(document.getElementById('cf-sodium').value) || 0
  };

  if (!body.name || isNaN(body.calories_per_100g)) {
    errEl.textContent = 'Name and calories are required.';
    errEl.classList.remove('hidden');
    return;
  }

  try {
    await api('POST', '/api/foods', body);
    toast('Custom food added!');
    closeModal('modal-add-food');
    searchFoods(1);
    // Clear form
    ['cf-name','cf-calories','cf-protein','cf-carbs','cf-fat','cf-fiber','cf-sodium'].forEach(id => document.getElementById(id).value = '');
  } catch (e) {
    errEl.textContent = e.message;
    errEl.classList.remove('hidden');
  }
}

// ═══════════════════════════════════════════════════════════════
//  LOG FOOD MODAL
// ═══════════════════════════════════════════════════════════════

function openLogFoodModal(mealType) {
  logMealType = mealType;
  selectedFood = null;
  document.getElementById('modal-meal-label').textContent = mealType.charAt(0).toUpperCase() + mealType.slice(1);
  document.getElementById('modal-food-search').value = '';
  document.getElementById('modal-food-results').innerHTML = '';
  document.getElementById('modal-selected-food').classList.add('hidden');
  openModal('modal-log-food');
  searchModalFoods('');
}

function debounceModalSearch() {
  clearTimeout(modalFoodTimer);
  modalFoodTimer = setTimeout(() => searchModalFoods(document.getElementById('modal-food-search').value), 300);
}

async function searchModalFoods(query) {
  let url = `/api/foods?per_page=10`;
  if (query) url += `&search=${encodeURIComponent(query)}`;

  try {
    const data = await api('GET', url);
    document.getElementById('modal-food-results').innerHTML = data.foods.map(f => `
      <div class="modal-food-item" onclick="selectModalFood(${JSON.stringify(f).replace(/"/g, '&quot;')})">
        <span class="modal-food-name">${f.name}</span>
        <span class="modal-food-cal">${f.calories_per_100g} kcal/100g</span>
      </div>`).join('');
  } catch (e) {}
}

function selectModalFood(food) {
  selectedFood = food;
  document.getElementById('sel-food-name').textContent = food.name;
  document.getElementById('sel-food-qty').value = 100;
  updateSelPreview();
  document.getElementById('modal-selected-food').classList.remove('hidden');
}

function updateSelPreview() {
  if (!selectedFood) return;
  const qty = parseFloat(document.getElementById('sel-food-qty').value) || 0;
  const factor = qty / 100;
  document.getElementById('sel-preview').innerHTML = `
    <span>${Math.round(selectedFood.calories_per_100g * factor)} kcal</span>
    <span class="food-p">P: ${(selectedFood.protein_g * factor).toFixed(1)}g</span>
    <span class="food-c">C: ${(selectedFood.carbs_g * factor).toFixed(1)}g</span>
    <span class="food-f">F: ${(selectedFood.fat_g * factor).toFixed(1)}g</span>`;
}

document.addEventListener('input', e => {
  if (e.target.id === 'sel-food-qty') updateSelPreview();
});

async function confirmLogFood() {
  if (!selectedFood) return;
  const date = document.getElementById('log-date-picker').value || todayStr();
  const qty  = parseFloat(document.getElementById('sel-food-qty').value) || 100;

  try {
    await api('POST', '/api/logs', { food_id: selectedFood.id, meal_type: logMealType, quantity_g: qty, log_date: date });
    toast('Food logged!');
    closeModal('modal-log-food');
    loadDailyLog();
    if (currentPage === 'dashboard') loadDashboard();
  } catch (e) { toast(e.message, true); }
}

// ═══════════════════════════════════════════════════════════════
//  PLAN FOOD MODAL
// ═══════════════════════════════════════════════════════════════

function openPlanFoodModal(planId) {
  activePlanId = planId;
  selectedPlanFood = null;
  document.getElementById('plan-food-search').value = '';
  document.getElementById('plan-food-results').innerHTML = '';
  document.getElementById('plan-selected-food').classList.add('hidden');
  searchPlanFoods('');
  openModal('modal-plan-food');
}

function debouncePlanFoodSearch() {
  clearTimeout(planFoodTimer);
  planFoodTimer = setTimeout(() => searchPlanFoods(document.getElementById('plan-food-search').value), 300);
}

async function searchPlanFoods(query) {
  let url = `/api/foods?per_page=10`;
  if (query) url += `&search=${encodeURIComponent(query)}`;
  try {
    const data = await api('GET', url);
    document.getElementById('plan-food-results').innerHTML = data.foods.map(f => `
      <div class="modal-food-item" onclick="selectPlanFood(${JSON.stringify(f).replace(/"/g, '&quot;')})">
        <span class="modal-food-name">${f.name}</span>
        <span class="modal-food-cal">${f.calories_per_100g} kcal/100g</span>
      </div>`).join('');
  } catch (e) {}
}

function selectPlanFood(food) {
  selectedPlanFood = food;
  document.getElementById('plan-sel-food-name').textContent = food.name;
  document.getElementById('plan-sel-food-qty').value = 100;
  document.getElementById('plan-selected-food').classList.remove('hidden');
}

async function confirmPlanFood() {
  if (!selectedPlanFood || !activePlanId) return;
  const mealType = document.getElementById('plan-food-meal').value;
  const qty      = parseFloat(document.getElementById('plan-sel-food-qty').value) || 100;

  try {
    await api('POST', `/api/meal-plans/${activePlanId}/items`, { food_id: selectedPlanFood.id, meal_type: mealType, quantity_g: qty });
    toast('Food added to plan!');
    closeModal('modal-plan-food');
    viewPlanDetail(activePlanId);
  } catch (e) { toast(e.message, true); }
}

// ═══════════════════════════════════════════════════════════════
//  PROFILE
// ═══════════════════════════════════════════════════════════════

async function loadProfile() {
  try {
    const user = await api('GET', '/api/user/profile');

    document.getElementById('profile-name').textContent    = user.name;
    document.getElementById('profile-email').textContent   = user.email;
    document.getElementById('profile-avatar').textContent  = user.name[0].toUpperCase();
    document.getElementById('p-bmi').textContent           = user.bmi || '—';
    document.getElementById('p-tdee').textContent          = user.tdee || '—';
    document.getElementById('p-target').textContent        = user.daily_calories || '—';

    // Form
    document.getElementById('p-name').value     = user.name || '';
    document.getElementById('p-age').value      = user.age || '';
    document.getElementById('p-weight').value   = user.weight_kg || '';
    document.getElementById('p-height').value   = user.height_cm || '';
    document.getElementById('p-gender').value   = user.gender || 'other';
    document.getElementById('p-activity').value = user.activity_level || 'moderate';
    document.getElementById('p-goal').value     = user.goal || 'maintain';
  } catch (e) { console.error('Profile error:', e); }
}

async function updateProfile() {
  try {
    await api('PUT', '/api/user/profile', {
      name:           document.getElementById('p-name').value.trim(),
      age:            parseInt(document.getElementById('p-age').value) || null,
      weight_kg:      parseFloat(document.getElementById('p-weight').value) || null,
      height_cm:      parseFloat(document.getElementById('p-height').value) || null,
      gender:         document.getElementById('p-gender').value,
      activity_level: document.getElementById('p-activity').value,
      goal:           document.getElementById('p-goal').value
    });
    const ok = document.getElementById('profile-success');
    ok.classList.remove('hidden');
    setTimeout(() => ok.classList.add('hidden'), 2500);
    loadProfile();
    loadDashboard();
  } catch (e) { toast(e.message, true); }
}

// ═══════════════════════════════════════════════════════════════
//  MODAL HELPERS
// ═══════════════════════════════════════════════════════════════

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

// Close modals on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) closeModal(overlay.id);
  });
});

// ═══════════════════════════════════════════════════════════════
//  UTILITIES
// ═══════════════════════════════════════════════════════════════

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
