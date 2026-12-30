const AUTH_KEY = 'inera_auth_session';
try {
  if (!localStorage.getItem(AUTH_KEY)) {
    window.location.replace('./login.html');
  }
} catch {
  // Ignore storage access errors
}

const STORAGE_KEY = 'claude_cowork_workspace_v1';
const BACKEND_URL_KEY = 'inera_backend_url';
const DEFAULT_GITHUB_BACKEND_URL = 'https://576a7aab65ea7c59-103-240-234-161.serveousercontent.com';
let activeFallbackBaseUrl = '';

function syncBackendUrlFromQuery() {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramUrl = (params.get('backend') || params.get('api') || '').trim();
    if (paramUrl) {
      if (paramUrl.toLowerCase() === 'reset' || paramUrl.toLowerCase() === 'local') {
        localStorage.removeItem(BACKEND_URL_KEY);
      } else {
        localStorage.setItem(BACKEND_URL_KEY, paramUrl.replace(/\/+$/, ''));
      }
      return;
    }
    const existing = (localStorage.getItem(BACKEND_URL_KEY) || '').trim();
    if (
      existing &&
      (existing.includes('.trycloudflare.com') ||
        existing.includes('.lhr.life') ||
        existing.includes('.serveousercontent.com') ||
        existing.includes('.serveo.net'))
    ) {
      if (DEFAULT_GITHUB_BACKEND_URL) {
        if (existing !== DEFAULT_GITHUB_BACKEND_URL) {
          localStorage.setItem(BACKEND_URL_KEY, DEFAULT_GITHUB_BACKEND_URL);
        }
      } else {
        localStorage.removeItem(BACKEND_URL_KEY);
      }
    }
  } catch {
    // Ignore storage/URL errors
  }
}
syncBackendUrlFromQuery();

function getConfiguredBackendUrl() {
  try {
    const saved = localStorage.getItem(BACKEND_URL_KEY) || '';
    if (saved.trim()) return saved.trim().replace(/\/+$/, '');
  } catch {
    // Ignore storage errors
  }
  return '';
}

function getApiBaseUrl() {
  if (activeFallbackBaseUrl) return activeFallbackBaseUrl;
  const configured = getConfiguredBackendUrl();
  if (configured) return configured;
  if (window.location.hostname.endsWith('.github.io')) return DEFAULT_GITHUB_BACKEND_URL;
  if (isStaticHost()) return 'http://localhost:4300';
  return '';
}

function apiUrl(apiPath) {
  const cleanPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const base = getApiBaseUrl();
  return base ? `${base}${cleanPath}` : `.${cleanPath}`;
}

const WELCOME_MESSAGE =
  "Hi! I'm INERA AI Assistant. Your intelligent work partner. I help you complete tasks, simplify workflows, access business information and automate repetitive activities. What would you like to get done today?";

const CURATED_HERO_SUGGESTIONS = [
  'Show outstanding balances across customers',
  'Generate customer-wise sales report',
  'Draft overdue payment reminder email',
  'Analyze uploaded Excel spreadsheet',
];

const OFFICE_TEMPLATES = [
  {
    tag: 'Document',
    title: 'Executive Brief & Memo',
    desc: 'Turn rough bullet points into a crisp leadership brief with recommendations.',
    mode: 'cowork',
    prompt: 'Draft a one-page executive brief. Ask me for the key topic, audience, and 3 core points—or start with a clean template I can edit.',
  },
  {
    tag: 'Table',
    title: 'Project Action & Risk Matrix',
    desc: 'Generate a structured workstream table with owners, deadlines, and risks.',
    mode: 'cowork',
    prompt: 'Create a structured project launch action plan table with columns for Workstream, Owner, Priority, Target Date, and Key Risk.',
  },
  {
    tag: 'Email',
    title: 'Client / Stakeholder Update',
    desc: 'Polished weekly progress email covering wins, blockers, and next steps.',
    mode: 'cowork',
    prompt: 'Draft a crisp weekly stakeholder update email covering progress, upcoming milestones, and one decision needed.',
  },
  {
    tag: 'Merged',
    title: 'Meeting Notes → Decisions + Tasks',
    desc: 'Analyze notes in chat and output a clean action checklist in Cowork Canvas.',
    mode: 'merged',
    prompt: 'I want to convert raw meeting notes into a summary, key decisions, and an owner-assigned checklist. Set up the structure and ask for my notes.',
  },
  {
    tag: 'SOP',
    title: 'Team Workflow / SOP Guide',
    desc: 'Step-by-step standard operating procedure with roles and QA checks.',
    mode: 'cowork',
    prompt: 'Create a reusable team SOP document template with Purpose, Roles, Step-by-Step Process, and Review Checklist.',
  },
  {
    tag: 'Suggest',
    title: 'Brainstorm & Prioritize Ideas',
    desc: 'Chat through options with Inera and compare trade-offs in a scoring table.',
    mode: 'merged',
    prompt: 'Help me brainstorm 5 practical initiatives for our team this quarter and score them in a comparison table by Impact vs Effort.',
  },
];

const STARTER_DAILY_TASKS = [
  {
    id: 'daily-1',
    title: 'Q4 Sales Analysis',
    dataUsed: 'Q4_Sales_Report.csv',
    usedDate: 'Dec 3',
    threadId: 'starter-1',
    doc: {
      title: 'Q4 Sales Analysis',
      kind: 'table',
      content:
        '# Q4 Sales Analysis\n\n' +
        'Source data: `Q4_Sales_Report.csv` (Dec 3)\n\n' +
        '| Region | Q4 Target | Actual | Variance |\n' +
        '| --- | --- | --- | --- |\n' +
        '| North | \$420,000 | \$448,500 | +6.8% |\n' +
        '| West | \$310,000 | \$298,200 | -3.8% |\n' +
        '| South | \$265,000 | \$281,000 | +6.0% |\n\n' +
        '## Next Steps\n' +
        '- [ ] Review West region pipeline adjustments\n' +
        '- [ ] Share final summary with leadership\n',
    },
  },
  {
    id: 'daily-2',
    title: 'Client Proposal Brief',
    dataUsed: 'Meeting_Notes.md',
    usedDate: 'Dec 3',
    threadId: 'starter-2',
    doc: {
      title: 'Client Proposal Brief',
      kind: 'document',
      content:
        '# Client Proposal Brief\n\n' +
        'Source data: `Meeting_Notes.md` (Dec 3)\n\n' +
        '## Summary\n' +
        'Follow-up scope covering rollout timeline, onboarding support, and Q1 milestones discussed in the client call.\n\n' +
        '## Checklist\n' +
        '- [ ] Confirm final pricing tier\n' +
        '- [ ] Send proposal email to stakeholder\n',
    },
  },
];

const STARTER_THREADS = [
  {
    id: 'starter-1',
    title: 'Q4 Launch Plan & Stakeholder Brief',
    mode: 'merged',
    pinned: true,
    unread: false,
    workspaceId: null,
    updatedAt: Date.now() - 3600 * 1000 * 3,
    messages: [
      {
        role: 'user',
        content: 'Help me structure a Q4 launch plan with an executive summary and owner table.',
      },
      {
        role: 'assistant',
        content:
          'Here is a streamlined Q4 launch framework ready to customize in the **Cowork Canvas**.\n\n' +
          '<cowork-doc title="Q4 Launch Plan" kind="plan">\n' +
          '# Q4 Launch Plan\n\n' +
          '## Executive Summary\n' +
          'Coordinate product readiness, documentation, and customer rollout across a 3-week launch window.\n\n' +
          '| Phase | Owner | Deliverable | Target |\n' +
          '| --- | --- | --- | --- |\n' +
          '| Readiness | Product | Final scope & QA sign-off | Week 1 |\n' +
          '| Enablement | Ops / Marketing | Customer guide & launch email | Week 2 |\n' +
          '| Rollout | Support & Eng | Phased release & monitoring | Week 3 |\n' +
          '</cowork-doc>\n\n' +
          '<cowork-suggest>["Turn this into a kickoff email", "Add risk mitigation rows", "Break Week 1 into daily tasks"]</cowork-suggest>',
      },
    ],
  },
  {
    id: 'starter-2',
    title: 'Client Proposal Review Notes',
    mode: 'cowork',
    pinned: false,
    unread: true,
    workspaceId: null,
    updatedAt: Date.now() - 3600 * 1000 * 24,
    messages: [],
  },
  {
    id: 'starter-3',
    title: 'Weekly Ops Sync Checklist',
    mode: 'chat',
    pinned: false,
    unread: false,
    workspaceId: null,
    updatedAt: Date.now() - 3600 * 1000 * 36,
    messages: [],
  },
  {
    id: 'starter-4',
    title: 'Vendor Comparison Matrix',
    mode: 'cowork',
    pinned: false,
    unread: false,
    workspaceId: null,
    updatedAt: Date.now() - 3600 * 1000 * 48,
    messages: [],
  },
  {
    id: 'starter-5',
    title: 'Board Update Email Draft',
    mode: 'merged',
    pinned: false,
    unread: true,
    workspaceId: null,
    updatedAt: Date.now() - 3600 * 1000 * 72,
    messages: [],
  },
  {
    id: 'starter-6',
    title: 'Hiring Interview Scorecard',
    mode: 'cowork',
    pinned: false,
    unread: false,
    workspaceId: null,
    updatedAt: Date.now() - 3600 * 1000 * 96,
    messages: [],
  },
];

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        threads: Array.isArray(parsed.threads) ? parsed.threads : [...STARTER_THREADS],
        workspaces: Array.isArray(parsed.workspaces) ? parsed.workspaces : [],
        library: Array.isArray(parsed.library) ? parsed.library : [],
        dailyTasks: Array.isArray(parsed.dailyTasks) ? parsed.dailyTasks : [...STARTER_DAILY_TASKS],
        settings: {
          userName: parsed.settings?.userName || 'Sunil Rawat',
          customTone: parsed.settings?.customTone || '',
        },
        mode: parsed.mode || 'merged',
      };
    }
  } catch {
    // Ignore corrupt localStorage
  }
  return {
    threads: [...STARTER_THREADS],
    workspaces: [],
    library: [],
    dailyTasks: [...STARTER_DAILY_TASKS],
    settings: {
      userName: 'Sunil Rawat',
      customTone: '',
    },
    mode: 'merged',
  };
}

const state = loadState();
let activeThreadId = null;
let activeWorkspaceId = null;
let activeSubView = null; // null | 'library' | 'office' | 'suggestions'
let historyFilter = 'all';
let searchQuery = '';
let pendingAttachments = [];
let activeCanvasDoc = { title: 'Office Deliverable', kind: 'document', content: '' };
let canvasEditMode = false;
let hasBackend = false;
let backendDetectPromise = null;
let isGenerating = false;
let currentAbortController = null;
let heroSuggestions = [...CURATED_HERO_SUGGESTIONS];

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        threads: state.threads,
        workspaces: state.workspaces,
        library: state.library,
        dailyTasks: state.dailyTasks,
        settings: state.settings,
        mode: state.mode,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

/* DOM References */
const appShell = document.getElementById('app-shell');
const sidebar = document.getElementById('sidebar');
const sidebarScrim = document.getElementById('sidebar-scrim');
const collapseSidebarBtn = document.getElementById('collapse-sidebar-btn');
const expandSidebarBtn = document.getElementById('expand-sidebar-btn');
const toggleSearchBtn = document.getElementById('toggle-search-btn');
const sidebarSearchBox = document.getElementById('sidebar-search-box');
const sidebarSearchInput = document.getElementById('sidebar-search-input');
const newChatBtn = document.getElementById('new-chat-btn');
const brandHomeBtn = document.getElementById('brand-home-btn');
const workspaceListEl = document.getElementById('workspace-list');
const historyListEl = document.getElementById('history-list');
const activeWorkspacePill = document.getElementById('active-workspace-pill');
const activeWorkspaceName = document.getElementById('active-workspace-name');
const clearWorkspaceBtn = document.getElementById('clear-workspace-btn');

const mainContent = document.getElementById('main-content');
const conversationColumn = document.getElementById('conversation-column');
const panelView = document.getElementById('panel-view');
const chatScroll = document.getElementById('chat-scroll');
const heroEmpty = document.getElementById('hero-empty');
const heroTitle = document.getElementById('hero-title');
const heroMotivation = document.getElementById('hero-motivation');
const messagesList = document.getElementById('messages-list');
const heroSuggestionsEl = document.getElementById('hero-suggestions');
const heroSuggestionsList = document.getElementById('hero-suggestions-list');
const refreshSuggestionsBtn = document.getElementById('refresh-suggestions-btn');

const composerForm = document.getElementById('composer-form');
const promptInput = document.getElementById('prompt-input');
const voiceBtn = document.getElementById('voice-btn');
const sendBtn = document.getElementById('send-btn');
const stopBtn = document.getElementById('stop-btn');
const attachmentStrip = document.getElementById('attachment-strip');
const hiddenFileInput = document.getElementById('hidden-file-input');

