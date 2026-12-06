import { ADMIN_DEMO_DATA } from './demo-data.js';

const DEMO_MODEL_STORAGE_KEY = 'inera_demo_user_models';
const MODEL_CHOICES = ['Sonnet', 'Haiku', 'Opus'];

const kpiGrid = document.getElementById('kpi-grid');
const usersTbody = document.getElementById('users-tbody');
const tasksBarChart = document.getElementById('tasks-bar-chart');
const dailyCostChart = document.getElementById('daily-cost-chart');
const activityList = document.getElementById('activity-list');
const dataSourceBadge = document.getElementById('data-source-badge');

const appShell = document.getElementById('app-shell');
const sidebarScrim = document.getElementById('sidebar-scrim');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');

let isLiveServer = false;

mobileMenuBtn?.addEventListener('click', () => {
  appShell.classList.add('is-mobile-open');
  sidebarScrim.hidden = false;
});
sidebarScrim?.addEventListener('click', () => {
  appShell.classList.remove('is-mobile-open');
  sidebarScrim.hidden = true;
});

function isStaticHosting() {
  const host = window.location.hostname || '';
  return window.location.protocol === 'file:' || host.endsWith('.github.io');
}

function getDemoModelOverrides() {
  try {
    return JSON.parse(localStorage.getItem(DEMO_MODEL_STORAGE_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function saveDemoModelOverride(userId, modelLabel) {
  try {
    const map = getDemoModelOverrides();
    map[String(userId)] = modelLabel;
    localStorage.setItem(DEMO_MODEL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage access errors
  }
}

function getSelectedModelLabel(user) {
  const candidate = String(user.modelLabel || user.model || 'Sonnet').toLowerCase();
  if (candidate.includes('haiku')) return 'Haiku';
  if (candidate.includes('opus')) return 'Opus';
  return 'Sonnet';
}

function renderKpis(kpis) {
  kpiGrid.innerHTML = '';
  for (const kpi of kpis) {
    const card = document.createElement('div');
    card.className = 'kpi-card';
    card.innerHTML = `
      <span class="kpi-label"></span>
      <span class="kpi-value"></span>
      <span class="kpi-sub"></span>
    `;
    card.querySelector('.kpi-label').textContent = kpi.label;
    card.querySelector('.kpi-value').textContent = kpi.value;
    card.querySelector('.kpi-sub').textContent = kpi.sub;
    kpiGrid.appendChild(card);
  }
}

function renderUsersTable(users) {
  usersTbody.innerHTML = '';
  const demoOverrides = isLiveServer ? {} : getDemoModelOverrides();

  for (const user of users) {
    const pct = user.limitInr > 0 ? Math.min(100, Math.round((user.usedInr / user.limitInr) * 100)) : 0;
    const currentModel = demoOverrides[String(user.id ?? user.name)] || getSelectedModelLabel(user);

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <th scope="row"></th>
      <td class="cell-dept"></td>
      <td>
        <div class="budget-cell">
          <span class="budget-text"></span>
          <div class="budget-bar-track" aria-hidden="true">
            <span class="budget-bar-fill" style="width:${pct}%"></span>
          </div>
        </div>
      </td>
      <td class="cell-tasks"></td>
      <td class="cell-thumbs"></td>
      <td class="cell-active"></td>
      <td></td>
      <td>
        <div class="table-actions">
          <button type="button" class="table-btn">Edit</button>
          <button type="button" class="table-btn">Pause</button>
        </div>
      </td>
    `;

    tr.querySelector('th').textContent = user.name;
    tr.querySelector('.cell-dept').textContent = user.department;
    tr.querySelector('.budget-text').textContent =
      `₹${Math.round(user.usedInr).toLocaleString('en-IN')} / ₹${Math.round(user.limitInr).toLocaleString('en-IN')}`;
    tr.querySelector('.cell-tasks').textContent = String(user.tasks);
    tr.querySelector('.cell-thumbs').textContent = `${user.thumbsUpPct}%`;
    tr.querySelector('.cell-active').textContent = user.lastActive;

    const modelCell = tr.children[6];
    const select = document.createElement('select');
    select.className = 'model-select';
    select.setAttribute('aria-label', `Select model for ${user.name}`);
    for (const optionLabel of MODEL_CHOICES) {
      const opt = document.createElement('option');
      opt.value = optionLabel;
      opt.textContent = optionLabel;
      if (optionLabel === currentModel) opt.selected = true;
      select.appendChild(opt);
    }

    let previousModel = currentModel;
    select.addEventListener('change', async () => {
      const chosen = select.value;
      if (!isLiveServer || user.id == null) {
        saveDemoModelOverride(user.id ?? user.name, chosen);
        previousModel = chosen;
        return;
      }

      select.disabled = true;
      try {
        const res = await fetch(`./api/admin/users/${encodeURIComponent(user.id)}/model`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: chosen }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        previousModel = chosen;
      } catch {
        select.value = previousModel;
      } finally {
        select.disabled = false;
      }
    });

    modelCell.appendChild(select);
    usersTbody.appendChild(tr);
  }
}

function renderTasksByTypeChart(tasksByType) {
  tasksBarChart.innerHTML = '';
  const maxCount = Math.max(1, ...tasksByType.map((d) => d.count));
  for (const item of tasksByType) {
    const pct = Math.round((item.count / maxCount) * 100);
    const row = document.createElement('div');
    row.className = 'bar-chart-row';
    row.innerHTML = `
      <span class="bar-chart-label"></span>
      <div class="bar-chart-track" aria-hidden="true">
        <span class="bar-chart-fill" style="width:${pct}%;background:${item.color}"></span>
      </div>
      <span class="bar-chart-val"></span>
    `;
    row.querySelector('.bar-chart-label').textContent = item.type;
    row.querySelector('.bar-chart-val').textContent = String(item.count);
    tasksBarChart.appendChild(row);
  }
}

function renderDailyCostLineChart(points) {
  const w = 460;
  const h = 190;
  const padL = 36;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxY = Math.max(120, ...points.map((p) => Number(p.inr || 0)));

  const coords = points.map((p, idx) => {
    const x = padL + (idx / Math.max(1, points.length - 1)) * plotW;
    const y = padT + plotH - (Number(p.inr || 0) / maxY) * plotH;
    return { x, y, ...p };
  });

  const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPts = `${padL},${padT + plotH} ${linePts} ${padL + plotW},${padT + plotH}`;

  dailyCostChart.innerHTML = `
    <svg class="line-chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Line chart showing daily pilot cost in rupees over the last 30 days">
      <defs>
        <linearGradient id="costAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#14594b" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#14594b" stop-opacity="0.01"/>
        </linearGradient>
      </defs>
      <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="#e5eee9" stroke-dasharray="3 3"/>
      <line x1="${padL}" y1="${padT + plotH / 2}" x2="${w - padR}" y2="${padT + plotH / 2}" stroke="#e5eee9" stroke-dasharray="3 3"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="#d4e3dc"/>

      <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="10" fill="#5d766d">₹${Math.round(maxY)}</text>
      <text x="${padL - 6}" y="${padT + plotH / 2 + 4}" text-anchor="end" font-size="10" fill="#5d766d">₹${Math.round(maxY / 2)}</text>
      <text x="${padL - 6}" y="${padT + plotH + 4}" text-anchor="end" font-size="10" fill="#5d766d">₹0</text>

      <polygon points="${areaPts}" fill="url(#costAreaGrad)"/>
      <polyline points="${linePts}" fill="none" stroke="#14594b" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>

      ${coords
        .map(
          (c) =>
            `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="2.6" fill="#14594b"><title>${c.day}: ₹${c.inr}</title></circle>`
        )
        .join('')}

      <text x="${padL}" y="${h - 8}" font-size="10" fill="#5d766d">Day 1</text>
      <text x="${padL + plotW / 2}" y="${h - 8}" text-anchor="middle" font-size="10" fill="#5d766d">Day 15</text>
      <text x="${w - padR}" y="${h - 8}" text-anchor="end" font-size="10" fill="#5d766d">Day 30</text>
    </svg>
  `;
}

function renderRecentActivity(recentActivity) {
  activityList.innerHTML = '';
  for (const act of recentActivity) {
    const li = document.createElement('li');
    li.className = 'activity-row';
    li.innerHTML = `
      <div class="activity-left">
        <span class="activity-type-pill"></span>
        <div class="activity-text">
          <div class="activity-summary"></div>
          <div class="activity-meta"></div>
        </div>
      </div>
      <div class="activity-right">
        <span class="activity-saved"></span>
        <span class="activity-cost"></span>
      </div>
    `;
    li.querySelector('.activity-type-pill').textContent = act.type;
    li.querySelector('.activity-summary').textContent = act.summary;
    li.querySelector('.activity-meta').textContent = `${act.user} · ${act.department} · ${act.when}`;
    li.querySelector('.activity-saved').textContent = `Saved ${act.saved}`;
    li.querySelector('.activity-cost').textContent = act.cost;
    activityList.appendChild(li);
  }
}

async function loadDashboardData() {
  if (!isStaticHosting()) {
    try {
      const res = await fetch('./api/admin/overview');
      if (res.ok) {
        const live = await res.json();
        if (live && Array.isArray(live.users)) {
          isLiveServer = true;
          if (dataSourceBadge) dataSourceBadge.textContent = 'Company DB';
          return live;
        }
      }
    } catch {
      // Fall back cleanly to static demo data
    }
  }
  isLiveServer = false;
  if (dataSourceBadge) dataSourceBadge.textContent = 'Demo data';
  return ADMIN_DEMO_DATA;
}

const dashboardData = await loadDashboardData();
renderKpis(dashboardData.kpis);
renderUsersTable(dashboardData.users);
renderTasksByTypeChart(dashboardData.tasksByType);
renderDailyCostLineChart(dashboardData.dailyCost30Days);
renderRecentActivity(dashboardData.recentActivity);
