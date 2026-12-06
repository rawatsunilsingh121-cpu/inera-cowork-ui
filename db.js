import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const MODEL_MAIN = process.env.MODEL_MAIN || process.env.DEFAULT_CLAUDE_MODEL || 'claude-sonnet-4-5';
export const MODEL_LIGHT = process.env.MODEL_LIGHT || 'claude-haiku-4-5';
export const MODEL_OPUS = process.env.MODEL_OPUS || 'claude-opus-4-5';

export const MODEL_OPTIONS = [
  { key: 'Sonnet', label: 'Sonnet', modelId: MODEL_MAIN, role: 'MODEL_MAIN' },
  { key: 'Haiku', label: 'Haiku', modelId: MODEL_LIGHT, role: 'MODEL_LIGHT' },
  { key: 'Opus', label: 'Opus', modelId: MODEL_OPUS, role: 'MODEL_OPUS' },
];

export const DEFAULT_MODEL_PRICING = {
  [MODEL_MAIN]: {
    tier: 'Sonnet',
    label: 'Sonnet',
    inputPer1MInr: 255,
    outputPer1MInr: 1275,
    demoFlatInr: 10,
  },
  [MODEL_LIGHT]: {
    tier: 'Haiku',
    label: 'Haiku',
    inputPer1MInr: 68,
    outputPer1MInr: 340,
    demoFlatInr: 3,
  },
  [MODEL_OPUS]: {
    tier: 'Opus',
    label: 'Opus',
    inputPer1MInr: 1275,
    outputPer1MInr: 6375,
    demoFlatInr: 35,
  },
};

export function isValidModelInput(value) {
  const raw = String(value || '').trim().toUpperCase();
  if (!raw) return false;
  if (raw === 'MODEL_MAIN' || raw === 'MODEL_LIGHT' || raw === 'MODEL_OPUS') return true;
  const lower = raw.toLowerCase();
  return lower.includes('sonnet') || lower.includes('haiku') || lower.includes('opus');
}

export function resolveModelId(value) {
  const raw = String(value || '').trim();
  if (!raw || raw.toUpperCase() === 'MODEL_MAIN') return MODEL_MAIN;
  if (raw.toUpperCase() === 'MODEL_LIGHT') return MODEL_LIGHT;
  if (raw.toUpperCase() === 'MODEL_OPUS') return MODEL_OPUS;

  const lower = raw.toLowerCase();
  if (lower === 'sonnet' || lower.includes('sonnet')) return MODEL_MAIN;
  if (lower === 'haiku' || lower.includes('haiku')) return MODEL_LIGHT;
  if (lower === 'opus' || lower.includes('opus')) return MODEL_OPUS;
  return MODEL_MAIN;
}

export function getModelTierLabel(value) {
  const id = resolveModelId(value);
  if (id === MODEL_LIGHT || id.includes('haiku')) return 'Haiku';
  if (id === MODEL_OPUS || id.includes('opus')) return 'Opus';
  return 'Sonnet';
}

const SEED_USERS = [
  {
    name: 'Accounts user',
    email: 'accounts@inera.ag',
    department: 'Accounts',
    limit_inr: 1000,
    used_inr: 720,
    tasks: 88,
    thumbs_up_pct: 91,
    last_active: '12 mins ago',
    status: 'active',
    model: MODEL_MAIN,
  },
  {
    name: 'Sales user',
    email: 'sales@inera.ag',
    department: 'Sales',
    limit_inr: 1000,
    used_inr: 520,
    tasks: 58,
    thumbs_up_pct: 86,
    last_active: '1 hour ago',
    status: 'active',
    model: MODEL_MAIN,
  },
];

const SEED_DAILY_COST = [
  22, 31, 28, 36, 41, 18, 15, 44, 39, 48,
  52, 46, 21, 19, 49, 54, 45, 58, 47, 24,
  20, 51, 56, 48, 53, 61, 26, 22, 58, 108,
];

const SEED_TASK_COUNTS = [
  { type: 'Excel', count: 52, color: '#0e4a3b' },
  { type: 'Email', count: 38, color: '#14594b' },
  { type: 'Report', count: 24, color: '#217a67' },
  { type: 'Summary', count: 18, color: '#3b9680' },
  { type: 'Data entry', count: 9, color: '#6cb5a2' },
  { type: 'Other', count: 5, color: '#a3d3c6' },
];