const navDailyBtn = document.getElementById('nav-daily-btn');
const dailyCountBadge = document.getElementById('daily-count-badge');
const toggleDailyPill = document.getElementById('toggle-daily-pill');
const dailyPillDot = document.getElementById('daily-pill-dot');
const dailyPillLabel = document.getElementById('daily-pill-label');
const openOfficeHubPill = document.getElementById('open-office-hub-pill');
const toggleCanvasBtn = document.getElementById('toggle-canvas-btn');

const dailyCanvas = document.getElementById('daily-canvas');
const dailyCloseBtn = document.getElementById('daily-close-btn');
const dailyDateLabel = document.getElementById('daily-date-label');
const dailyRingFill = document.getElementById('daily-ring-fill');
const dailyPendingNum = document.getElementById('daily-pending-num');
const dailyPendingSub = document.getElementById('daily-pending-sub');
const dailyTaskList = document.getElementById('daily-task-list');
const dailyRemindersList = document.getElementById('daily-reminders-list');
const dailyEmptyState = document.getElementById('daily-empty-state');
const taskGraphStacked = document.getElementById('task-graph-stacked');
const taskGraphRows = document.getElementById('task-graph-rows');

const TASK_TYPE_DEFINITIONS = [
  {
    key: 'excel',
    label: 'Excel & Tables',
    color: '#14594b',
    icon: './assets/task-excel-3d.png',
    prompt: 'Build an Excel tracker table with columns and formulas for ',
    match: (text) => /\b(excel|csv|table|matrix|sheet|tracker|scorecard|sales|budget)\b/i.test(text),
  },
  {
    key: 'docs',
    label: 'Docs & Briefs',
    color: '#2563eb',
    icon: './assets/task-docs-3d.png',
    prompt: 'Draft an executive brief and action plan for ',
    match: (text) => /\b(brief|memo|proposal|plan|doc|sop|report|launch)\b/i.test(text),
  },
  {
    key: 'email',
    label: 'Emails & Replies',
    color: '#d96b38',
    icon: './assets/task-email-3d.png',
    prompt: 'Write a clear client update email about ',
    match: (text) => /\b(email|reply|stakeholder|update|follow-up|board)\b/i.test(text),
  },
  {
    key: 'notes',
    label: 'Notes & Chat',
    color: '#6d5bd0',
    icon: './assets/task-notes-3d.png',
    prompt: 'Summarize meeting notes and extract action items for ',
    match: () => true,
  },
];

const coworkCanvas = document.getElementById('cowork-canvas');
const canvasKindBadge = document.getElementById('canvas-kind-badge');
const canvasTitleInput = document.getElementById('canvas-title-input');
const canvasPreview = document.getElementById('canvas-preview');
const canvasEditor = document.getElementById('canvas-editor');
const canvasPreviewTab = document.getElementById('canvas-preview-tab');
const canvasEditTab = document.getElementById('canvas-edit-tab');
const canvasCopyBtn = document.getElementById('canvas-copy-btn');
const canvasCsvBtn = document.getElementById('canvas-csv-btn');
const canvasDownloadBtn = document.getElementById('canvas-download-btn');
const canvasSaveBtn = document.getElementById('canvas-save-btn');
const canvasCloseBtn = document.getElementById('canvas-close-btn');

const settingsDialog = document.getElementById('settings-dialog');
const settingsForm = document.getElementById('settings-form');
const userNameInput = document.getElementById('user-name-input');
const customToneInput = document.getElementById('custom-tone-input');
const backendUrlInput = document.getElementById('backend-url-input');

const workspaceDialog = document.getElementById('workspace-dialog');
const workspaceForm = document.getElementById('workspace-form');
const workspaceNameInput = document.getElementById('workspace-name-input');
const workspaceContextInput = document.getElementById('workspace-context-input');

const notesDialog = document.getElementById('notes-dialog');
const notesForm = document.getElementById('notes-form');
const notesTitleInput = document.getElementById('notes-title-input');
const notesContentInput = document.getElementById('notes-content-input');

const commandDialog = document.getElementById('command-dialog');
const commandInput = document.getElementById('command-input');
const commandResults = document.getElementById('command-results');

const profileNameEl = document.getElementById('profile-name');
const profileAvatarEl = document.getElementById('profile-avatar');
const toastRegion = document.getElementById('toast-region');

/* Progressive Enhancement Fallbacks */
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
}

if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

/* Utilities */
function showToast(text, onUndo = null) {
  const item = document.createElement('div');
  item.className = 'toast-item';
  const span = document.createElement('span');
  span.textContent = text;
  item.appendChild(span);

  if (typeof onUndo === 'function') {
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'toast-undo-btn';
    undoBtn.textContent = 'Undo';
    undoBtn.addEventListener('click', () => {
      onUndo();
      item.remove();
    });
    item.appendChild(undoBtn);
  }

  toastRegion.appendChild(item);
  setTimeout(() => item.remove(), onUndo ? 4000 : 2600);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatInlineMarkdown(escapedLine) {
  return escapedLine
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
      const cleanUrl = url.replaceAll('&amp;', '&');
      return `<a href="${cleanUrl}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    })
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/_([^_]+)_/g, '<em>$1</em>');
}

function parseCsv(text) {
  const rows = [];
  let currentRow = [];
  let currentCell = '';
  let inQuotes = false;
  const input = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\n') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }
  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c !== '')) rows.push(currentRow);
  return rows;
}

function markdownTableToCsv(mdText) {
  const lines = String(mdText || '').split('\n');
  const tableLines = [];
  let inTable = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('|') && trimmed.includes('|')) {
      inTable = true;
      if (!/^\s*\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/.test(trimmed)) {
        tableLines.push(trimmed);
      }
    } else if (inTable) {
      break;
    }
  }

  if (tableLines.length === 0) return '';
  return tableLines
    .map((row) =>
      row
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((cell) => {
          const clean = cell.trim();
          return /[",\n]/.test(clean) ? `"${clean.replaceAll('"', '""')}"` : clean;
        })
        .join(',')
    )
    .join('\n');
}

function renderSafeMarkdown(rawText, { interactiveCheckboxes = false } = {}) {
  const text = String(rawText || '');
  let taskCheckboxIndex = 0;
  const codeBlocks = [];
  const withPlaceholders = text.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_m, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push({ lang: lang || 'text', code });
    return `@@CODEBLOCK_${idx}@@`;
  });

  const lines = withPlaceholders.split('\n');
  const html = [];
  let inUl = false;
  let inOl = false;
  let tableRows = [];

  const flushLists = () => {
    if (inUl) {
      html.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      html.push('</ol>');
      inOl = false;
    }
  };

  const flushTable = () => {
    if (tableRows.length === 0) return;
    const rows = tableRows.filter((r) => !/^\s*\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/.test(r));
    if (rows.length === 0) {
      tableRows = [];
      return;
    }
    const splitRow = (r) =>
      r
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => formatInlineMarkdown(escapeHtml(c.trim())));

    const headerCells = splitRow(rows[0]);
    html.push('<table><thead><tr>');
    for (const cell of headerCells) {
      html.push(`<th scope="col">${cell}</th>`);
    }
    html.push('</tr></thead><tbody>');
    for (let i = 1; i < rows.length; i++) {
      const cells = splitRow(rows[i]);
      html.push('<tr>');
      for (const cell of cells) {
        html.push(`<td>${cell}</td>`);
      }
      html.push('</tr>');
    }
    html.push('</tbody></table>');
    tableRows = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (/^@@CODEBLOCK_(\d+)@@$/.test(trimmed)) {
      flushLists();
      flushTable();
      const idx = Number(trimmed.match(/^@@CODEBLOCK_(\d+)@@$/)[1]);
      const block = codeBlocks[idx];
      html.push(
        `<pre tabindex="0"><code class="language-${escapeHtml(block.lang)}">${escapeHtml(block.code.trimEnd())}</code></pre>`
      );
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.includes('|')) {
      flushLists();
      tableRows.push(rawLine);
      continue;
    } else {
      flushTable();
    }

    if (!trimmed) {
      flushLists();
      continue;
    }

    if (trimmed.startsWith('### ')) {
      flushLists();
      html.push(`<h3>${formatInlineMarkdown(escapeHtml(trimmed.slice(4)))}</h3>`);
      continue;
    }
    if (trimmed.startsWith('## ')) {
      flushLists();
      html.push(`<h2>${formatInlineMarkdown(escapeHtml(trimmed.slice(3)))}</h2>`);
      continue;
    }
    if (trimmed.startsWith('# ')) {
      flushLists();
      html.push(`<h1>${formatInlineMarkdown(escapeHtml(trimmed.slice(2)))}</h1>`);
      continue;
    }
    if (trimmed.startsWith('> ')) {
      flushLists();
      html.push(`<blockquote><p>${formatInlineMarkdown(escapeHtml(trimmed.slice(2)))}</p></blockquote>`);
      continue;
    }
    if (/^[-*]\s+\[( |x|X)\]\s+/.test(trimmed)) {
      if (!inUl) {
        flushLists();
        html.push('<ul>');
        inUl = true;
      }
      const checked = /^[-*]\s+\[(x|X)\]/.test(trimmed);
      const body = trimmed.replace(/^[-*]\s+\[( |x|X)\]\s+/, '');
      const idx = taskCheckboxIndex++;
      if (interactiveCheckboxes) {
        html.push(
          `<li class="${checked ? 'is-checked-item' : ''}"><input type="checkbox" class="canvas-task-check" data-task-idx="${idx}" ${checked ? 'checked' : ''} aria-label="${escapeHtml(body)}"> ${formatInlineMarkdown(escapeHtml(body))}</li>`
        );
      } else {
        html.push(
          `<li><input type="checkbox" ${checked ? 'checked' : ''} disabled> ${formatInlineMarkdown(escapeHtml(body))}</li>`
        );
      }
      continue;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      if (!inUl) {
        flushLists();
        html.push('<ul>');
        inUl = true;
      }
      html.push(`<li>${formatInlineMarkdown(escapeHtml(trimmed.slice(2)))}</li>`);
      continue;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      if (!inOl) {
        flushLists();
        html.push('<ol>');
        inOl = true;
      }
      const body = trimmed.replace(/^\d+\.\s+/, '');
      html.push(`<li>${formatInlineMarkdown(escapeHtml(body))}</li>`);
      continue;
    }

    flushLists();
    html.push(`<p>${formatInlineMarkdown(escapeHtml(trimmed))}</p>`);
  }

  flushLists();
  flushTable();
  return html.join('\n');
}

function parseAssistantOutput(rawContent) {
  let text = String(rawContent || '');
  const docs = [];
  let suggestions = [];

  text = text.replace(/<cowork-doc\s+title="([^"]*)"(?:\s+kind="([^"]*)")?\s*>([\s\S]*?)<\/cowork-doc>/g, (_m, title, kind, body) => {
    docs.push({
      title: title || 'Office Deliverable',
      kind: kind || 'document',
      content: body.trim(),
    });
    return `\n[[COWORK_DOC_${docs.length - 1}]]\n`;
  });

  // Handle unclosed <cowork-doc> while streaming
  const partialDocMatch = text.match(/<cowork-doc\s+title="([^"]*)"(?:\s+kind="([^"]*)")?\s*>([\s\S]*)$/);
  if (partialDocMatch) {
    docs.push({
      title: partialDocMatch[1] || 'Drafting Deliverable...',
      kind: partialDocMatch[2] || 'document',
      content: partialDocMatch[3].trim(),
      streaming: true,
    });
    text = text.slice(0, partialDocMatch.index) + `\n[[COWORK_DOC_${docs.length - 1}]]\n`;
  }

  text = text.replace(/<cowork-suggest>([\s\S]*?)<\/cowork-suggest>/g, (_m, jsonText) => {
    const rawBlock = jsonText.trim();
    try {
      const parsed = JSON.parse(rawBlock);
      if (Array.isArray(parsed)) suggestions = parsed.slice(0, 4);
    } catch {
      const lines = rawBlock
        .split(/\r?\n/)
        .map((line) => line.trim().replace(/^[-*\d.)\s"]+/, '').replace(/[",\s]+$/, '').replace(/^Idea\s*\d+\s*:\s*/i, ''))
        .filter((line) => line.length >= 4 && line.length <= 120);
      if (lines.length) suggestions = lines.slice(0, 4);
    }
    return '';
  });

  // Hide partial <cowork-suggest> tag during streaming
  text = text.replace(/<cowork-suggest>[\s\S]*$/, '');

  return { text: text.trim(), docs, suggestions };
}

/* Static Profile Initialization */
function isStaticHost() {
  const host = window.location.hostname || '';
  return window.location.protocol === 'file:' || host.endsWith('.github.io');
}

