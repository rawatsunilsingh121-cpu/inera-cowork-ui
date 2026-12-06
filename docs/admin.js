import { ADMIN_DEMO_DATA } from './demo-data.js';

const kpiGrid = document.getElementById('kpi-grid');
const usersTbody = document.getElementById('users-tbody');
const tasksBarChart = document.getElementById('tasks-bar-chart');
const dailyCostChart = document.getElementById('daily-cost-chart');
const activityList = document.getElementById('activity-list');

const appShell = document.getElementById('app-shell');
const sidebarScrim = document.getElementById('sidebar-scrim');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');

mobileMenuBtn?.addEventListener('click', () => {
  appShell.classList.add('is-mobile-open');
  sidebarScrim.hidden = false;
});
sidebarScrim?.addEventListener('click', () => {
  appShell.classList.remove('is-mobile-open');
  sidebarScrim.hidden = true;
});

function renderKpis() {
  for (const kpi of ADMIN_DEMO_DATA.kpis) {
    const card = document.createElement('div');
    card.className = 'kpi-card';
    card.innerHTML = `
      <span class="kpi-label">${kpi.label}</span>
      <span class="kpi-value">${kpi.value}</span>
      <span class="kpi-sub">${kpi.sub}</span>
    `;
    kpiGrid.appendChild(card);
  }
}

function renderUsersTable() {
  for (const user of ADMIN_DEMO_DATA.users) {
    const pct = Math.round((user.usedInr / user.limitInr) * 100);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <th scope="row">${user.name}</th>
      <td>${user.department}</td>
      <td>
        <div class="budget-cell">
          <span>₹${user.usedInr.toLocaleString('en-IN')} / ₹${user.limitInr.toLocaleString('en-IN')}</span>
          <div class="budget-bar-track" aria-hidden="true">
            <span class="budget-bar-fill" style="width:${pct}%"></span>
          </div>
        </div>
      </td>
      <td>${user.tasks}</td>
      <td>${user.thumbsUpPct}%</td>
      <td>${user.lastActive}</td>
      <td>
        <div class="table-actions">
          <button type="button" class="table-btn">Edit</button>
          <button type="button" class="table-btn">Pause</button>
        </div>
      </td>
    `;
    usersTbody.appendChild(tr);
  }
}

function renderTasksByTypeChart() {
  const maxCount = Math.max(...ADMIN_DEMO_DATA.tasksByType.map((d) => d.count));
  for (const item of ADMIN_DEMO_DATA.tasksByType) {
    const pct = Math.round((item.count / maxCount) * 100);
    const row = document.createElement('div');
    row.className = 'bar-chart-row';
    row.innerHTML = `
      <span class="bar-chart-label">${item.type}</span>
      <div class="bar-chart-track" aria-hidden="true">
        <span class="bar-chart-fill" style="width:${pct}%;background:${item.color}"></span>
      </div>
      <span class="bar-chart-val">${item.count}</span>
    `;
    tasksBarChart.appendChild(row);
  }
}

function renderDailyCostLineChart() {
  const points = ADMIN_DEMO_DATA.dailyCost30Days;
  const w = 460;
  const h = 190;
  const padL = 36;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxY = 120;

  const coords = points.map((p, idx) => {
    const x = padL + (idx / (points.length - 1)) * plotW;
    const y = padT + plotH - (p.inr / maxY) * plotH;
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

      <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="10" fill="#5d766d">₹120</text>
      <text x="${padL - 6}" y="${padT + plotH / 2 + 4}" text-anchor="end" font-size="10" fill="#5d766d">₹60</text>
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

function renderRecentActivity() {
  for (const act of ADMIN_DEMO_DATA.recentActivity) {
    const li = document.createElement('li');
    li.className = 'activity-row';
    li.innerHTML = `
      <div class="activity-left">
        <span class="activity-type-pill">${act.type}</span>
        <div class="activity-text">
          <div class="activity-summary">${act.summary}</div>
          <div class="activity-meta">${act.user} · ${act.department} · ${act.when}</div>
        </div>
      </div>
      <div class="activity-right">
        <span>Saved ${act.saved}</span>
        <span class="activity-cost">${act.cost}</span>
      </div>
    `;
    activityList.appendChild(li);
  }
}

renderKpis();
renderUsersTable();
renderTasksByTypeChart();
renderDailyCostLineChart();
renderRecentActivity();
