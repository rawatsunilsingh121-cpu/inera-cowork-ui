import { ADMIN_DEMO_DATA } from './demo-data.js';

const DEMO_MODEL_STORAGE_KEY = 'inera_demo_user_models';
const BACKEND_URL_KEY = 'inera_backend_url';
const DEFAULT_GITHUB_BACKEND_URL = 'https://affiliated-influenced-updating-universities.trycloudflare.com';
let activeFallbackBaseUrl = '';
const MODEL_CHOICES = ['Sonnet', 'Haiku', 'Opus'];

try {
  const params = new URLSearchParams(window.location.search);
  const backendParam = (params.get('backend') || params.get('api') || '').trim();
  if (backendParam) {
    if (backendParam.toLowerCase() === 'reset' || backendParam.toLowerCase() === 'local') {
      localStorage.removeItem(BACKEND_URL_KEY);
    } else {
      localStorage.setItem(BACKEND_URL_KEY, backendParam.replace(/\/+$/, ''));
    }
  } else {
    const existing = (localStorage.getItem(BACKEND_URL_KEY) || '').trim();
    if (existing && existing.includes('.trycloudflare.com') && existing !== DEFAULT_GITHUB_BACKEND_URL) {
      localStorage.setItem(BACKEND_URL_KEY, DEFAULT_GITHUB_BACKEND_URL);
    }
  }
} catch {
  // Ignore URL/storage errors
}

function getApiBaseUrl() {
  if (activeFallbackBaseUrl) return activeFallbackBaseUrl;
  try {
    const saved = (localStorage.getItem(BACKEND_URL_KEY) || '').trim();
    if (saved) return saved.replace(/\/+$/, '');
  } catch {
    // Ignore storage errors
  }
  const host = window.location.hostname || '';
  if (host.endsWith('.github.io')) return DEFAULT_GITHUB_BACKEND_URL;
  if (window.location.protocol === 'file:') {
    return 'http://localhost:4300';
  }
  return '';
}

function apiUrl(apiPath) {
  const cleanPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const base = getApiBaseUrl();
  return base ? `${base}${cleanPath}` : `.${cleanPath}`;
}

const kpiGrid = document.getElementById('kpi-grid');
const usersTbody = document.getElementById('users-tbody');
const tasksBarChart = document.getElementById('tasks-bar-chart');
const dailyCostChart = document.getElementById('daily-cost-chart');
const activityList = document.getElementById('activity-list');
const dataSourceBadge = document.getElementById('data-source-badge');
const deptPieChart = document.getElementById('dept-pie-chart');
const deptLegend = document.getElementById('dept-legend');
const deptDetailPanel = document.getElementById('dept-detail-panel');
const deptSelectedPill = document.getElementById('dept-selected-pill');
const opportunitiesList = document.getElementById('automation-opportunities-list');
const scanOpportunitiesBtn = document.getElementById('scan-opportunities-btn');
const approvalsList = document.getElementById('approvals-list');
const approvalsSub = document.getElementById('approvals-sub');
const workflowsList = document.getElementById('workflows-list');
const workflowsSub = document.getElementById('workflows-sub');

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
        const res = await fetch(apiUrl(`/api/admin/users/${encodeURIComponent(user.id)}/model`), {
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
    const hoursStr = item.hoursSaved != null ? ` · ${item.hoursSaved}h` : '';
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
    row.querySelector('.bar-chart-val').textContent = `${item.count}${hoursStr}`;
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
  if (!(window.location.protocol === 'file:' && !localStorage.getItem(BACKEND_URL_KEY))) {
    const candidates = [getApiBaseUrl()];
    if ((window.location.hostname || '').endsWith('.github.io')) {
      candidates.push('http://127.0.0.1:4300', 'http://localhost:4300');
    }
    for (const base of candidates) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const url = base ? `${base}/api/admin/overview` : './api/admin/overview';
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
          const live = await res.json();
          if (live && Array.isArray(live.users)) {
            isLiveServer = true;
            if (base && (base.startsWith('http://127.0.0.1') || base.startsWith('http://localhost'))) {
              activeFallbackBaseUrl = base;
            }
            if (dataSourceBadge) dataSourceBadge.textContent = 'Company DB';
            return live;
          }
        }
      } catch {
        // Try next candidate
      }
    }
  }
  isLiveServer = false;
  if (dataSourceBadge) dataSourceBadge.textContent = 'Demo data';
  return ADMIN_DEMO_DATA;
}