function getAuthSessionInfo() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function updateSidebarBudgetMeter(user) {
  if (!user || !Number.isFinite(user.limitInr)) return;
  const limit = Math.max(1, Math.round(user.limitInr));
  const used = Math.max(0, Number(user.usedInr || 0));
  const left = Math.max(0, Math.round(limit - used));
  const pctLeft = Math.max(0, Math.min(100, Math.round((left / limit) * 100)));

  const box = document.querySelector('.sidebar-budget-box');
  if (!box) return;
  const topSpans = box.querySelectorAll('.sidebar-budget-top span');
  if (topSpans[1]) topSpans[1].textContent = `${pctLeft}% left`;
  const textEl = box.querySelector('.sidebar-budget-text');
  if (textEl) textEl.textContent = `₹${left.toLocaleString('en-IN')} left of ₹${limit.toLocaleString('en-IN')}`;
  const fillEl = box.querySelector('.sidebar-budget-fill');
  if (fillEl) fillEl.style.width = `${pctLeft}%`;
}

async function probeHealthAt(base, qs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${base ? `${base}/api/health` : './api/health'}${qs}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok ? data : null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function detectBackend() {
  activeFallbackBaseUrl = '';
  const base = getApiBaseUrl();
  if (isStaticHost() && !getConfiguredBackendUrl() && window.location.protocol === 'file:' && !window.location.hostname) {
    return false;
  }
  const run = (async () => {
    const session = getAuthSessionInfo();
    const qs = session.email ? `?email=${encodeURIComponent(session.email)}` : '';
    const candidates = [base];
    if (window.location.hostname.endsWith('.github.io')) {
      for (const localCandidate of ['http://127.0.0.1:4300', 'http://localhost:4300']) {
        if (!candidates.includes(localCandidate)) candidates.push(localCandidate);
      }
    }
    for (const candidate of candidates) {
      const data = await probeHealthAt(candidate, qs);
      if (data) {
        hasBackend = true;
        if (candidate !== base && (candidate.startsWith('http://127.0.0.1') || candidate.startsWith('http://localhost'))) {
          activeFallbackBaseUrl = candidate;
        }
        if (data.activeUser) updateSidebarBudgetMeter(data.activeUser);
        renderDailyReminders();
        return true;
      }
    }
    hasBackend = false;
    return false;
  })();
  backendDetectPromise = run;
  return run;
}

function updateStatusUI() {
  const name = state.settings.userName?.trim() || 'User';
  profileNameEl.textContent = name;
  profileAvatarEl.textContent = name[0].toUpperCase();
  updateModeUI();
}

/* Sidebar & Workspace Rendering */
function renderWorkspaces() {
  workspaceListEl.innerHTML = '';
  for (const ws of state.workspaces) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `workspace-pill-row${activeWorkspaceId === ws.id ? ' is-active' : ''}`;
    btn.innerHTML = `<span class="workspace-badge-dot" aria-hidden="true"></span><span class="history-title">${escapeHtml(ws.name)}</span>`;
    btn.addEventListener('click', () => {
      activeWorkspaceId = activeWorkspaceId === ws.id ? null : ws.id;
      renderWorkspaces();
      renderWorkspaceBadge();
      showToast(activeWorkspaceId ? `Workspace: ${ws.name}` : 'Exited workspace');
    });
    li.appendChild(btn);
    workspaceListEl.appendChild(li);
  }
}

function renderWorkspaceBadge() {
  const ws = state.workspaces.find((w) => w.id === activeWorkspaceId);
  if (ws) {
    activeWorkspacePill.hidden = false;
    activeWorkspaceName.textContent = ws.name;
  } else {
    activeWorkspacePill.hidden = true;
  }
}

function renderHistory() {
  renderTaskTypeGraph();
  historyListEl.innerHTML = '';
  const filtered = state.threads
    .filter((t) => (historyFilter === 'all' ? true : t.mode === historyFilter))
    .filter((t) =>
      searchQuery ? t.title.toLowerCase().includes(searchQuery.toLowerCase()) : true
    )
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);

  for (const thread of filtered) {
    const li = document.createElement('li');
    li.className = `history-row${thread.id === activeThreadId && !activeSubView ? ' is-active' : ''}`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-item-btn';
    btn.innerHTML = `<span class="history-title">${escapeHtml(thread.title)}</span>`;
    btn.addEventListener('click', () => openThread(thread.id));

    const badges = document.createElement('div');
    badges.className = 'history-badges';

    if (thread.unread) {
      const dot = document.createElement('span');
      dot.className = `history-dot${thread.mode === 'cowork' ? ' is-cowork' : ''}`;
      dot.setAttribute('aria-hidden', 'true');
      badges.appendChild(dot);
    }

    const pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = `history-action-btn${thread.pinned ? ' is-pinned' : ''}`;
    pinBtn.setAttribute('aria-label', thread.pinned ? `Unpin ${thread.title}` : `Pin ${thread.title}`);
    pinBtn.innerHTML = `
      <svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="${thread.pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 17v5"/>
        <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>
      </svg>`;
    pinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      thread.pinned = !thread.pinned;
      saveState();
      renderHistory();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'history-action-btn';
    delBtn.setAttribute('aria-label', `Delete ${thread.title}`);
    delBtn.textContent = '×';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.threads = state.threads.filter((t) => t.id !== thread.id);
      if (activeThreadId === thread.id) {
        activeThreadId = null;
      }
      saveState();
      renderHistory();
      renderStage();
    });

    badges.appendChild(pinBtn);
    badges.appendChild(delBtn);
    li.appendChild(btn);
    li.appendChild(badges);
    historyListEl.appendChild(li);
  }
}

/* Stage & Messages Rendering */
function getActiveThread() {
  return state.threads.find((t) => t.id === activeThreadId) || null;
}

const MOTIVATIONAL_LINES = [
  WELCOME_MESSAGE,
];

let currentMotivationLine = WELCOME_MESSAGE;

function pickMotivationalLine() {
  let prevIdx = -1;
  try {
    prevIdx = Number(sessionStorage.getItem('inera_last_quote_idx') ?? -1);
  } catch {
    prevIdx = -1;
  }
  let idx = Math.floor(Math.random() * MOTIVATIONAL_LINES.length);
  if (MOTIVATIONAL_LINES.length > 1 && idx === prevIdx) {
    idx = (idx + 1 + Math.floor(Math.random() * (MOTIVATIONAL_LINES.length - 1))) % MOTIVATIONAL_LINES.length;
  }
  try {
    sessionStorage.setItem('inera_last_quote_idx', String(idx));
  } catch {
    // Ignore storage errors
  }
  currentMotivationLine = MOTIVATIONAL_LINES[idx];
}

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function updateModeUI() {
  promptInput.placeholder = 'Ask Inera anything or run a workflow...';
  const fullName = state.settings.userName?.trim() || 'Sunil';
  const firstName = fullName.split(/\s+/)[0];
  heroTitle.textContent = `${getTimeGreeting()}, ${firstName}`;
  if (heroMotivation) heroMotivation.textContent = WELCOME_MESSAGE;
}

function renderHeroSuggestions() {
  heroSuggestionsList.innerHTML = '';
  for (const text of heroSuggestions) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'suggest-chip';
    btn.textContent = text;
    btn.addEventListener('click', () => {
      promptInput.value = text;
      syncComposerButtons();
      sendMessage();
    });
    heroSuggestionsList.appendChild(btn);
  }
}

function renderStage() {
  updateModeUI();
  renderWorkspaceBadge();
  renderAttachments();

  if (activeSubView) {
    panelView.hidden = false;
    chatScroll.hidden = true;
    document.getElementById('composer-region').hidden = true;
    mainContent.classList.add('has-messages');
    renderSubView();
    return;
  }

  panelView.hidden = true;
  chatScroll.hidden = false;
  document.getElementById('composer-region').hidden = false;

  const thread = getActiveThread();
  const hasMessages = Boolean(thread && thread.messages.length > 0);

  conversationColumn.classList.toggle('is-hero', !hasMessages);
  mainContent.classList.toggle('has-messages', hasMessages);
  heroEmpty.hidden = hasMessages;
  heroSuggestionsEl.hidden = hasMessages;
  messagesList.hidden = !hasMessages;

  if (hasMessages) {
    renderMessages(thread);
  } else {
    messagesList.innerHTML = '';
    renderHeroSuggestions();
  }
}