const SEED_ACTIVITY = [
  { user: 'Accounts user', department: 'Accounts', type: 'Excel', summary: 'Reconciled November GST vendor ledger (412 rows)', costInr: 14, saved: '30 min', when: '12 mins ago' },
  { user: 'Sales user', department: 'Sales', type: 'Email', summary: 'Drafted Q4 distributor renewal follow-up email', costInr: 6, saved: '15 min', when: '42 mins ago' },
  { user: 'Accounts user', department: 'Accounts', type: 'Data entry', summary: 'Extracted invoice line items into CSV tracker', costInr: 9, saved: '30 min', when: '1 hour ago' },
  { user: 'Sales user', department: 'Sales', type: 'Report', summary: 'Compiled weekly regional territory pipeline summary', costInr: 12, saved: '1 hr+', when: '2 hours ago' },
  { user: 'Accounts user', department: 'Accounts', type: 'Summary', summary: 'Summarized audit checklist notes for quarterly close', costInr: 8, saved: '15 min', when: '3 hours ago' },
  { user: 'Sales user', department: 'Sales', type: 'Excel', summary: 'Built dealer margin comparison matrix (18 SKUs)', costInr: 15, saved: '30 min', when: '5 hours ago' },
  { user: 'Accounts user', department: 'Accounts', type: 'Excel', summary: 'Flagged duplicate expense entries in travel sheet', costInr: 11, saved: '30 min', when: 'Yesterday' },
  { user: 'Sales user', department: 'Sales', type: 'Email', summary: 'Prepared grower onboarding welcome brief & FAQ', costInr: 7, saved: '15 min', when: 'Yesterday' },
  { user: 'Accounts user', department: 'Accounts', type: 'Report', summary: 'Formatted monthly cash-flow variance table', costInr: 13, saved: '1 hr+', when: '2 days ago' },
  { user: 'Sales user', department: 'Sales', type: 'Other', summary: 'Cleaned CRM call notes into action checklist', costInr: 5, saved: '5 min', when: '2 days ago' },
];

export function initDatabase(dbPath = process.env.INERA_DB_PATH || path.join(__dirname, 'data', 'inera.db')) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      department TEXT NOT NULL,
      limit_inr REAL NOT NULL DEFAULT 1000,
      used_inr REAL NOT NULL DEFAULT 0,
      tasks INTEGER NOT NULL DEFAULT 0,
      thumbs_up_pct INTEGER NOT NULL DEFAULT 100,
      last_active TEXT NOT NULL DEFAULT 'Just now',
      status TEXT NOT NULL DEFAULT 'active',
      model TEXT NOT NULL DEFAULT '${MODEL_MAIN}'
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_name TEXT NOT NULL,
      department TEXT NOT NULL,
      task_type TEXT NOT NULL,
      model TEXT NOT NULL,
      summary TEXT NOT NULL,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      cost_inr REAL NOT NULL DEFAULT 0,
      saved_label TEXT NOT NULL DEFAULT '15 min',
      when_label TEXT NOT NULL DEFAULT 'Just now',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe migration for existing databases lacking users.model
  const userCols = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols.some((c) => c.name === 'model')) {
    db.exec(`ALTER TABLE users ADD COLUMN model TEXT NOT NULL DEFAULT '${MODEL_MAIN}'`);
  }
  db.prepare(`UPDATE users SET model = ? WHERE model IS NULL OR TRIM(model) = ''`).run(MODEL_MAIN);

  // Seed default model pricing into settings table
  const insertSetting = db.prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`);
  insertSetting.run('inr_per_usd', '85');
  insertSetting.run('model_pricing', JSON.stringify(DEFAULT_MODEL_PRICING));
  for (const [modelId, priceObj] of Object.entries(DEFAULT_MODEL_PRICING)) {
    insertSetting.run(`price:${modelId}`, JSON.stringify(priceObj));
  }
  insertSetting.run('daily_cost_30_days', JSON.stringify(SEED_DAILY_COST.map((inr, idx) => ({ day: `Day ${idx + 1}`, inr }))));
  insertSetting.run('tasks_by_type_base', JSON.stringify(SEED_TASK_COUNTS));
  insertSetting.run('hours_saved_base', '21');

  // Seed sample users if empty
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (userCount === 0) {
    const insUser = db.prepare(`
      INSERT INTO users (name, email, department, limit_inr, used_inr, tasks, thumbs_up_pct, last_active, status, model)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const u of SEED_USERS) {
      insUser.run(u.name, u.email, u.department, u.limit_inr, u.used_inr, u.tasks, u.thumbs_up_pct, u.last_active, u.status, u.model);
    }
  }

  // Seed initial activity rows if empty
  const actCount = db.prepare('SELECT COUNT(*) AS cnt FROM activity_logs').get().cnt;
  if (actCount === 0) {
    const users = db.prepare('SELECT id, name FROM users').all();
    const userIdByName = new Map(users.map((u) => [u.name, u.id]));
    const insAct = db.prepare(`
      INSERT INTO activity_logs (user_id, user_name, department, task_type, model, summary, cost_inr, saved_label, when_label)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of SEED_ACTIVITY) {
      insAct.run(
        userIdByName.get(item.user) || null,
        item.user,
        item.department,
        item.type,
        MODEL_MAIN,
        item.summary,
        item.costInr,
        item.saved,
        item.when
      );
    }
  }

  return db;
}

export function getSetting(db, key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return row.value;
  }
}

export function setSetting(db, key, value) {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  db.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `).run(key, serialized);
}