function buildDepartmentFallback(data) {
  if (Array.isArray(data.departmentBreakdown) && data.departmentBreakdown.length > 0) {
    return data.departmentBreakdown;
  }
  const palette = ['#14594b', '#3b9680', '#217a67', '#6cb5a2'];
  const users = Array.isArray(data.users) ? data.users : [];
  const totalTasks = users.reduce((sum, u) => sum + Number(u.tasks || 0), 0) || 1;
  const byDept = new Map();
  for (const u of users) {
    const dept = u.department || 'General';
    const cur = byDept.get(dept) || { department: dept, tasks: 0, usedInr: 0, limitInr: 0, usersCount: 0 };
    cur.tasks += Number(u.tasks || 0);
    cur.usedInr += Number(u.usedInr || 0);
    cur.limitInr += Number(u.limitInr || 0);
    cur.usersCount += 1;
    byDept.set(dept, cur);
  }
  return [...byDept.values()]
    .sort((a, b) => b.tasks - a.tasks)
    .map((d, idx) => ({
      ...d,
      color: palette[idx % palette.length],
      sharePct: Math.round((d.tasks / totalTasks) * 100),
      topTasks: [{ type: 'Excel & Office', count: d.tasks, pct: 100, sample: 'General AI workspace tasks' }],
      automationTips: [
        {
          badge: 'Workflow Preset',
          title: 'Turn repeated tasks into scheduled templates',
          detail: 'Save recurring queries and reports as automated Office Cowork workflows.',
          impact: 'Saves time weekly',
        },
      ],
    }));
}