const COPY_ICON_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="4.5" width="10.5" height="13" rx="2"/><path d="M5 8.5v9.5a2 2 0 0 0 2 2h8.5"/></svg>`;
const CHECK_ICON_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
const REPLY_ICON_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 13L4 8l5-5"/><path d="M4 8h11a5 5 0 0 1 0 10H7"/></svg>`;
const EDIT_ICON_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>`;

async function copyTextWithFeedback(text, btn, toastMsg = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  btn.innerHTML = CHECK_ICON_SVG;
  btn.classList.add('is-copied');
  showToast(toastMsg);
  setTimeout(() => {
    btn.innerHTML = COPY_ICON_SVG;
    btn.classList.remove('is-copied');
  }, 1800);
}

function formatRelativeTime(ts) {
  if (!ts) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function renderMessages(thread) {
  messagesList.innerHTML = '';
  thread.messages.forEach((msg, idx) => {
    const row = document.createElement('div');
    row.className = `msg-row ${msg.role === 'user' ? 'is-user' : 'is-assistant'}`;

    if (msg.role === 'user') {
      const userText = msg.displayContent || msg.content;
      if (msg.editing) {
        const editBox = document.createElement('div');
        editBox.className = 'user-edit-box';

        const textarea = document.createElement('textarea');
        textarea.className = 'user-edit-textarea';
        textarea.value = userText;
        textarea.setAttribute('aria-label', 'Edit question');

        const controls = document.createElement('div');
        controls.className = 'user-edit-controls';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'user-edit-cancel';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.addEventListener('click', () => {
          delete msg.editing;
          renderMessages(thread);
        });

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'user-edit-save';
        saveBtn.textContent = 'Send';
        const submitEdit = () => {
          if (isGenerating) {
            showToast('Wait for current response to finish');
            return;
          }
          const updated = textarea.value.trim();
          if (!updated) return;
          delete msg.editing;
          const marker = '\n\n--- Attached Context:';
          const attIdx = typeof msg.content === 'string' ? msg.content.indexOf(marker) : -1;
          const attachedSuffix = attIdx !== -1 ? msg.content.slice(attIdx) : '';
          thread.messages = thread.messages.slice(0, idx);
          if (idx === 0) {
            thread.title = updated.slice(0, 52);
          }
          sendMessage(updated, attachedSuffix);
        };
        saveBtn.addEventListener('click', submitEdit);

        textarea.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submitEdit();
          } else if (e.key === 'Escape') {
            delete msg.editing;
            renderMessages(thread);
          }
        });

        controls.appendChild(cancelBtn);
        controls.appendChild(saveBtn);
        editBox.appendChild(textarea);
        editBox.appendChild(controls);
        row.appendChild(editBox);
        setTimeout(() => {
          textarea.focus();
          textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        }, 0);
      } else {
        const bubble = document.createElement('div');
        bubble.className = 'msg-bubble-user';
        bubble.textContent = userText;
        row.appendChild(bubble);

        const userActions = document.createElement('div');
        userActions.className = 'user-msg-actions';

        const copyUserBtn = document.createElement('button');
        copyUserBtn.type = 'button';
        copyUserBtn.className = 'micro-action-btn micro-icon-btn';
        copyUserBtn.setAttribute('aria-label', 'Copy question');
        copyUserBtn.title = 'Copy';
        copyUserBtn.innerHTML = COPY_ICON_SVG;
        copyUserBtn.addEventListener('click', () => {
          copyTextWithFeedback(userText, copyUserBtn, 'Copied question');
        });
        userActions.appendChild(copyUserBtn);

        const editUserBtn = document.createElement('button');
        editUserBtn.type = 'button';
        editUserBtn.className = 'micro-action-btn micro-icon-btn';
        editUserBtn.setAttribute('aria-label', 'Edit question');
        editUserBtn.title = 'Edit';
        editUserBtn.innerHTML = EDIT_ICON_SVG;
        editUserBtn.addEventListener('click', () => {
          if (isGenerating) {
            showToast('Wait for current response to finish');
            return;
          }
          thread.messages.forEach((m) => { delete m.editing; });
          msg.editing = true;
          renderMessages(thread);
        });
        userActions.appendChild(editUserBtn);

        row.appendChild(userActions);
      }
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'msg-assistant';

      const avatar = document.createElement('div');
      avatar.className = msg.streaming ? 'assistant-avatar is-thinking' : 'assistant-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.innerHTML = `
        <svg viewBox="0 0 24 28" width="15" height="17" fill="none" aria-hidden="true">
          <path d="M12 7.2C11.3 3.9 8.6 1.8 5.5 2.3C6.2 5.4 8.8 7.4 12 7.2Z" fill="currentColor"/>
          <path d="M12 7.2C12.7 3.9 15.4 1.8 18.5 2.3C17.8 5.4 15.2 7.4 12 7.2Z" fill="currentColor"/>
          <path d="M7.2 12.2A7.8 7.8 0 0 1 18.6 14.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          <path d="M19.5 18.2A7.8 7.8 0 0 1 11.4 26.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          <path d="M8.5 25.3A7.8 7.8 0 0 1 5.1 15.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          <path d="M9.1 15.1A4.7 4.7 0 0 1 16.4 17.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M16.1 20.6A4.7 4.7 0 0 1 8.4 20.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="12" cy="18.6" r="1.9" stroke="currentColor" stroke-width="1.6"/>
        </svg>`;

      const body = document.createElement('div');
      body.className = 'assistant-body';

      if (msg.streaming && !msg.content) {
        const statusText = msg.statusText ? escapeHtml(msg.statusText) : 'INERA thinking';
        body.innerHTML = `
          <div class="inera-thinking" aria-label="INERA is thinking">
            <span class="inera-thinking-label">${statusText}</span>
            <span class="typing-dots"><span></span><span></span><span></span></span>
          </div>`;
      } else {
        const parsed = parseAssistantOutput(msg.content);
        const parts = parsed.text.split(/\[\[COWORK_DOC_(\d+)\]\]/g);

        for (let i = 0; i < parts.length; i++) {
          if (i % 2 === 0) {
            if (parts[i].trim()) {
              const mdDiv = document.createElement('div');
              mdDiv.className = 'markdown-body';
              mdDiv.innerHTML = renderSafeMarkdown(parts[i]);
              body.appendChild(mdDiv);
            }
          } else {
            const docIdx = Number(parts[i]);
            const doc = parsed.docs[docIdx];
            if (doc) {
              body.appendChild(buildCoworkDocCard(doc));
            }
          }
        }

        if (!msg.streaming) {
          const actions = document.createElement('div');
          actions.className = 'msg-meta-actions';

          const timeLabel = document.createElement('span');
          timeLabel.className = 'msg-timestamp';
          timeLabel.textContent = formatRelativeTime(msg.createdAt || thread.updatedAt);
          actions.appendChild(timeLabel);

          const copyBtn = document.createElement('button');
          copyBtn.type = 'button';
          copyBtn.className = 'micro-action-btn micro-icon-btn';
          copyBtn.setAttribute('aria-label', 'Copy response');
          copyBtn.title = 'Copy';
          copyBtn.innerHTML = COPY_ICON_SVG;
          copyBtn.addEventListener('click', () => {
            copyTextWithFeedback(parsed.text || msg.content, copyBtn, 'Copied response');
          });
          actions.appendChild(copyBtn);

          const replyBtn = document.createElement('button');
          replyBtn.type = 'button';
          replyBtn.className = 'micro-action-btn micro-icon-btn';
          replyBtn.setAttribute('aria-label', 'Follow up on this response');
          replyBtn.title = 'Reply / Follow up';
          replyBtn.innerHTML = REPLY_ICON_SVG;
          replyBtn.addEventListener('click', () => {
            const firstLine = (parsed.text || msg.content || '')
              .split('\n')
              .map((line) => line.trim())
              .find(Boolean) || '';
            const snippet = firstLine.replace(/^#+\s*/, '').slice(0, 60);
            if (!promptInput.value.trim() && snippet) {
              promptInput.value = `Regarding "${snippet}${firstLine.length > 60 ? '...' : ''}": `;
            }
            promptInput.focus();
            syncComposerButtons();
          });
          actions.appendChild(replyBtn);

          const toCanvasBtn = document.createElement('button');
          toCanvasBtn.type = 'button';
          toCanvasBtn.className = 'micro-action-btn';
          toCanvasBtn.textContent = 'Open in Cowork Canvas';
          toCanvasBtn.addEventListener('click', () => {
            const doc = parsed.docs[0] || {
              title: thread.title,
              kind: 'document',
              content: parsed.text || msg.content,
            };
            openCoworkCanvas(doc);
          });
          actions.appendChild(toCanvasBtn);
          body.appendChild(actions);

          const feedbackRow = document.createElement('div');
          feedbackRow.className = 'answer-feedback-row';
          feedbackRow.setAttribute('aria-label', 'Answer feedback and time saved');

          const submitFeedback = async (payload) => {
            if (payload.rating) msg.rating = payload.rating;
            if (payload.timeSavedMin) msg.timeSavedMin = payload.timeSavedMin;
            saveState();
            renderMessages(thread);
            if (hasBackend) {
              try {
                await fetch(apiUrl('/api/feedback'), {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ logId: msg.logId || null, ...payload }),
                });
              } catch {
                // Keep local feedback state even if offline
              }
            }
            showToast(payload.timeSavedMin ? `Logged ${payload.savedLabel || payload.timeSavedMin + ' min'} saved` : 'Feedback recorded');
          };

          const upBtn = document.createElement('button');
          upBtn.type = 'button';
          upBtn.className = `fb-btn${msg.rating === 'up' ? ' is-selected' : ''}`;
          upBtn.setAttribute('aria-label', 'Thumbs up');
          upBtn.textContent = '👍';
          upBtn.addEventListener('click', () => submitFeedback({ rating: 'up' }));

          const downBtn = document.createElement('button');
          downBtn.type = 'button';
          downBtn.className = `fb-btn${msg.rating === 'down' ? ' is-selected' : ''}`;
          downBtn.setAttribute('aria-label', 'Thumbs down');
          downBtn.textContent = '👎';
          downBtn.addEventListener('click', () => submitFeedback({ rating: 'down' }));

          const labelEl = document.createElement('span');
          labelEl.className = 'time-saved-label';
          labelEl.textContent = 'Time saved:';

          feedbackRow.append(upBtn, downBtn, labelEl);

          for (const [chipLabel, mins] of [
            ['5 min', 5],
            ['15 min', 15],
            ['30 min', 30],
            ['1 hr+', 60],
          ]) {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = `time-chip${msg.timeSavedMin === mins ? ' is-selected' : ''}`;
            chip.textContent = chipLabel;
            chip.addEventListener('click', () => submitFeedback({ timeSavedMin: mins, savedLabel: chipLabel }));
            feedbackRow.appendChild(chip);
          }

          body.appendChild(feedbackRow);

          if (idx === thread.messages.length - 1 && parsed.suggestions.length > 0) {
            const sugWrap = document.createElement('div');
            sugWrap.className = 'inline-suggestions';
            for (const suggestion of parsed.suggestions) {
              const chip = document.createElement('button');
              chip.type = 'button';
              chip.className = 'suggest-chip';
              chip.textContent = suggestion;
              chip.addEventListener('click', () => {
                promptInput.value = suggestion;
                syncComposerButtons();
                sendMessage();
              });
              sugWrap.appendChild(chip);
            }
            body.appendChild(sugWrap);
          }
        }
      }

      wrap.appendChild(avatar);
      wrap.appendChild(body);
      row.appendChild(wrap);
    }

    messagesList.appendChild(row);
  });

  chatScroll.scrollTop = chatScroll.scrollHeight;
}

function buildCoworkDocCard(doc) {
  const card = document.createElement('div');
  card.className = 'cowork-doc-card';

  const left = document.createElement('div');
  left.className = 'cowork-doc-card-left';
  left.innerHTML = `
    <div class="cowork-doc-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="16" y1="13" x2="8" y2="13"/>
        <line x1="16" y1="17" x2="8" y2="17"/>
      </svg>
    </div>
    <div class="cowork-doc-meta">
      <div class="cowork-doc-title">${escapeHtml(doc.title)}</div>
      <div class="cowork-doc-sub">Office Cowork · ${escapeHtml(doc.kind)}${doc.streaming ? ' (drafting...)' : ''}</div>
    </div>`;

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'cowork-open-btn';
  openBtn.textContent = 'Open Canvas';
  openBtn.addEventListener('click', () => openCoworkCanvas(doc));

  card.appendChild(left);
  card.appendChild(openBtn);
  return card;
}

/* Sub-views */
function renderSubView() {
  panelView.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'panel-header';

  const title = document.createElement('h1');
  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'btn-secondary';
  backBtn.textContent = 'Back to Workspace';
  backBtn.addEventListener('click', () => {
    activeSubView = null;
    updateNavActiveState();
    renderStage();
  });

  if (activeSubView === 'office') {
    title.textContent = 'Office Cowork & Workflows';
    header.append(title, backBtn);
    panelView.appendChild(header);

    const wfHeading = document.createElement('h2');
    wfHeading.className = 'panel-section-heading';
    wfHeading.textContent = 'Reusable Department Workflows';
    panelView.appendChild(wfHeading);

    const wfGrid = document.createElement('div');
    wfGrid.className = 'panel-grid';
    panelView.appendChild(wfGrid);

    const renderWorkflowCards = (workflows) => {
      wfGrid.innerHTML = '';
      for (const wf of workflows) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'panel-card';
        const approvalTag = wf.requiresManagerApproval ? ' · Approval required' : '';
        card.innerHTML = `
          <span class="panel-card-tag">${escapeHtml(wf.department)} · ${escapeHtml(wf.integration)}${escapeHtml(approvalTag)}</span>
          <span class="panel-card-title">${escapeHtml(wf.title)}</span>
          <span class="panel-card-desc">${escapeHtml(wf.description)}</span>`;
        card.addEventListener('click', async () => {
          const session = getAuthSessionInfo();
          if (hasBackend && wf.id) {
            try {
              const res = await fetch(apiUrl(`/api/workflows/${encodeURIComponent(wf.id)}/run`), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ requestedBy: state.settings.userName || session.name || 'Workspace User' }),
              });
              const data = await res.json();
              if (res.ok && data.status === 'pending_approval') {
                showToast('Submitted to Admin Manager Approval queue');
                renderDailyReminders();
                return;
              }
            } catch {
              // Fall back to direct execution
            }
          }
          if (wf.requiresManagerApproval && !hasBackend) {
            showToast('Approval required in Admin before batch dispatch');
          }
          activeSubView = null;
          activeThreadId = null;
          state.mode = 'merged';
          updateNavActiveState();
          renderStage();
          promptInput.value = wf.promptTemplate;
          syncComposerButtons();
          sendMessage();
        });
        wfGrid.appendChild(card);
      }
    };

    const fallbackWorkflows = [
      {
        title: 'SAP Overdue Balance & Aging Check',
        department: 'Accounts',
        integration: 'SAP + Excel',
        description: 'Pulls open & overdue customer balances from SAP exports and builds an aging table.',
        promptTemplate: 'Show outstanding balance across all customers and highlight overdue accounts',
        requiresManagerApproval: false,
      },
      {
        title: 'Customer-Wise Sales & GST Report',
        department: 'Sales',
        integration: 'SAP + Excel',
        description: 'Aggregates invoiced taxable value, GST, collections, and outstanding % per customer.',
        promptTemplate: 'Generate customer-wise sales report with collection percentage',
        requiresManagerApproval: false,
      },
      {
        title: 'Batch Distributor Payment Reminder Emails',
        department: 'Sales',
        integration: 'SAP + Email',
        description: 'Prepares tailored payment reminders for overdue accounts (requires manager approval).',
        promptTemplate: 'Draft payment reminder emails for overdue SAP invoices',
        requiresManagerApproval: true,
      },
    ];
    renderWorkflowCards(fallbackWorkflows);
    if (hasBackend) {
      fetch(apiUrl('/api/workflows'))
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && Array.isArray(d.workflows) && d.workflows.length > 0) {
            renderWorkflowCards(d.workflows);
          }
        })
        .catch(() => {});
    }

    const tplHeading = document.createElement('h2');
    tplHeading.className = 'panel-section-heading';
    tplHeading.textContent = 'Office Cowork Templates';
    panelView.appendChild(tplHeading);

    const grid = document.createElement('div');
    grid.className = 'panel-grid';
    for (const tpl of OFFICE_TEMPLATES) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'panel-card';
      card.innerHTML = `
        <span class="panel-card-tag">${escapeHtml(tpl.tag)}</span>
        <span class="panel-card-title">${escapeHtml(tpl.title)}</span>
        <span class="panel-card-desc">${escapeHtml(tpl.desc)}</span>`;
      card.addEventListener('click', () => {
        activeSubView = null;
        activeThreadId = null;
        state.mode = tpl.mode;
        saveState();
        updateNavActiveState();
        renderStage();
        promptInput.value = tpl.prompt;
        syncComposerButtons();
        promptInput.focus();
      });
      grid.appendChild(card);
    }
    panelView.appendChild(grid);
  } else if (activeSubView === 'library') {
    title.textContent = 'Saved Cowork Library';
    header.append(title, backBtn);
    panelView.appendChild(header);

    if (state.library.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'field-hint';
      empty.textContent = 'Deliverables you save from the Cowork Canvas will appear here for quick reuse and export.';
      panelView.appendChild(empty);
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'panel-grid';
    for (const item of state.library) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'panel-card';
      card.innerHTML = `
        <span class="panel-card-tag">${escapeHtml(item.kind || 'document')}</span>
        <span class="panel-card-title">${escapeHtml(item.title)}</span>
        <span class="panel-card-desc">${escapeHtml(item.content.slice(0, 120))}...</span>`;
      card.addEventListener('click', () => {
        activeSubView = null;
        updateNavActiveState();
        renderStage();
        openCoworkCanvas(item);
      });
      grid.appendChild(card);
    }
    panelView.appendChild(grid);
  } else if (activeSubView === 'suggestions') {
    title.textContent = 'Smart Office Suggestions';
    header.append(title, backBtn);
    panelView.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'panel-grid';
    for (const text of heroSuggestions) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'panel-card';
      card.innerHTML = `
        <span class="panel-card-tag">Suggested Workflow</span>
        <span class="panel-card-title">${escapeHtml(text)}</span>
        <span class="panel-card-desc">Click to launch directly with INERA.</span>`;
      card.addEventListener('click', () => {
        activeSubView = null;
        activeThreadId = null;
        state.mode = 'merged';
        updateNavActiveState();
        renderStage();
        promptInput.value = text;
        syncComposerButtons();
        sendMessage();
      });
      grid.appendChild(card);
    }
    panelView.appendChild(grid);
  }
}

function updateNavActiveState() {
  for (const btn of document.querySelectorAll('.nav-item[data-view]')) {
    btn.classList.toggle('is-active', btn.dataset.view === activeSubView);
  }
  newChatBtn.classList.toggle('is-active', !activeSubView && !activeThreadId);
}

/* Cowork Canvas & Daily Check-In Canvas */
function syncCanvasControls() {
  if (canvasCsvBtn) {
    canvasCsvBtn.hidden = !markdownTableToCsv(activeCanvasDoc.content);
  }
}

function renderCanvasPreview() {
  canvasPreview.innerHTML = renderSafeMarkdown(
    activeCanvasDoc.content || '_Start typing or ask Inera in Office Cowork mode to draft here._',
    { interactiveCheckboxes: true }
  );
  syncCanvasControls();
}

function openCoworkCanvas(doc) {
  closeDailyCanvas();
  activeCanvasDoc = {
    title: doc.title || 'Office Deliverable',
    kind: doc.kind || 'document',
    content: doc.content || '',
  };
  canvasTitleInput.value = activeCanvasDoc.title;
  canvasKindBadge.textContent = activeCanvasDoc.kind;
  canvasEditor.value = activeCanvasDoc.content;
  renderCanvasPreview();
  coworkCanvas.hidden = false;
  toggleCanvasBtn.setAttribute('aria-expanded', 'true');
}

function closeCoworkCanvas() {
  coworkCanvas.hidden = true;
  toggleCanvasBtn.setAttribute('aria-expanded', 'false');
}

function formatShortDate(date = new Date()) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function renderTaskTypeGraph() {
  if (!taskGraphStacked || !taskGraphRows) return;

  const counts = Object.fromEntries(TASK_TYPE_DEFINITIONS.map((d) => [d.key, 0]));
  const items = [
    ...state.dailyTasks.map((t) => `${t.title} ${t.dataUsed} ${t.doc?.kind || ''}`),
    ...state.threads.map((t) => `${t.title} ${t.mode || ''}`),
  ];

  for (const text of items) {
    const matched = TASK_TYPE_DEFINITIONS.find((d) => d.match(text)) || TASK_TYPE_DEFINITIONS[3];
    counts[matched.key] += 1;
  }

  const total = Object.values(counts).reduce((sum, n) => sum + n, 0) || 1;
  const maxCount = Math.max(...Object.values(counts), 1);

  taskGraphStacked.innerHTML = '';
  taskGraphRows.innerHTML = '';

  for (const def of TASK_TYPE_DEFINITIONS) {
    const count = counts[def.key];
    const segPct = Math.max(8, Math.round((count / total) * 100));
    const seg = document.createElement('span');
    seg.className = 'task-graph-seg';
    seg.style.width = `${segPct}%`;
    seg.style.background = def.color;
    taskGraphStacked.appendChild(seg);

    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'task-graph-row';
    const barPct = count === 0 ? 12 : Math.max(18, Math.round((count / maxCount) * 100));
    row.innerHTML = `
      <span class="task-graph-icon-badge" aria-hidden="true">
        <img src="${def.icon}?v=20261217h" alt="" loading="lazy" />
      </span>
      <span class="task-graph-label">${escapeHtml(def.label)}</span>
      <span class="task-graph-bar-track" aria-hidden="true">
        <span class="task-graph-bar-fill" style="width:${barPct}%;background:${def.color}"></span>
      </span>
      <span class="task-graph-count">${count}</span>
    `;
    row.addEventListener('click', () => {
      activeSubView = null;
      activeThreadId = null;
      updateNavActiveState();
      renderStage();
      promptInput.value = def.prompt;
      syncComposerButtons();
      promptInput.focus();
      promptInput.setSelectionRange(promptInput.value.length, promptInput.value.length);
      if (window.innerWidth <= 960) {
        closeDailyCanvas();
      }
      showToast(`Ready for ${def.label}`);
    });
    taskGraphRows.appendChild(row);
  }
}

function drawReminderRows(reminders) {
  if (!dailyRemindersList) return;
  dailyRemindersList.innerHTML = '';
  for (const rem of reminders.slice(0, 4)) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'daily-reminder-row';
    row.innerHTML = `
      <span class="daily-reminder-tag">${escapeHtml(rem.kind)}</span>
      <span class="daily-reminder-title">${escapeHtml(rem.title)}</span>
      <span class="daily-reminder-detail">${escapeHtml(rem.detail)}</span>
    `;
    row.addEventListener('click', () => {
      if (rem.href) {
        window.location.href = rem.href;
        return;
      }
      if (rem.prompt) {
        activeSubView = null;
        activeThreadId = null;
        updateNavActiveState();
        renderStage();
        promptInput.value = rem.prompt;
        syncComposerButtons();
        sendMessage();
      }
    });
    dailyRemindersList.appendChild(row);
  }
}

async function renderDailyReminders() {
  if (!dailyRemindersList) return;
  const fallbackReminders = [
    {
      kind: 'SAP Overdue',
      title: 'Follow up with GreenField Agri Inputs',
      detail: '₹2,75,400 overdue (INV-2026-0109)',
      prompt: 'Draft a polite payment reminder email for GreenField Agri Inputs regarding INV-2026-0109',
    },
    {
      kind: 'Manager Approval',
      title: 'Review pending automation approvals',
      detail: 'Open Admin to approve or reject workflow actions',
      href: './admin.html',
    },
  ];
  drawReminderRows(fallbackReminders);

  if (hasBackend) {
    try {
      const res = await fetch(apiUrl('/api/reminders'));
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.reminders) && data.reminders.length > 0) {
          drawReminderRows(data.reminders);
        }
      }
    } catch {
      // Keep fallback reminders
    }
  }
}

function renderDailyCanvas() {
  const count = state.dailyTasks.length;
  const todayLabel = formatShortDate(new Date()).toUpperCase();
  dailyDateLabel.textContent = `${todayLabel} · DAILY CHECK-IN`;
  dailyPendingNum.textContent = String(count);
  dailyPendingSub.textContent = count === 0 ? 'Clear' : 'Pending';

  const circumference = 2 * Math.PI * 26;
  const ratio = count === 0 ? 1 : Math.max(0.18, 1 - count / Math.max(count + 2, 4));
  dailyRingFill.setAttribute('stroke-dasharray', circumference.toFixed(2));
  dailyRingFill.setAttribute('stroke-dashoffset', (circumference * (1 - ratio)).toFixed(2));

  dailyCountBadge.textContent = String(count);
  dailyCountBadge.hidden = count === 0;
  dailyPillDot.classList.toggle('is-clear', count === 0);
  dailyPillLabel.textContent = count > 0 ? `Daily (${count})` : 'Daily';

  renderTaskTypeGraph();
  renderDailyReminders();

  dailyTaskList.innerHTML = '';
  dailyEmptyState.hidden = count > 0;

  for (const task of state.dailyTasks) {
    const card = document.createElement('div');
    card.className = 'daily-task-card';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'daily-check-input';
    checkbox.setAttribute('aria-label', `Mark ${task.title} as completed`);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        completeDailyTask(task.id, card);
      }
    });

    const info = document.createElement('div');
    info.className = 'daily-task-info';
    info.innerHTML = `
      <div class="daily-task-title">${escapeHtml(task.title)}</div>
      <div class="daily-task-question">Is this task completed?</div>
      <div class="daily-task-data">You used this task on ${escapeHtml(task.dataUsed)} (${escapeHtml(task.usedDate)})</div>
    `;

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'daily-open-btn';
    openBtn.textContent = 'Open Canvas';
    openBtn.addEventListener('click', () => {
      if (task.doc) {
        openCoworkCanvas(task.doc);
      } else if (task.threadId) {
        openThread(task.threadId);
      } else {
        openCoworkCanvas({ title: task.title, kind: 'document', content: `# ${task.title}\n\nData: ${task.dataUsed}` });
      }
    });

    card.appendChild(checkbox);
    card.appendChild(info);
    card.appendChild(openBtn);
    dailyTaskList.appendChild(card);
  }
}