export function getModelPricingMap(db) {
  const base = { ...DEFAULT_MODEL_PRICING };
  const fromJson = getSetting(db, 'model_pricing', null);
  if (fromJson && typeof fromJson === 'object') {
    for (const [k, v] of Object.entries(fromJson)) {
      if (v && typeof v === 'object') {
        base[resolveModelId(k)] = { ...base[resolveModelId(k)], ...v };
      }
    }
  }
  // Per-model settings keys (`price:<modelId>`) take precedence if edited individually in settings table
  for (const modelId of [MODEL_MAIN, MODEL_LIGHT, MODEL_OPUS]) {
    const perKey = getSetting(db, `price:${modelId}`, null);
    if (perKey && typeof perKey === 'object') {
      base[modelId] = { ...base[modelId], ...perKey };
    }
  }
  return base;
}

export function getModelPricing(db, modelId) {
  const resolved = resolveModelId(modelId);
  const pricingMap = getModelPricingMap(db);
  return pricingMap[resolved] || DEFAULT_MODEL_PRICING[MODEL_MAIN];
}

export function calculateModelCostInr(db, modelId, usage = null) {
  const pricing = getModelPricing(db, modelId);
  if (!usage || (usage.input_tokens == null && usage.output_tokens == null)) {
    return Number((pricing.demoFlatInr || 0).toFixed(2));
  }
  const inputTokens = Number(usage.input_tokens || 0);
  const outputTokens = Number(usage.output_tokens || 0);
  const inputInr = (inputTokens / 1_000_000) * Number(pricing.inputPer1MInr || 0);
  const outputInr = (outputTokens / 1_000_000) * Number(pricing.outputPer1MInr || 0);
  return Number((inputInr + outputInr).toFixed(4));
}

export function listUsers(db) {
  return db
    .prepare('SELECT id, name, email, department, limit_inr, used_inr, tasks, thumbs_up_pct, last_active, status, model FROM users ORDER BY id ASC')
    .all()
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      department: u.department,
      limitInr: Number(u.limit_inr),
      usedInr: Number(Number(u.used_inr).toFixed(2)),
      tasks: Number(u.tasks),
      thumbsUpPct: Number(u.thumbs_up_pct),
      lastActive: u.last_active,
      status: u.status,
      model: resolveModelId(u.model),
      modelLabel: getModelTierLabel(u.model),
    }));
}

export function getUserForChat(db, { userId, userEmail, userName } = {}) {
  if (userId != null) {
    const byId = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(userId));
    if (byId) return byId;
  }
  if (userEmail) {
    const byEmail = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(String(userEmail).trim());
    if (byEmail) return byEmail;
  }
  if (userName) {
    const byName = db.prepare('SELECT * FROM users WHERE LOWER(name) = LOWER(?)').get(String(userName).trim());
    if (byName) return byName;
  }
  return db.prepare('SELECT * FROM users ORDER BY id ASC LIMIT 1').get() || null;
}