function describeDonutArc(cx, cy, rOuter, rInner, startAngleDeg, endAngleDeg) {
  const rad = (deg) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + rOuter * Math.cos(rad(startAngleDeg));
  const y1 = cy + rOuter * Math.sin(rad(startAngleDeg));
  const x2 = cx + rOuter * Math.cos(rad(endAngleDeg));
  const y2 = cy + rOuter * Math.sin(rad(endAngleDeg));
  const x3 = cx + rInner * Math.cos(rad(endAngleDeg));
  const y3 = cy + rInner * Math.sin(rad(endAngleDeg));
  const x4 = cx + rInner * Math.cos(rad(startAngleDeg));
  const y4 = cy + rInner * Math.sin(rad(startAngleDeg));
  const largeArc = endAngleDeg - startAngleDeg > 180 ? 1 : 0;

  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function renderDepartmentDetail(dept) {
  if (!deptDetailPanel || !dept) return;
  if (deptSelectedPill) {
    deptSelectedPill.textContent = `${dept.department} · ${dept.sharePct}%`;
  }

  deptDetailPanel.innerHTML = '';

  const head = document.createElement('div');
  head.className = 'dept-detail-head';
  const title = document.createElement('h3');
  title.className = 'dept-detail-title';
  title.textContent = `${dept.department} Department Breakdown`;
  const metrics = document.createElement('span');
  metrics.className = 'dept-detail-metrics';
  metrics.textContent = `${dept.sharePct}% of AI usage · ${dept.tasks} tasks · ₹${Math.round(dept.usedInr).toLocaleString('en-IN')} used`;
  head.append(title, metrics);
  deptDetailPanel.appendChild(head);

  const tasksSection = document.createElement('div');
  const tasksHeading = document.createElement('h4');
  tasksHeading.className = 'dept-subhead';
  tasksHeading.textContent = `Most used tasks in ${dept.department}`;
  tasksSection.appendChild(tasksHeading);

  const taskList = document.createElement('div');
  taskList.className = 'dept-task-list';
  const maxTaskCount = Math.max(1, ...(dept.topTasks || []).map((t) => Number(t.count || 0)));

  for (const t of dept.topTasks || []) {
    const item = document.createElement('div');
    item.className = 'dept-task-item';

    const top = document.createElement('div');
    top.className = 'dept-task-top';
    const nameEl = document.createElement('span');
    nameEl.className = 'dept-task-name';
    nameEl.textContent = t.type;
    const statEl = document.createElement('span');
    statEl.className = 'dept-task-stat';
    statEl.textContent = `${t.count} tasks (${t.pct}%)`;
    top.append(nameEl, statEl);

    const track = document.createElement('div');
    track.className = 'bar-chart-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    fill.className = 'bar-chart-fill';
    fill.style.width = `${Math.max(8, Math.round((t.count / maxTaskCount) * 100))}%`;
    fill.style.background = dept.color || '#14594b';
    track.appendChild(fill);

    item.append(top, track);
    if (t.sample) {
      const sampleEl = document.createElement('span');
      sampleEl.className = 'dept-task-sample';
      sampleEl.textContent = `Top use case: ${t.sample}`;
      item.appendChild(sampleEl);
    }
    taskList.appendChild(item);
  }
  tasksSection.appendChild(taskList);
  deptDetailPanel.appendChild(tasksSection);

  const tipsSection = document.createElement('div');
  const tipsHeading = document.createElement('h4');
  tipsHeading.className = 'dept-subhead';
  tipsHeading.textContent = `Automation tips for ${dept.department}`;
  tipsSection.appendChild(tipsHeading);

  const tipsGrid = document.createElement('div');
  tipsGrid.className = 'dept-tips-grid';
  for (const tip of dept.automationTips || []) {
    const card = document.createElement('div');
    card.className = 'dept-tip-card';

    const tipTop = document.createElement('div');
    tipTop.className = 'dept-tip-top';
    const badge = document.createElement('span');
    badge.className = 'dept-tip-badge';
    badge.textContent = tip.badge || 'Automation';
    const impact = document.createElement('span');
    impact.className = 'dept-tip-impact';
    impact.textContent = tip.impact || '';
    tipTop.append(badge, impact);

    const tipTitle = document.createElement('div');
    tipTitle.className = 'dept-tip-title';
    tipTitle.textContent = tip.title;

    const tipDetail = document.createElement('p');
    tipDetail.className = 'dept-tip-detail';
    tipDetail.textContent = tip.detail;

    card.append(tipTop, tipTitle, tipDetail);
    tipsGrid.appendChild(card);
  }
  tipsSection.appendChild(tipsGrid);
  deptDetailPanel.appendChild(tipsSection);
}

function renderDepartmentInsights(departments) {
  if (!deptPieChart || !deptLegend || !deptDetailPanel || departments.length === 0) return;

  let selectedDeptName = departments[0].department;

  const render = () => {
    const totalTasks = Math.max(1, departments.reduce((sum, d) => sum + Number(d.tasks || 0), 0));
    const activeDept = departments.find((d) => d.department === selectedDeptName) || departments[0];

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'dept-pie-svg');
    svg.setAttribute('viewBox', '0 0 210 210');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Pie chart of AI usage percentage by department');

    let currentAngle = 0;
    for (const dept of departments) {
      const fraction = Number(dept.tasks || 0) / totalTasks;
      const sweep = fraction * 360;
      const isSelected = dept.department === activeDept.department;

      let shape;
      if (fraction >= 0.999) {
        shape = document.createElementNS(svgNS, 'circle');
        shape.setAttribute('cx', '105');
        shape.setAttribute('cy', '105');
        shape.setAttribute('r', '72');
        shape.setAttribute('fill', 'none');
        shape.setAttribute('stroke', dept.color);
        shape.setAttribute('stroke-width', '36');
      } else {
        const endAngle = currentAngle + Math.max(4, sweep - 1.5);
        shape = document.createElementNS(svgNS, 'path');
        shape.setAttribute('d', describeDonutArc(105, 105, 92, 54, currentAngle, endAngle));
        shape.setAttribute('fill', dept.color);
      }

      shape.setAttribute('class', `dept-pie-slice${isSelected ? ' is-selected' : ''}`);
      shape.setAttribute('tabindex', '0');
      shape.setAttribute('role', 'button');
      shape.setAttribute('aria-pressed', String(isSelected));
      shape.setAttribute('aria-label', `${dept.department}: ${dept.sharePct}% of AI usage (${dept.tasks} tasks)`);

      const titleEl = document.createElementNS(svgNS, 'title');
      titleEl.textContent = `${dept.department}: ${dept.sharePct}% (${dept.tasks} tasks · ₹${Math.round(dept.usedInr)})`;
      shape.appendChild(titleEl);

      const selectDept = () => {
        selectedDeptName = dept.department;
        render();
      };
      shape.addEventListener('click', selectDept);
      shape.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectDept();
        }
      });

      svg.appendChild(shape);
      currentAngle += sweep;
    }

    const centerPct = document.createElementNS(svgNS, 'text');
    centerPct.setAttribute('x', '105');
    centerPct.setAttribute('y', '102');
    centerPct.setAttribute('text-anchor', 'middle');
    centerPct.setAttribute('font-size', '22');
    centerPct.setAttribute('font-weight', '700');
    centerPct.setAttribute('fill', '#112921');
    centerPct.textContent = `${activeDept.sharePct}%`;

    const centerLabel = document.createElementNS(svgNS, 'text');
    centerLabel.setAttribute('x', '105');
    centerLabel.setAttribute('y', '120');
    centerLabel.setAttribute('text-anchor', 'middle');
    centerLabel.setAttribute('font-size', '11');
    centerLabel.setAttribute('font-weight', '600');
    centerLabel.setAttribute('fill', '#5d766d');
    centerLabel.textContent = activeDept.department;

    svg.append(centerPct, centerLabel);
    deptPieChart.innerHTML = '';
    deptPieChart.appendChild(svg);

    deptLegend.innerHTML = '';
    for (const dept of departments) {
      const isSelected = dept.department === activeDept.department;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dept-legend-btn${isSelected ? ' is-selected' : ''}`;
      btn.setAttribute('aria-pressed', String(isSelected));

      const left = document.createElement('span');
      left.className = 'dept-legend-left';
      const dot = document.createElement('span');
      dot.className = 'dept-legend-dot';
      dot.style.background = dept.color;
      const nameSpan = document.createElement('span');
      nameSpan.textContent = dept.department;
      left.append(dot, nameSpan);

      const meta = document.createElement('span');
      meta.className = 'dept-legend-meta';
      meta.textContent = `${dept.sharePct}% · ${dept.tasks} tasks`;

      btn.append(left, meta);
      btn.addEventListener('click', () => {
        selectedDeptName = dept.department;
        render();
      });
      deptLegend.appendChild(btn);
    }

    renderDepartmentDetail(activeDept);
  };

  render();
}

function renderAutomationOpportunities(opportunities, dataRef) {
  if (!opportunitiesList) return;
  opportunitiesList.innerHTML = '';
  if (!opportunities || opportunities.length === 0) {
    opportunitiesList.innerHTML = '<p class="surface-card-sub">No repetitive patterns detected yet. Click Scan Activity Logs after running workspace tasks.</p>';
    return;
  }

  for (const opp of opportunities) {
    const card = document.createElement('div');
    card.className = 'automation-row';
    const statusLabel =
      opp.status === 'converted'
        ? 'Converted to Workflow'
        : opp.status === 'rejected'
          ? 'Dismissed'
          : `Recommended · ~${opp.estHoursSavedMonth} hrs/mo saved`;

    card.innerHTML = `
      <div class="automation-row-main">
        <div class="automation-badges">
          <span class="dept-tip-badge">${escapeHtml(opp.department)}</span>
          <span class="demo-tag">${escapeHtml(opp.integration || 'SAP + Excel')}</span>
          <span class="automation-status-tag is-${escapeHtml(opp.status)}">${escapeHtml(statusLabel)}</span>
        </div>
        <div class="automation-title">${escapeHtml(opp.title)}</div>
        <div class="automation-desc">${escapeHtml(opp.patternSummary)} (${opp.occurrences} occurrences · ~${opp.avgMinutes} min each)</div>
      </div>
      <div class="table-actions"></div>
    `;

    const actions = card.querySelector('.table-actions');
    if (opp.status === 'recommended') {
      const convertBtn = document.createElement('button');
      convertBtn.type = 'button';
      convertBtn.className = 'table-btn is-primary-pill';
      convertBtn.textContent = 'Approve & Convert';
      convertBtn.addEventListener('click', async () => {
        if (isLiveServer) {
          convertBtn.disabled = true;
          try {
            const res = await fetch(apiUrl(`/api/automation/opportunities/${opp.id}/decision`), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ decision: 'convert' }),
            });
            if (res.ok) {
              const out = await res.json();
              opp.status = out.opportunity.status;
              if (out.workflow) {
                dataRef.workflows = [out.workflow, ...(dataRef.workflows || [])];
              }
            }
          } finally {
            convertBtn.disabled = false;
          }
        } else {
          opp.status = 'converted';
          dataRef.workflows = [
            {
              id: Date.now(),
              title: opp.title,
              department: opp.department,
              integration: opp.integration,
              description: opp.patternSummary,
              scheduleLabel: 'Manager-Approved',
              requiresManagerApproval: opp.requiresApproval,
              status: 'active',
              runCount: 0,
            },
            ...(dataRef.workflows || []),
          ];
        }
        renderAutomationOpportunities(opportunities, dataRef);
        renderWorkflowsList(dataRef.workflows || []);
      });

      const rejectBtn = document.createElement('button');
      rejectBtn.type = 'button';
      rejectBtn.className = 'table-btn';
      rejectBtn.textContent = 'Dismiss';
      rejectBtn.addEventListener('click', async () => {
        if (isLiveServer) {
          await fetch(apiUrl(`/api/automation/opportunities/${opp.id}/decision`), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision: 'reject' }),
          });
        }
        opp.status = 'rejected';
        renderAutomationOpportunities(opportunities, dataRef);
      });

      actions.append(convertBtn, rejectBtn);
    }
    opportunitiesList.appendChild(card);
  }
}

function renderApprovalsList(approvals) {
  if (!approvalsList) return;
  approvalsList.innerHTML = '';
  const pendingCount = (approvals || []).filter((a) => a.status === 'pending').length;
  if (approvalsSub) {
    approvalsSub.textContent = `${pendingCount} pending manager approval`;
  }
  if (!approvals || approvals.length === 0) {
    approvalsList.innerHTML = '<p class="surface-card-sub">No pending automated action requests.</p>';
    return;
  }

  for (const req of approvals) {
    const card = document.createElement('div');
    card.className = 'automation-row';
    card.innerHTML = `
      <div class="automation-row-main">
        <div class="automation-badges">
          <span class="dept-tip-badge">${escapeHtml(req.department)}</span>
          <span class="demo-tag">${escapeHtml(req.impactLabel || 'Action')}</span>
          <span class="automation-status-tag is-${escapeHtml(req.status)}">${escapeHtml(req.status)}</span>
        </div>
        <div class="automation-title">${escapeHtml(req.title)}</div>
        <div class="automation-desc">${escapeHtml(req.actionSummary)} · By ${escapeHtml(req.requestedBy)}</div>
      </div>
      <div class="table-actions"></div>
    `;

    const actions = card.querySelector('.table-actions');
    if (req.status === 'pending') {
      const approveBtn = document.createElement('button');
      approveBtn.type = 'button';
      approveBtn.className = 'table-btn is-primary-pill';
      approveBtn.textContent = 'Approve';
      approveBtn.addEventListener('click', async () => {
        if (isLiveServer) {
          await fetch(apiUrl(`/api/approvals/${req.id}/decision`), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision: 'approve', reviewedBy: 'Manager' }),
          });
        }
        req.status = 'approved';
        renderApprovalsList(approvals);
      });

      const rejectBtn = document.createElement('button');
      rejectBtn.type = 'button';
      rejectBtn.className = 'table-btn';
      rejectBtn.textContent = 'Reject';
      rejectBtn.addEventListener('click', async () => {
        if (isLiveServer) {
          await fetch(apiUrl(`/api/approvals/${req.id}/decision`), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision: 'reject', reviewedBy: 'Manager' }),
          });
        }
        req.status = 'rejected';
        renderApprovalsList(approvals);
      });
      actions.append(approveBtn, rejectBtn);
    }
    approvalsList.appendChild(card);
  }
}

function renderWorkflowsList(workflows) {
  if (!workflowsList) return;
  workflowsList.innerHTML = '';
  if (workflowsSub) {
    workflowsSub.textContent = `${(workflows || []).length} active workflows`;
  }
  for (const wf of workflows || []) {
    const card = document.createElement('div');
    card.className = 'automation-row';
    card.innerHTML = `
      <div class="automation-row-main">
        <div class="automation-badges">
          <span class="dept-tip-badge">${escapeHtml(wf.department)}</span>
          <span class="demo-tag">${escapeHtml(wf.integration || 'Workflow')}</span>
          <span class="demo-tag">${escapeHtml(wf.scheduleLabel || 'On-demand')}</span>
        </div>
        <div class="automation-title">${escapeHtml(wf.title)}</div>
        <div class="automation-desc">${escapeHtml(wf.description)}</div>
      </div>
      <span class="surface-card-sub">${Number(wf.runCount || 0)} runs</span>
    `;
    workflowsList.appendChild(card);
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const dashboardData = await loadDashboardData();
renderKpis(dashboardData.kpis);
renderUsersTable(dashboardData.users);
renderDepartmentInsights(buildDepartmentFallback(dashboardData));
renderAutomationOpportunities(dashboardData.automationOpportunities || ADMIN_DEMO_DATA.automationOpportunities, dashboardData);
renderApprovalsList(dashboardData.approvalRequests || ADMIN_DEMO_DATA.approvalRequests);
renderWorkflowsList(dashboardData.workflows || ADMIN_DEMO_DATA.workflows);
renderTasksByTypeChart(dashboardData.tasksByType);
renderDailyCostLineChart(dashboardData.dailyCost30Days);
renderRecentActivity(dashboardData.recentActivity);

scanOpportunitiesBtn?.addEventListener('click', async () => {
  if (!isLiveServer) {
    renderAutomationOpportunities(dashboardData.automationOpportunities || ADMIN_DEMO_DATA.automationOpportunities, dashboardData);
    return;
  }
  scanOpportunitiesBtn.disabled = true;
  try {
    const res = await fetch(apiUrl('/api/automation/scan'), { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      dashboardData.automationOpportunities = data.opportunities || [];
      renderAutomationOpportunities(dashboardData.automationOpportunities, dashboardData);
    }
  } finally {
    scanOpportunitiesBtn.disabled = false;
  }
});