function completeDailyTask(taskId, cardEl) {
  const index = state.dailyTasks.findIndex((t) => t.id === taskId);
  if (index === -1) return;
  const [removed] = state.dailyTasks.splice(index, 1);
  cardEl.classList.add('is-completing');

  setTimeout(() => {
    saveState();
    renderDailyCanvas();
    showToast(`Completed "${removed.title}"`, () => {
      state.dailyTasks.splice(Math.min(index, state.dailyTasks.length), 0, removed);
      saveState();
      renderDailyCanvas();
    });
  }, 210);
}

function recordDailyTask({ title, dataUsed, doc, threadId }) {
  const cleanTitle = (title || 'Office Task').slice(0, 56);
  const existing = state.dailyTasks.find((t) => t.title.toLowerCase() === cleanTitle.toLowerCase());
  const entry = {
    id: existing?.id || `daily-${Date.now()}`,
    title: cleanTitle,
    dataUsed: dataUsed || 'Workspace Notes',
    usedDate: formatShortDate(new Date()),
    threadId: threadId || existing?.threadId || null,
    doc: doc || existing?.doc || null,
  };
  if (existing) {
    Object.assign(existing, entry);
  } else {
    state.dailyTasks.unshift(entry);
  }
  saveState();
  renderDailyCanvas();
}

function openDailyCanvas() {
  closeCoworkCanvas();
  renderDailyCanvas();
  dailyCanvas.hidden = false;
  navDailyBtn.classList.add('is-active');
  navDailyBtn.setAttribute('aria-expanded', 'true');
  toggleDailyPill.setAttribute('aria-expanded', 'true');
}

function closeDailyCanvas() {
  dailyCanvas.hidden = true;
  navDailyBtn.classList.remove('is-active');
  navDailyBtn.setAttribute('aria-expanded', 'false');
  toggleDailyPill.setAttribute('aria-expanded', 'false');
}

function setCanvasMode(editMode) {
  canvasEditMode = editMode;
  canvasPreviewTab.classList.toggle('is-active', !editMode);
  canvasPreviewTab.setAttribute('aria-pressed', String(!editMode));
  canvasEditTab.classList.toggle('is-active', editMode);
  canvasEditTab.setAttribute('aria-pressed', String(editMode));
  canvasPreview.hidden = editMode;
  canvasEditor.hidden = !editMode;
  if (!editMode) {
    activeCanvasDoc.content = canvasEditor.value;
    renderCanvasPreview();
  }
}

canvasPreview.addEventListener('change', (e) => {
  const cb = e.target.closest('input.canvas-task-check');
  if (!cb) return;
  const targetIdx = Number(cb.dataset.taskIdx);
  let seen = 0;
  const updated = activeCanvasDoc.content
    .split('\n')
    .map((line) => {
      if (/^\s*[-*]\s+\[( |x|X)\]\s+/.test(line)) {
        const current = seen++;
        if (current === targetIdx) {
          return line.replace(/\[(?: |x|X)\]/, cb.checked ? '[x]' : '[ ]');
        }
      }
      return line;
    })
    .join('\n');

  activeCanvasDoc.content = updated;
  canvasEditor.value = updated;
  renderCanvasPreview();
});

/* Attachments */
function renderAttachments() {
  attachmentStrip.innerHTML = '';
  if (pendingAttachments.length === 0) {
    attachmentStrip.hidden = true;
    return;
  }
  attachmentStrip.hidden = false;
  pendingAttachments.forEach((att, idx) => {
    const chip = document.createElement('span');
    chip.className = 'attachment-chip';
    let label = att.name;
    if (att.meta?.row_count != null && att.meta?.col_count != null) {
      label = `${att.name} · ${att.meta.row_count} rows × ${att.meta.col_count} cols`;
    } else if (/\.csv$/i.test(att.name)) {
      const parsed = parseCsv(att.content);
      if (parsed.length > 1) {
        label = `${att.name} · ${parsed.length - 1} rows × ${parsed[0].length} cols`;
      }
    }
    chip.innerHTML = `<span>${escapeHtml(label)}</span>`;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'context-clear-btn';
    rm.setAttribute('aria-label', `Remove ${att.name}`);
    rm.textContent = '×';
    rm.addEventListener('click', () => {
      pendingAttachments.splice(idx, 1);
      renderAttachments();
    });
    chip.appendChild(rm);
    attachmentStrip.appendChild(chip);
  });
}