export function updateUserModel(db, userId, requestedModel) {
  const modelId = resolveModelId(requestedModel);
  const result = db.prepare('UPDATE users SET model = ? WHERE id = ?').run(modelId, Number(userId));
  if (result.changes === 0) return null;
  return listUsers(db).find((u) => u.id === Number(userId)) || null;
}

export function recordChatUsage(db, { userId, model, taskType, summary, inputTokens = 0, outputTokens = 0, costInr = 0 }) {
  const user = db.prepare('SELECT id, name, department FROM users WHERE id = ?').get(Number(userId));
  const userName = user?.name || 'Pilot user';
  const department = user?.department || 'Operations';

  db.prepare(`
    INSERT INTO activity_logs (user_id, user_name, department, task_type, model, summary, input_tokens, output_tokens, cost_inr, saved_label, when_label)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '15 min', 'Just now')
  `).run(user?.id || null, userName, department, taskType, resolveModelId(model), summary.slice(0, 120), inputTokens, outputTokens, costInr);

  if (user?.id) {
    db.prepare(`
      UPDATE users
      SET used_inr = ROUND(used_inr + ?, 4),
          tasks = tasks + 1,
          last_active = 'Just now'
      WHERE id = ?
    `).run(costInr, user.id);
  }
}

export function getAdminOverview(db) {
  const users = listUsers(db);
  const totalUsed = Math.round(users.reduce((sum, u) => sum + u.usedInr, 0));
  const totalLimit = Math.round(users.reduce((sum, u) => sum + u.limitInr, 0));
  const totalTasks = users.reduce((sum, u) => sum + u.tasks, 0);
  const activeCount = users.filter((u) => u.status === 'active').length;
  const hoursSaved = Number(getSetting(db, 'hours_saved_base', 21));

  const tasksByTypeBase = getSetting(db, 'tasks_by_type_base', SEED_TASK_COUNTS);
  // Count any new activity rows beyond initial 10 seeded logs
  const extraTaskRows = db.prepare('SELECT task_type, COUNT(*) AS cnt FROM activity_logs WHERE id > 10 GROUP BY task_type').all();
  const extraByType = new Map(extraTaskRows.map((r) => [r.task_type, Number(r.cnt)]));
  const tasksByType = tasksByTypeBase.map((item) => ({
    ...item,
    count: item.count + (extraByType.get(item.type) || 0),
  }));

  const dailyCost30Days = getSetting(db, 'daily_cost_30_days', []);
  const extraCostToday = db.prepare('SELECT COALESCE(SUM(cost_inr), 0) AS extra FROM activity_logs WHERE id > 10').get().extra || 0;
  if (dailyCost30Days.length > 0 && extraCostToday > 0) {
    dailyCost30Days[dailyCost30Days.length - 1] = {
      ...dailyCost30Days[dailyCost30Days.length - 1],
      inr: Math.round(dailyCost30Days[dailyCost30Days.length - 1].inr + extraCostToday),
    };
  }

  const recentActivity = db
    .prepare('SELECT user_name, department, task_type, model, summary, cost_inr, saved_label, when_label FROM activity_logs ORDER BY id DESC LIMIT 10')
    .all()
    .map((r) => ({
      user: r.user_name,
      department: r.department,
      type: r.task_type,
      modelLabel: getModelTierLabel(r.model),
      summary: r.summary,
      cost: `₹${r.cost_inr < 1 ? r.cost_inr.toFixed(2) : Math.round(r.cost_inr)}`,
      saved: r.saved_label,
      when: r.when_label,
    }));

  const pctCap = totalLimit > 0 ? Math.round((totalUsed / totalLimit) * 100) : 0;

  return {
    source: 'sqlite',
    kpis: [
      { label: 'Budget used', value: `₹${totalUsed.toLocaleString('en-IN')} / ₹${totalLimit.toLocaleString('en-IN')}`, sub: `${pctCap}% of 1-month pilot cap` },
      { label: 'Active users', value: `${activeCount} of ${users.length}`, sub: 'Pilot cohort online' },
      { label: 'Tasks this month', value: String(totalTasks), sub: 'Across chat & cowork docs' },
      { label: 'Hours saved', value: String(hoursSaved), sub: 'Self-reported by pilot team' },
    ],
    users,
    tasksByType,
    dailyCost30Days,
    recentActivity,
    modelOptions: MODEL_OPTIONS,
    modelPricing: getModelPricingMap(db),
  };
}