/* Chat & Streaming Claude API Brain */
function openThread(id) {
  activeThreadId = id;
  activeSubView = null;
  const thread = getActiveThread();
  if (thread) {
    thread.unread = false;
    state.mode = thread.mode || state.mode;
    saveState();
    // If thread already has a cowork doc, load it silently into canvas state
    for (let i = thread.messages.length - 1; i >= 0; i--) {
      if (thread.messages[i].role === 'assistant') {
        const parsed = parseAssistantOutput(thread.messages[i].content);
        if (parsed.docs[0]) {
          activeCanvasDoc = parsed.docs[0];
          break;
        }
      }
    }
  }
  updateNavActiveState();
  renderHistory();
  renderStage();
  closeMobileDrawer();
}

function startNewChat() {
  activeThreadId = null;
  activeSubView = null;
  pickMotivationalLine();
  updateNavActiveState();
  renderHistory();
  renderStage();
  promptInput.focus();
  closeMobileDrawer();
}

function autoResizeTextarea() {
  promptInput.style.height = 'auto';
  promptInput.style.height = `${Math.min(promptInput.scrollHeight, 160)}px`;
}

function syncComposerButtons() {
  const hasText = promptInput.value.trim().length > 0 || pendingAttachments.length > 0;
  sendBtn.hidden = isGenerating || !hasText;
  voiceBtn.hidden = isGenerating || hasText;
  stopBtn.hidden = !isGenerating;
  autoResizeTextarea();
}

function buildCsvAnalysisDoc(att) {
  const rows = parseCsv(att.content);
  if (rows.length === 0) return null;
  const headers = rows[0];
  const dataRows = rows.slice(1, 26);
  const escapePipe = (val) => String(val || '').replaceAll('|', '\\|');
  const mdHeader = `| ${headers.map(escapePipe).join(' | ')} |`;
  const mdSep = `| ${headers.map(() => '---').join(' | ')} |`;
  const mdBody = dataRows
    .map((r) => `| ${headers.map((_h, idx) => escapePipe(r[idx] ?? '')).join(' | ')} |`)
    .join('\n');

  const totals = [];
  for (let c = 0; c < headers.length; c++) {
    const nums = rows
      .slice(1)
      .map((r) => Number(String(r[c] || '').replace(/[$,%\s]/g, '')))
      .filter((n) => Number.isFinite(n) && String(rows[1]?.[c] || '').trim() !== '');
    if (nums.length > 0 && nums.length >= Math.ceil((rows.length - 1) / 2)) {
      const sum = nums.reduce((a, b) => a + b, 0);
      totals.push(`- **${headers[c]} total:** ${sum.toLocaleString('en-US', { maximumFractionDigits: 2 })}`);
    }
  }

  const cleanName = att.name.replace(/^Drive:\s*/i, '');
  const summarySection = totals.length > 0 ? `\n## Key Totals\n${totals.join('\n')}\n` : '';
  return {
    title: cleanName,
    kind: 'table',
    content:
      `# ${cleanName}\n\n` +
      `Parsed **${Math.max(0, rows.length - 1)} data rows** across **${headers.length} columns**.\n` +
      summarySection +
      `\n## Spreadsheet Table\n${mdHeader}\n${mdSep}\n${mdBody}\n\n` +
      `## Next Steps\n` +
      `- [ ] Review numeric totals and outliers\n` +
      `- [ ] Export cleaned data via **CSV** in the header\n`,
  };
}

function buildLocalPreviewReply(rawText = '', mode = 'merged', attachments = []) {
  const csvAttachment = attachments.find((a) => /\.csv$/i.test(a.name));
  if (csvAttachment) {
    const csvDoc = buildCsvAnalysisDoc(csvAttachment);
    if (csvDoc) {
      return (
        `I’ve parsed **${csvDoc.title}** into an interactive table and summary in the **Cowork Canvas**. You can also download it directly as **.csv**.\n\n` +
        `<cowork-doc title="${csvDoc.title.replaceAll('"', '')}" kind="table">\n` +
        `${csvDoc.content}` +
        `</cowork-doc>\n\n` +
        `<cowork-suggest>["Summarize top rows in an email", "Add a risk & owner column", "Highlight key takeaways"]</cowork-suggest>`
      );
    }
  }

  const topic = rawText.trim().slice(0, 80) || 'your office workflow';
  const lower = rawText.toLowerCase();
  const isOfficeDeliverable =
    mode === 'cowork' ||
    /\b(email|memo|brief|table|matrix|plan|checklist|sop|report|proposal|summary|summarize|draft|notes|schedule|tracker|scorecard|agenda)\b/.test(
      lower
    );

  if (!isOfficeDeliverable) {
    return (
      `Here is a clear breakdown for **${topic}**.\n\n` +
      `### Key Points\n` +
      `- **Direct answer:** Start with the core goal and clarify any constraints before acting.\n` +
      `- **Next step:** If you’d like this turned into a polished document, email, or action table, just ask or pick a suggestion below.\n\n` +
      `<cowork-suggest>["Turn this into an executive memo", "Build a quick action plan table", "Draft a team update email"]</cowork-suggest>`
    );
  }

  if (lower.includes('email')) {
    return (
      `I’ve drafted a send-ready email for **${topic}** in the **Cowork Canvas**.\n\n` +
      `<cowork-doc title="Stakeholder Update Email" kind="email">\n` +
      `# Subject: Weekly Progress & Next Steps — ${topic}\n\n` +
      `Hi Team,\n\n` +
      `Here is a quick snapshot of where we stand this week:\n\n` +
      `- **Completed:** Core scope aligned and initial deliverables drafted.\n` +
      `- **In Progress:** Finalizing timelines, owners, and stakeholder review.\n` +
      `- **Decision Needed:** Please confirm sign-off by Thursday at 3:00 PM.\n\n` +
      `Best regards,\n` +
      `${state.settings.userName || 'Team Lead'}\n` +
      `</cowork-doc>\n\n` +
      `<cowork-suggest>["Make the tone warmer", "Shorten to 4 bullet points", "Turn action items into a table"]</cowork-suggest>`
    );
  }

  return (
    `I’ve drafted a structured deliverable for **${topic}** and opened it in the **Cowork Canvas** on the right so you can edit or export it directly.\n\n` +
    `<cowork-doc title="Office Cowork Brief" kind="plan">\n` +
    `# Office Cowork Brief: ${topic}\n\n` +
    `## 1. Objective\n` +
    `Align team deliverables, priorities, and next actions using a single merged Chat + Office Cowork flow.\n\n` +
    `## 2. Action Plan\n` +
    `| Workstream | Owner | Deliverable | Target |\n` +
    `| --- | --- | --- | --- |\n` +
    `| Discovery & Scope | Product Lead | Requirements summary & constraints | Day 1 |\n` +
    `| Draft Execution | Operations | Structured memo & stakeholder table | Day 2 |\n` +
    `| Review & Sign-off | Team Lead | Final edits, approval & send-out | Day 3 |\n\n` +
    `## 3. Immediate Checklist\n` +
    `- [ ] Confirm stakeholders and decision deadline\n` +
    `- [ ] Attach supporting notes or CSV context via the \`+\` button\n` +
    `- [ ] Export final brief to Markdown from the Cowork Canvas\n` +
    `</cowork-doc>\n\n` +
    `<cowork-suggest>["Turn this into a formal client email", "Add budget & risk columns to the table", "Summarize into 3 executive bullets"]</cowork-suggest>`
  );
}

async function streamLocalPreviewReply(rawText, mode, thread, assistantMsg, signal, attachments = []) {
  const fullText = buildLocalPreviewReply(rawText, mode, attachments);
  const chunks = fullText.match(/[\s\S]{1,20}/g) || [fullText];
  for (const chunk of chunks) {
    if (signal?.aborted) break;
    assistantMsg.content += chunk;
    renderMessages(thread);
    const parsed = parseAssistantOutput(assistantMsg.content);
    if (parsed.docs[0]) {
      openCoworkCanvas(parsed.docs[0]);
    }
    await new Promise((r) => setTimeout(r, 10));
  }
}

function applyChatEvent(event, thread, assistantMsg) {
  if (!event || typeof event !== 'object') return;
  if (event.type === 'status' && event.text) {
    assistantMsg.statusText = event.text;
    renderMessages(thread);
  } else if (event.type === 'delta' && event.text) {
    assistantMsg.statusText = '';
    assistantMsg.content += event.text;
    renderMessages(thread);
    const parsed = parseAssistantOutput(assistantMsg.content);
    if (parsed.docs[0]) {
      openCoworkCanvas(parsed.docs[0]);
    }
  } else if (event.type === 'done') {
    if (event.logId) assistantMsg.logId = event.logId;
    if (event.user) updateSidebarBudgetMeter(event.user);
  } else if (event.type === 'error') {
    throw new Error(event.message || 'AI request failed.');
  }
}

async function pollTunnelChatReply(requestBody, thread, assistantMsg, signal) {
  const startRes = await fetch(apiUrl('/api/chat/start'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
    signal,
  });
  if (!startRes.ok) {
    let errDetail = `Server returned HTTP ${startRes.status}`;
    try {
      const errJson = await startRes.json();
      errDetail = errJson.message || errJson.detail || errJson.error || errDetail;
    } catch {
      // Ignore parse failure
    }
    throw new Error(errDetail);
  }
  const { jobId } = await startRes.json();
  if (!jobId) throw new Error('Failed to start AI chat job.');

  let offset = 0;
  try {
    while (true) {
      if (signal?.aborted) {
        fetch(apiUrl(`/api/chat/cancel/${encodeURIComponent(jobId)}`), { method: 'POST' }).catch(() => {});
        throw new DOMException('Aborted', 'AbortError');
      }
      const pollRes = await fetch(apiUrl(`/api/chat/poll/${encodeURIComponent(jobId)}?offset=${offset}`), { signal });
      if (!pollRes.ok) {
        throw new Error(`Poll returned HTTP ${pollRes.status}`);
      }
      const pollData = await pollRes.json();
      const events = Array.isArray(pollData.events) ? pollData.events : [];
      for (const evt of events) {
        applyChatEvent(evt, thread, assistantMsg);
      }
      if (typeof pollData.nextOffset === 'number') {
        offset = pollData.nextOffset;
      } else {
        offset += events.length;
      }
      if (pollData.finished) break;
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      fetch(apiUrl(`/api/chat/cancel/${encodeURIComponent(jobId)}`), { method: 'POST' }).catch(() => {});
    }
    throw err;
  }
}

async function streamBackendReply(thread, assistantMsg, signal, attachedSnapshot = []) {
  const session = getAuthSessionInfo();
  const ws = state.workspaces.find((w) => w.id === activeWorkspaceId);
  const payloadMessages = thread.messages
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.streaming && m.content)
    .map((m) => ({ role: m.role, content: m.content }));

  const requestBody = {
    messages: payloadMessages,
    mode: state.mode,
    workspaceContext: ws?.context || '',
    customTone: state.settings.customTone || '',
    userEmail: session.email || '',
    userName: state.settings.userName || session.name || '',
    attachedFiles: attachedSnapshot.filter((a) => a.uploaded).map((a) => a.name),
  };

  // Use short-HTTP chunk polling over HTTPS tunnels to avoid proxy HTTP/2 idle stream resets
  const targetUrl = apiUrl('/api/chat');
  if (targetUrl.startsWith('https://')) {
    try {
      await pollTunnelChatReply(requestBody, thread, assistantMsg, signal);
      return;
    } catch (tunnelErr) {
      if (tunnelErr.name === 'AbortError' || assistantMsg.content) throw tunnelErr;
      const recovered = await detectBackend();
      if (!recovered) throw tunnelErr;
      if (apiUrl('/api/chat').startsWith('https://')) {
        await pollTunnelChatReply(requestBody, thread, assistantMsg, signal);
        return;
      }
    }
  }

  let res;
  try {
    res = await fetch(apiUrl('/api/chat'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
      signal,
    });
  } catch (networkErr) {
    if (networkErr.name === 'AbortError') throw networkErr;
    const recovered = await detectBackend();
    if (!recovered) throw networkErr;
    if (apiUrl('/api/chat').startsWith('https://')) {
      await pollTunnelChatReply(requestBody, thread, assistantMsg, signal);
      return;
    }
    res = await fetch(apiUrl('/api/chat'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
      signal,
    });
  }

  if (res.status === 401) {
    res = await fetch(apiUrl('/api/chat'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...requestBody, demo: true }),
      signal,
    });
  }

  if (!res.ok || !res.body) {
    let errDetail = `Server returned HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      errDetail = errJson.message || errJson.detail || errJson.error || errDetail;
    } catch {
      // Ignore JSON parse failure
    }
    throw new Error(errDetail);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const jsonStr = line.slice(6).trim();
      if (!jsonStr) continue;
      let event;
      try {
        event = JSON.parse(jsonStr);
      } catch {
        continue;
      }
      applyChatEvent(event, thread, assistantMsg);
    }
  }
}

async function sendMessage(overridePrompt = null, extraAttachedSuffix = '') {
  if (isGenerating) return;
  const rawText = (overridePrompt !== null ? overridePrompt : promptInput.value).trim();
  if (!rawText && pendingAttachments.length === 0) return;

  let fullUserContent = rawText + (extraAttachedSuffix || '');
  if (pendingAttachments.length > 0) {
    const attText = pendingAttachments
      .map((a) => {
        if (a.uploaded && a.meta) {
          return `\n\n--- Attached Context: ${a.name} (${a.meta.row_count} rows × ${a.meta.col_count} cols) ---\n${a.content}`;
        }
        return `\n\n--- Attached Context: ${a.name} ---\n${a.content}`;
      })
      .join('');
    fullUserContent = (rawText || 'Please review the attached office context.') + attText;
  }

  let thread = getActiveThread();
  if (!thread) {
    thread = {
      id: `thread-${Date.now()}`,
      title: (rawText || pendingAttachments[0]?.name || 'New Workspace Chat').slice(0, 52),
      mode: state.mode,
      pinned: false,
      unread: false,
      workspaceId: activeWorkspaceId,
      updatedAt: Date.now(),
      messages: [],
    };
    state.threads.unshift(thread);
    activeThreadId = thread.id;
  }

  thread.mode = state.mode;
  thread.updatedAt = Date.now();
  thread.messages.push({
    role: 'user',
    content: fullUserContent,
    displayContent: rawText || `Attached: ${pendingAttachments.map((a) => a.name).join(', ')}`,
    createdAt: Date.now(),
  });

  const assistantMsg = { role: 'assistant', content: '', streaming: true, createdAt: Date.now() };
  thread.messages.push(assistantMsg);

  const attachedSnapshot = [...pendingAttachments];
  const attachedNames = attachedSnapshot.map((a) => a.name).join(', ');

  if (overridePrompt === null) {
    promptInput.value = '';
    pendingAttachments = [];
  }

  isGenerating = true;
  syncComposerButtons();
  updateNavActiveState();
  renderHistory();
  renderStage();

  currentAbortController = new AbortController();

  try {
    if (!hasBackend && backendDetectPromise) {
      await backendDetectPromise;
    }
    if (!hasBackend && getApiBaseUrl()) {
      await detectBackend();
    }
    if (hasBackend || getApiBaseUrl()) {
      hasBackend = true;
      await streamBackendReply(thread, assistantMsg, currentAbortController.signal, attachedSnapshot);
    } else {
      await streamLocalPreviewReply(rawText, state.mode, thread, assistantMsg, currentAbortController.signal, attachedSnapshot);
    }
  } catch (err) {
    if (err.name !== 'AbortError') {
      assistantMsg.statusText = '';
      assistantMsg.content += `\n\n> **Error:** ${err.message}`;
      showToast(err.message || 'Backend request failed');
    }
  } finally {
    assistantMsg.streaming = false;
    assistantMsg.createdAt = Date.now();
    isGenerating = false;
    currentAbortController = null;
    const parsedFinal = parseAssistantOutput(assistantMsg.content);
    if (parsedFinal.docs[0] || attachedNames) {
      recordDailyTask({
        title: parsedFinal.docs[0]?.title || thread.title,
        dataUsed: attachedNames || rawText.slice(0, 36) || 'Workspace Chat',
        doc: parsedFinal.docs[0] || null,
        threadId: thread.id,
      });
    }
    saveState();
    syncComposerButtons();
    renderMessages(thread);
  }
}

/* Sidebar Collapse & Mobile Drawer */
function closeMobileDrawer() {
  appShell.classList.remove('is-mobile-open');
  sidebarScrim.hidden = true;
}

collapseSidebarBtn.addEventListener('click', () => {
  if (window.matchMedia('(max-width: 960px)').matches) {
    closeMobileDrawer();
  } else {
    appShell.classList.add('is-sidebar-collapsed');
    collapseSidebarBtn.setAttribute('aria-expanded', 'false');
    expandSidebarBtn.setAttribute('aria-expanded', 'false');
  }
});

expandSidebarBtn.addEventListener('click', () => {
  if (window.matchMedia('(max-width: 960px)').matches) {
    appShell.classList.add('is-mobile-open');
    sidebarScrim.hidden = false;
  } else {
    appShell.classList.remove('is-sidebar-collapsed');
    collapseSidebarBtn.setAttribute('aria-expanded', 'true');
    expandSidebarBtn.setAttribute('aria-expanded', 'true');
  }
});

sidebarScrim.addEventListener('click', closeMobileDrawer);

/* Navigation & Dialogs */
toggleSearchBtn.addEventListener('click', () => {
  const isHidden = sidebarSearchBox.hidden;
  sidebarSearchBox.hidden = !isHidden;
  toggleSearchBtn.setAttribute('aria-expanded', String(isHidden));
  if (isHidden) {
    sidebarSearchInput.focus();
  } else {
    sidebarSearchInput.value = '';
    searchQuery = '';
    renderHistory();
  }
});

sidebarSearchInput.addEventListener('input', () => {
  searchQuery = sidebarSearchInput.value;
  renderHistory();
});

newChatBtn.addEventListener('click', startNewChat);
brandHomeBtn.addEventListener('click', startNewChat);

navDailyBtn.addEventListener('click', () => {
  if (dailyCanvas.hidden) {
    openDailyCanvas();
  } else {
    closeDailyCanvas();
  }
  closeMobileDrawer();
});

toggleDailyPill.addEventListener('click', () => {
  if (dailyCanvas.hidden) {
    openDailyCanvas();
  } else {
    closeDailyCanvas();
  }
});

dailyCloseBtn.addEventListener('click', closeDailyCanvas);

for (const navBtn of document.querySelectorAll('.nav-item[data-view]')) {
  navBtn.addEventListener('click', () => {
    activeSubView = navBtn.dataset.view;
    updateNavActiveState();
    renderHistory();
    renderStage();
    closeMobileDrawer();
  });
}

clearWorkspaceBtn.addEventListener('click', () => {
  activeWorkspaceId = null;
  renderWorkspaces();
  renderWorkspaceBadge();
});

/* Composer Events */
promptInput.addEventListener('input', syncComposerButtons);
promptInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

composerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  sendMessage();
});

stopBtn.addEventListener('click', () => {
  currentAbortController?.abort();
});

/* Voice Dictation */
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.addEventListener('result', (e) => {
    const transcript = e.results?.[0]?.[0]?.transcript || '';
    if (transcript) {
      promptInput.value = (promptInput.value ? `${promptInput.value} ` : '') + transcript;
      syncComposerButtons();
    }
  });
  recognition.addEventListener('end', () => {
    voiceBtn.classList.remove('is-listening');
  });
}

voiceBtn.addEventListener('click', () => {
  if (!recognition) {
    showToast('Voice dictation is not supported in this browser.');
    return;
  }
  if (voiceBtn.classList.contains('is-listening')) {
    recognition.stop();
  } else {
    voiceBtn.classList.add('is-listening');
    recognition.start();
  }
});

/* Attach & Popovers */
const attachMenuBtn = document.getElementById('attach-menu-btn');
const attachPopover = document.getElementById('attach-popover');
const driveDialog = document.getElementById('drive-dialog');
const driveUrlInput = document.getElementById('drive-url-input');
const driveFileList = document.getElementById('drive-file-list');

const SAMPLE_DRIVE_FILES = [
  { name: 'Q4_Sales_Report.csv', meta: 'Google Sheets · Updated today', content: 'Region,Target,Actual\nNorth,420000,448500\nWest,310000,298200\nSouth,265000,281000' },
  { name: '2026_Budget_Forecast.xlsx', meta: 'Drive Spreadsheet · Finance', content: 'Quarter,Budget,Forecast,Notes\nQ1,120000,118500,On track\nQ2,145000,149000,Expanded team' },
  { name: 'Client_Proposal_Notes.md', meta: 'Google Docs · Shared', content: '# Client Proposal Notes\n- Rollout starts Week 1\n- Onboarding workshop included' },
  { name: 'Grower_Onboarding_SOP.docx', meta: 'Google Docs · Operations', content: 'Standard onboarding checklist for new partner growers and field teams.' },
];

function positionPopoverToTrigger(popoverEl, triggerEl) {
  if (!popoverEl || !triggerEl) return;
  const rect = triggerEl.getBoundingClientRect();
  const menuW = popoverEl.offsetWidth || 236;
  const menuH = popoverEl.offsetHeight || 220;
  const gap = 8;

  let left = rect.left;
  if (left + menuW > window.innerWidth - 12) {
    left = Math.max(12, rect.right - menuW);
  }

  let top;
  if (rect.top >= menuH + gap + 12) {
    top = rect.top - menuH - gap;
  } else {
    top = Math.min(window.innerHeight - menuH - 12, rect.bottom + gap);
  }

  popoverEl.style.left = `${Math.round(left)}px`;
  popoverEl.style.top = `${Math.round(Math.max(12, top))}px`;
}

for (const pop of document.querySelectorAll('.floating-menu[popover]')) {
  const trigger = document.querySelector(`[popovertarget="${pop.id}"]`);
  pop.addEventListener('toggle', (e) => {
    const isOpen = e.newState === 'open';
    if (pop === attachPopover) {
      attachMenuBtn.classList.toggle('is-open', isOpen);
    }
    if (isOpen && trigger) {
      requestAnimationFrame(() => positionPopoverToTrigger(pop, trigger));
    }
  });
}

document.getElementById('menu-upload-file').addEventListener('click', () => {
  attachPopover.hidePopover?.();
  hiddenFileInput.click();
});

hiddenFileInput.addEventListener('change', async () => {
  const files = [...(hiddenFileInput.files || [])];
  if (files.length === 0) return;
  for (const file of files) {
    const isSpreadsheet = /\.(xlsx|xlsm|xls|csv)$/i.test(file.name);
    const isDocument = /\.(pdf|docx|txt|md|json|log)$/i.test(file.name);
    if (hasBackend && (isSpreadsheet || isDocument)) {
      try {
        showToast(`Parsing ${file.name}...`);
        const formData = new FormData();
        formData.append('files', file);
        const res = await fetch(apiUrl('/api/upload'), { method: 'POST', body: formData });
        const data = await res.json();
        if (!res.ok || !data?.ok || !Array.isArray(data.files) || data.files.length === 0) {
          throw new Error(data?.detail || `Failed to parse ${file.name}`);
        }
        const parsed = data.files[0];
        if (parsed.kind === 'document') {
          pendingAttachments.push({
            name: parsed.filename || file.name,
            uploaded: true,
            meta: { kind: 'document', page_count: parsed.page_count, line_count: parsed.line_count },
            content: parsed.text_preview || `[Uploaded document: ${file.name}]`,
          });
          showToast(`Ready: ${file.name} (${parsed.line_count} lines)`);
        } else {
          pendingAttachments.push({
            name: parsed.filename || file.name,
            uploaded: true,
            meta: parsed,
            content: parsed.markdown_preview || `[Uploaded spreadsheet: ${file.name}]`,
          });
          showToast(`Ready: ${file.name} (${parsed.row_count} rows)`);
        }
      } catch (err) {
        showToast(err.message || `Could not upload ${file.name}`);
      }
      continue;
    }

    let content = '';
    if (file.type.startsWith('text/') || /\.(csv|md|txt|json|log)$/i.test(file.name)) {
      content = (await file.text()).slice(0, 24000);
    } else {
      content = `[Attached file: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)]`;
      if (/\.(xlsx|xlsm|xls|pdf|docx)$/i.test(file.name) && !hasBackend) {
        showToast('Connect the backend server to parse .xlsx/.xls/.pdf/.docx files.');
      }
    }
    pendingAttachments.push({ name: file.name, content });
  }
  hiddenFileInput.value = '';
  renderAttachments();
  syncComposerButtons();
  promptInput.focus();
});

document.getElementById('menu-add-drive').addEventListener('click', () => {
  attachPopover.hidePopover?.();
  driveUrlInput.value = '';
  driveFileList.innerHTML = '';
  for (const item of SAMPLE_DRIVE_FILES) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'drive-file-row';
    row.innerHTML = `<span>${escapeHtml(item.name)}</span><span class="drive-file-meta">${escapeHtml(item.meta)}</span>`;
    row.addEventListener('click', () => {
      pendingAttachments.push({ name: `Drive: ${item.name}`, content: item.content });
      renderAttachments();
      syncComposerButtons();
      driveDialog.close();
      promptInput.focus();
      showToast(`Added ${item.name} from Drive`);
    });
    driveFileList.appendChild(row);
  }
  driveDialog.showModal();
});

document.getElementById('menu-paste-notes').addEventListener('click', () => {
  attachPopover.hidePopover?.();
  notesTitleInput.value = '';
  notesContentInput.value = '';
  notesDialog.showModal();
});

document.getElementById('menu-analyze-excel').addEventListener('click', () => {
  attachPopover.hidePopover?.();
  promptInput.value = 'Analyze this Excel / CSV data and summarize key numbers in a clean table: ';
  syncComposerButtons();
  promptInput.focus();
});

document.getElementById('menu-insert-template').addEventListener('click', () => {
  attachPopover.hidePopover?.();
  activeSubView = 'office';
  updateNavActiveState();
  renderStage();
});

document.getElementById('menu-open-daily').addEventListener('click', () => {
  attachPopover.hidePopover?.();
  openDailyCanvas();
});

for (const opt of document.querySelectorAll('.filter-option')) {
  opt.addEventListener('click', () => {
    historyFilter = opt.dataset.filter;
    for (const o of document.querySelectorAll('.filter-option')) {
      o.classList.toggle('is-selected', o === opt);
    }
    document.getElementById('history-filter-popover').hidePopover?.();
    renderHistory();
  });
}

document.getElementById('more-quick-search').addEventListener('click', () => {
  document.getElementById('sidebar-more-popover').hidePopover?.();
  openCommandPalette();
});

document.getElementById('more-open-canvas').addEventListener('click', () => {
  document.getElementById('sidebar-more-popover').hidePopover?.();
  openCoworkCanvas(activeCanvasDoc);
});

document.getElementById('more-export-chat').addEventListener('click', () => {
  document.getElementById('sidebar-more-popover').hidePopover?.();
  const thread = getActiveThread();
  if (!thread || thread.messages.length === 0) {
    showToast('Open a conversation first to export.');
    return;
  }
  const md = thread.messages
    .map((m) => `### ${m.role === 'user' ? 'You' : 'INERA'}\n\n${m.content}`)
    .join('\n\n---\n\n');
  downloadTextFile(`${thread.title.replace(/[^\w-]+/g, '_')}.md`, md);
});

document.getElementById('more-clear-history').addEventListener('click', () => {
  document.getElementById('sidebar-more-popover').hidePopover?.();
  state.threads = [];
  activeThreadId = null;
  saveState();
  renderHistory();
  renderStage();
  showToast('Conversation history cleared');
});

document.getElementById('more-open-login').addEventListener('click', () => {
  document.getElementById('sidebar-more-popover').hidePopover?.();
  localStorage.removeItem(AUTH_KEY);
  window.location.href = './login.html';
});

document.getElementById('signout-btn').addEventListener('click', () => {
  localStorage.removeItem(AUTH_KEY);
  window.location.href = './login.html';
});

/* Cowork Canvas Controls */
toggleCanvasBtn.addEventListener('click', () => {
  if (coworkCanvas.hidden) {
    openCoworkCanvas(activeCanvasDoc);
  } else {
    closeCoworkCanvas();
  }
});

canvasCloseBtn.addEventListener('click', closeCoworkCanvas);
canvasPreviewTab.addEventListener('click', () => setCanvasMode(false));
canvasEditTab.addEventListener('click', () => setCanvasMode(true));

canvasTitleInput.addEventListener('input', () => {
  activeCanvasDoc.title = canvasTitleInput.value;
});

canvasEditor.addEventListener('input', () => {
  activeCanvasDoc.content = canvasEditor.value;
  syncCanvasControls();
});

canvasCopyBtn.addEventListener('click', async () => {
  await navigator.clipboard.writeText(canvasEditor.value || activeCanvasDoc.content);
  showToast('Deliverable copied');
});

canvasCsvBtn.addEventListener('click', () => {
  const csv = markdownTableToCsv(canvasEditor.value || activeCanvasDoc.content);
  if (!csv) {
    showToast('No table found to export as CSV.');
    return;
  }
  const filename = `${(canvasTitleInput.value || 'table-export').replace(/[^\w-]+/g, '_')}.csv`;
  downloadTextFile(filename, csv, 'text/csv;charset=utf-8');
  showToast('Downloaded CSV');
});

canvasDownloadBtn.addEventListener('click', () => {
  const filename = `${(canvasTitleInput.value || 'cowork-doc').replace(/[^\w-]+/g, '_')}.md`;
  downloadTextFile(filename, canvasEditor.value || activeCanvasDoc.content);
});

canvasSaveBtn.addEventListener('click', () => {
  const content = canvasEditor.value || activeCanvasDoc.content;
  if (!content.trim()) {
    showToast('Canvas is empty.');
    return;
  }
  state.library.unshift({
    id: `lib-${Date.now()}`,
    title: canvasTitleInput.value || 'Office Deliverable',
    kind: activeCanvasDoc.kind || 'document',
    content,
    savedAt: Date.now(),
  });
  saveState();
  showToast('Saved to Library');
});

for (const chip of document.querySelectorAll('.refine-chip')) {
  chip.addEventListener('click', () => {
    const content = canvasEditor.value || activeCanvasDoc.content;
    if (!content.trim()) {
      showToast('Draft or open a document first.');
      return;
    }
    const prompt = `${chip.dataset.refine}\n\nCurrent document (${canvasTitleInput.value}):\n\n${content}`;
    sendMessage(prompt);
  });
}

function downloadTextFile(filename, content, mimeType = 'text/markdown;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* Quick Command & Search Palette (Cmd+K / Ctrl+K) */
let commandFocusIdx = 0;
let currentCommandItems = [];

function buildCommandItems(query = '') {
  const q = query.trim().toLowerCase();
  const items = [];

  for (const task of state.dailyTasks) {
    items.push({
      tag: 'Daily',
      title: `${task.title} — ${task.dataUsed}`,
      run: () => (task.doc ? openCoworkCanvas(task.doc) : openDailyCanvas()),
    });
  }
  for (const ws of state.workspaces) {
    items.push({
      tag: 'Workspace',
      title: ws.name,
      run: () => {
        activeWorkspaceId = ws.id;
        renderWorkspaces();
        renderWorkspaceBadge();
        showToast(`Workspace: ${ws.name}`);
      },
    });
  }
  for (const thread of state.threads) {
    items.push({
      tag: 'Chat',
      title: thread.title,
      run: () => openThread(thread.id),
    });
  }
  for (const tpl of OFFICE_TEMPLATES) {
    items.push({
      tag: 'Template',
      title: tpl.title,
      run: () => {
        activeSubView = null;
        activeThreadId = null;
        updateNavActiveState();
        renderStage();
        promptInput.value = tpl.prompt;
        syncComposerButtons();
        promptInput.focus();
      },
    });
  }

  return q ? items.filter((item) => `${item.tag} ${item.title}`.toLowerCase().includes(q)) : items.slice(0, 10);
}

function renderCommandResults() {
  currentCommandItems = buildCommandItems(commandInput.value);
  if (commandFocusIdx >= currentCommandItems.length) commandFocusIdx = 0;
  commandResults.innerHTML = '';

  if (currentCommandItems.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'command-empty';
    empty.textContent = 'No matching chats, Daily tasks, or templates.';
    commandResults.appendChild(empty);
    return;
  }

  currentCommandItems.forEach((item, idx) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `command-row${idx === commandFocusIdx ? ' is-focused' : ''}`;
    row.innerHTML = `<span>${escapeHtml(item.title)}</span><span class="command-row-tag">${escapeHtml(item.tag)}</span>`;
    row.addEventListener('click', () => {
      commandDialog.close();
      item.run();
    });
    commandResults.appendChild(row);
  });
}

function openCommandPalette() {
  commandInput.value = '';
  commandFocusIdx = 0;
  renderCommandResults();
  commandDialog.showModal();
  commandInput.focus();
}

commandInput.addEventListener('input', () => {
  commandFocusIdx = 0;
  renderCommandResults();
});

commandInput.addEventListener('keydown', (e) => {
  if (currentCommandItems.length === 0) return;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    commandFocusIdx = (commandFocusIdx + 1) % currentCommandItems.length;
    renderCommandResults();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    commandFocusIdx = (commandFocusIdx - 1 + currentCommandItems.length) % currentCommandItems.length;
    renderCommandResults();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const chosen = currentCommandItems[commandFocusIdx];
    if (chosen) {
      commandDialog.close();
      chosen.run();
    }
  }
});

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (commandDialog.open) {
      commandDialog.close();
    } else {
      openCommandPalette();
    }
  }
});

const EXTRA_SUGGESTION_SETS = [
  [
    'Draft executive memo',
    'Build Excel tracker table',
    'Write client update email',
    'Extract meeting action items',
  ],
  [
    'Vendor comparison table',
    'Weekly leadership summary',
    'Team onboarding checklist',
    'Polite follow-up email',
  ],
];
let suggestionSetIdx = 0;

/* Refresh Smart Suggestions */
refreshSuggestionsBtn.addEventListener('click', async () => {
  if (hasBackend) {
    try {
      const ws = state.workspaces.find((w) => w.id === activeWorkspaceId);
      const res = await fetch(apiUrl('/api/suggest'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: ws?.name || '', mode: state.mode }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.suggestions) && data.suggestions.length > 0) {
          heroSuggestions = data.suggestions.slice(0, 4);
          renderHeroSuggestions();
          showToast('Suggestions refreshed');
          return;
        }
      }
    } catch {
      // Fall back to curated sets
    }
  }
  suggestionSetIdx = (suggestionSetIdx + 1) % EXTRA_SUGGESTION_SETS.length;
  heroSuggestions = [...EXTRA_SUGGESTION_SETS[suggestionSetIdx]];
  renderHeroSuggestions();
  showToast('Suggestions refreshed');
});

/* Settings, Workspace, and Notes Dialogs */
function openSettingsDialog() {
  userNameInput.value = state.settings.userName || 'Sunil Rawat';
  customToneInput.value = state.settings.customTone || '';
  if (backendUrlInput) {
    backendUrlInput.value = getConfiguredBackendUrl();
  }
  settingsDialog.showModal();
}

openOfficeHubPill.addEventListener('click', () => {
  activeSubView = activeSubView === 'office' ? null : 'office';
  updateNavActiveState();
  renderHistory();
  renderStage();
});
document.getElementById('open-settings-btn').addEventListener('click', openSettingsDialog);
document.getElementById('profile-settings-btn').addEventListener('click', openSettingsDialog);
document.getElementById('close-settings-x').addEventListener('click', () => settingsDialog.close());

settingsDialog.addEventListener('close', () => {
  if (settingsDialog.returnValue === 'save') {
    state.settings.userName = userNameInput.value.trim() || 'Sunil Rawat';
    state.settings.customTone = customToneInput.value.trim();
    if (backendUrlInput) {
      const nextUrl = backendUrlInput.value.trim().replace(/\/+$/, '');
      try {
        if (nextUrl) {
          localStorage.setItem(BACKEND_URL_KEY, nextUrl);
        } else {
          localStorage.removeItem(BACKEND_URL_KEY);
        }
      } catch {
        // Ignore storage errors
      }
      detectBackend();
    }
    saveState();
    updateStatusUI();
    showToast('Settings saved');
  }
  settingsDialog.returnValue = '';
});

document.getElementById('new-workspace-btn').addEventListener('click', () => {
  workspaceNameInput.value = '';
  workspaceContextInput.value = '';
  workspaceDialog.showModal();
});

document.getElementById('close-workspace-x').addEventListener('click', () => workspaceDialog.close());

workspaceDialog.addEventListener('close', () => {
  if (workspaceDialog.returnValue === 'create') {
    const name = workspaceNameInput.value.trim();
    if (name) {
      const ws = {
        id: `ws-${Date.now()}`,
        name,
        context: workspaceContextInput.value.trim(),
      };
      state.workspaces.unshift(ws);
      activeWorkspaceId = ws.id;
      saveState();
      renderWorkspaces();
      renderWorkspaceBadge();
      showToast(`Created workspace "${name}"`);
    }
  }
  workspaceDialog.returnValue = '';
});

document.getElementById('close-notes-x').addEventListener('click', () => notesDialog.close());

notesDialog.addEventListener('close', () => {
  if (notesDialog.returnValue === 'attach') {
    const content = notesContentInput.value.trim();
    if (content) {
      pendingAttachments.push({
        name: notesTitleInput.value.trim() || 'Office Notes',
        content,
      });
      renderAttachments();
      syncComposerButtons();
    }
  }
  notesDialog.returnValue = '';
});

document.getElementById('close-drive-x').addEventListener('click', () => driveDialog.close());

driveDialog.addEventListener('close', () => {
  if (driveDialog.returnValue === 'attach') {
    const url = driveUrlInput.value.trim();
    if (url) {
      pendingAttachments.push({
        name: 'Drive Link',
        content: `Google Drive reference: ${url}`,
      });
      renderAttachments();
      syncComposerButtons();
    }
  }
  driveDialog.returnValue = '';
});

/* Boot */
renderWorkspaces();
renderHistory();
renderStage();
renderDailyCanvas();
syncComposerButtons();
updateStatusUI();
detectBackend();
if (state.dailyTasks.length > 0 && window.innerWidth > 960) {
  openDailyCanvas();
}
