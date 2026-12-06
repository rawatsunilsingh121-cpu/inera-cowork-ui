import 'dotenv/config';
import express from 'express';
import Anthropic from '@anthropic-ai/sdk';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  MODEL_MAIN,
  MODEL_LIGHT,
  MODEL_OPUS,
  MODEL_OPTIONS,
  initDatabase,
  isValidModelInput,
  resolveModelId,
  getModelTierLabel,
  getModelPricingMap,
  calculateModelCostInr,
  getUserForChat,
  updateUserModel,
  recordChatUsage,
  getAdminOverview,
  getSetting,
  setSetting,
  listUsers,
} from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_MODELS = [
  { id: MODEL_MAIN, label: 'Sonnet', tier: 'Balanced', role: 'MODEL_MAIN' },
  { id: MODEL_LIGHT, label: 'Haiku', tier: 'Fast', role: 'MODEL_LIGHT' },
  { id: MODEL_OPUS, label: 'Opus', tier: 'Deep Work', role: 'MODEL_OPUS' },
];

const TASK_TYPES = ['Excel', 'Email', 'Report', 'Summary', 'Data entry', 'Other'];

function resolveApiKey(req) {
  const headerKey = req.get('x-anthropic-key')?.trim();
  if (headerKey) return headerKey;
  const envKey = process.env.ANTHROPIC_API_KEY?.trim();
  return envKey || '';
}

function classifyTaskTypeFallback(text = '') {
  const lower = String(text || '').toLowerCase();
  if (/\b(excel|xlsx|csv|spreadsheet|formula|gst|ledger|reconcil|sheet|pivot)\b/.test(lower)) return 'Excel';
  if (/\b(email|mail|reply|follow-up|followup|draft.*client|outreach)\b/.test(lower)) return 'Email';
  if (/\b(report|variance|pipeline|forecast|analysis|review|audit)\b/.test(lower)) return 'Report';
  if (/\b(summary|summarize|brief|recap|minutes|notes|tl;dr|tldr)\b/.test(lower)) return 'Summary';
  if (/\b(data entry|extract|invoice|line item|crm|copy|parse|import)\b/.test(lower)) return 'Data entry';
  return 'Other';
}

function normalizeTaskType(raw = '') {
  const clean = String(raw || '').trim().toLowerCase();
  for (const label of TASK_TYPES) {
    if (clean === label.toLowerCase() || clean.includes(label.toLowerCase())) {
      return label;
    }
  }
  return 'Other';
}

async function labelTaskType({ apiKey, promptText, db, anthropicFactory }) {
  const fallbackType = classifyTaskTypeFallback(promptText);
  if (!apiKey || !String(promptText || '').trim()) {
    return {
      taskType: fallbackType,
      labelModel: MODEL_LIGHT,
      labelUsage: null,
      labelCostInr: 0,
    };
  }

  try {
    const client = anthropicFactory ? anthropicFactory(apiKey) : new Anthropic({ apiKey });
    const msg = await client.messages.create({
      model: MODEL_LIGHT,
      max_tokens: 16,
      system:
        'Classify the user office request into exactly ONE category from this list: Excel, Email, Report, Summary, Data entry, Other. Return only the single category name.',
      messages: [{ role: 'user', content: String(promptText).slice(0, 800) }],
    });

    const rawLabel = msg?.content?.find((b) => b.type === 'text')?.text || '';
    const taskType = normalizeTaskType(rawLabel) || fallbackType;
    const labelUsage = msg?.usage || null;
    const labelCostInr = calculateModelCostInr(db, MODEL_LIGHT, labelUsage);

    return {
      taskType,
      labelModel: msg?.model || MODEL_LIGHT,
      labelUsage,
      labelCostInr,
    };
  } catch {
    return {
      taskType: fallbackType,
      labelModel: MODEL_LIGHT,
      labelUsage: null,
      labelCostInr: 0,
    };
  }
}

function buildSystemPrompt({ mode = 'merged', workspaceContext = '', customTone = '' }) {
  const base = [
    'You are Claude, acting as the intelligence inside a clean unified workspace that merges conversational Chat, Office Cowork, and proactive Suggestions.',
    'Be crisp, clear, practical, and well-structured.',
  ];

  if (mode === 'chat') {
    base.push(
      'Current mode: Chat.',
      'Give direct, thoughtful, conversational answers. Use clean Markdown when helpful.',
      'At the end of your reply, optionally include 3 concise follow-up ideas inside a single <cowork-suggest>["Idea 1", "Idea 2", "Idea 3"]</cowork-suggest> JSON array tag if natural next steps exist.'
    );
  } else if (mode === 'cowork') {
    base.push(
      'Current mode: Office Cowork.',
      'Act as an executive office collaborator. Whenever the user asks to draft, plan, analyze, compare, summarize meetings, create SOPs, emails, memos, tables, budgets, or action plans, produce the main deliverable inside a single structured block:',
      '<cowork-doc title="Concise Deliverable Title" kind="document|table|email|plan|checklist">',
      '...complete, polished Markdown deliverable ready to edit or export...',
      '</cowork-doc>',
      'Keep your conversational message brief around the deliverable (summary of what you built and key decisions), and put the full ready-to-use artifact inside <cowork-doc>.',
      'Always end with 3 actionable office next steps inside <cowork-suggest>["Step 1", "Step 2", "Step 3"]</cowork-suggest>.'
    );
  } else {
    base.push(
      'Current mode: Merged (Chat + Office Cowork + Suggest).',
      'Seamlessly combine conversational clarity with office productivity:',
      '- For quick questions or brainstorming, reply concisely in natural chat.',
      '- Whenever the user’s request benefits from a reusable office deliverable (email draft, memo, table/matrix, meeting summary, action plan, checklist, SOP, proposal, report), ALSO wrap the polished deliverable inside:',
      '<cowork-doc title="Concise Deliverable Title" kind="document|table|email|plan|checklist">',
      '...complete Markdown deliverable...',
      '</cowork-doc>',
      '- Always end with 3 smart, tailored next-step suggestions (mixing follow-up chat questions and office cowork actions) inside <cowork-suggest>["Suggestion 1", "Suggestion 2", "Suggestion 3"]</cowork-suggest>.'
    );
  }

  if (workspaceContext?.trim()) {
    base.push(`\nActive Workspace Context:\n${workspaceContext.trim()}`);
  }
  if (customTone?.trim()) {
    base.push(`\nUser Preference / Tone:\n${customTone.trim()}`);
  }

  return base.join('\n');
}

function buildDemoReply(lastUserText = '', mode = 'merged') {
  const csvMatch = lastUserText.match(/--- Attached Context: ([^\n]+\.csv) ---\n([\s\S]*?)(?:\n\n--- Attached Context:|$)/i);
  if (csvMatch) {
    const fileName = csvMatch[1].replace(/^Drive:\s*/i, '').trim();
    const rawLines = csvMatch[2].trim().split(/\r?\n/).filter(Boolean);
    if (rawLines.length > 0) {
      const splitLine = (line) => line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const headers = splitLine(rawLines[0]);
      const dataRows = rawLines.slice(1, 26).map(splitLine);
      const mdHeader = `| ${headers.join(' | ')} |`;
      const mdSep = `| ${headers.map(() => '---').join(' | ')} |`;
      const mdBody = dataRows.map((r) => `| ${headers.map((_h, i) => r[i] ?? '').join(' | ')} |`).join('\n');
      return (
        `I’ve parsed **${fileName}** (${dataRows.length} rows × ${headers.length} columns) into an interactive table in the **Cowork Canvas**. You can also download it as **.csv**.\n\n` +
        `<cowork-doc title="${fileName.replaceAll('"', '')}" kind="table">\n` +
        `# ${fileName}\n\n` +
        `Parsed **${dataRows.length} data rows** across **${headers.length} columns**.\n\n` +
        `## Spreadsheet Table\n${mdHeader}\n${mdSep}\n${mdBody}\n\n` +
        `## Next Steps\n` +
        `- [ ] Review figures and outliers\n` +
        `- [ ] Export cleaned data via **CSV** in the header\n` +
        `</cowork-doc>\n\n` +
        `<cowork-suggest>["Summarize top rows in an email", "Add a risk & owner column", "Highlight key takeaways"]</cowork-suggest>`
      );
    }
  }

  const topic = lastUserText.trim().slice(0, 80) || 'your office workflow';
  const lower = lastUserText.toLowerCase();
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

export function createApp({ dbPath, anthropicFactory } = {}) {
  const app = express();
  const PORT = Number(process.env.PORT || 4300);
  const db = initDatabase(dbPath);

  app.use(express.json({ limit: '2mb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/health', (req, res) => {
    const activeUser = getUserForChat(db, {
      userId: req.query.userId,
      userEmail: req.query.email,
      userName: req.query.name,
    });
    res.json({
      ok: true,
      server: 'claude-cowork-web',
      port: PORT,
      hasServerKey: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
      defaultModel: MODEL_MAIN,
      lightModel: MODEL_LIGHT,
      models: DEFAULT_MODELS,
      activeUser: activeUser
        ? {
            id: activeUser.id,
            name: activeUser.name,
            department: activeUser.department,
            usedInr: Number(activeUser.used_inr),
            limitInr: Number(activeUser.limit_inr),
            model: resolveModelId(activeUser.model),
            modelLabel: getModelTierLabel(activeUser.model),
          }
        : null,
    });
  });

  app.get('/api/models', async (req, res) => {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return res.json({ source: 'defaults', models: DEFAULT_MODELS });
    }

    try {
      const client = anthropicFactory ? anthropicFactory(apiKey) : new Anthropic({ apiKey });
      const page = await client.models.list({ limit: 20 });
      const liveModels = (page?.data || [])
        .filter((m) => typeof m?.id === 'string' && m.id.startsWith('claude-'))
        .map((m) => ({
          id: m.id,
          label: m.display_name || m.id,
          tier: m.id.includes('opus')
            ? 'Deep Work'
            : m.id.includes('haiku')
              ? 'Fast'
              : 'Balanced',
        }));

      if (liveModels.length > 0) {
        return res.json({ source: 'anthropic', models: liveModels });
      }
    } catch {
      // Fall back to curated defaults
    }

    res.json({ source: 'defaults', models: DEFAULT_MODELS });
  });

  app.get('/api/admin/overview', (_req, res) => {
    res.json(getAdminOverview(db));
  });

  function handleUpdateUserModel(req, res) {
    const requestedModel = req.body?.model;
    if (!isValidModelInput(requestedModel)) {
      return res.status(400).json({
        error: 'INVALID_MODEL',
        message: 'Model must be Sonnet, Haiku, Opus, or a valid Claude model identifier.',
      });
    }
    const updatedUser = updateUserModel(db, req.params.id, requestedModel);
    if (!updatedUser) {
      return res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found.' });
    }
    res.json({ ok: true, user: updatedUser });
  }

  app.patch('/api/admin/users/:id/model', handleUpdateUserModel);
  app.post('/api/admin/users/:id/model', handleUpdateUserModel);

  app.get('/api/admin/settings', (_req, res) => {
    res.json({
      inrPerUsd: Number(getSetting(db, 'inr_per_usd', 85)),
      modelPricing: getModelPricingMap(db),
      modelOptions: MODEL_OPTIONS,
    });
  });

  app.put('/api/admin/settings/pricing', (req, res) => {
    const { model, inputPer1MInr, outputPer1MInr, demoFlatInr } = req.body || {};
    if (!isValidModelInput(model)) {
      return res.status(400).json({ error: 'INVALID_MODEL', message: 'Valid model is required.' });
    }
    const modelId = resolveModelId(model);
    const currentMap = getModelPricingMap(db);
    const existing = currentMap[modelId] || {};
    const nextEntry = {
      ...existing,
      tier: getModelTierLabel(modelId),
      label: getModelTierLabel(modelId),
      inputPer1MInr: inputPer1MInr != null ? Number(inputPer1MInr) : existing.inputPer1MInr,
      outputPer1MInr: outputPer1MInr != null ? Number(outputPer1MInr) : existing.outputPer1MInr,
      demoFlatInr: demoFlatInr != null ? Number(demoFlatInr) : existing.demoFlatInr,
    };
    currentMap[modelId] = nextEntry;
    setSetting(db, 'model_pricing', currentMap);
    setSetting(db, `price:${modelId}`, nextEntry);
    res.json({ ok: true, model: modelId, pricing: nextEntry, modelPricing: getModelPricingMap(db) });
  });

  app.post('/api/chat', async (req, res) => {
    const {
      messages = [],
      mode = 'merged',
      workspaceContext = '',
      customTone = '',
      demo = false,
      userId = null,
      userEmail = '',
      userName = '',
    } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required.' });
    }

    const sanitizedMessages = messages
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m) => ({ role: m.role, content: m.content }));

    if (sanitizedMessages.length === 0) {
      return res.status(400).json({ error: 'At least one valid message is required.' });
    }

    // Resolve the user and their assigned model (defaulting to MODEL_MAIN)
    const user = getUserForChat(db, { userId, userEmail, userName });
    const userModel = resolveModelId(user?.model || MODEL_MAIN);
    const apiKey = resolveApiKey(req);

    if (!apiKey && !demo) {
      return res.status(401).json({
        error: 'MISSING_API_KEY',
        message: 'Connect your Anthropic Claude API key on the company server to use live Claude, or use demo mode.',
      });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const lastUser = [...sanitizedMessages].reverse().find((m) => m.role === 'user')?.content || '';

    if (demo || !apiKey) {
      const labelResult = await labelTaskType({ apiKey: '', promptText: lastUser, db, anthropicFactory });
      const costInr = calculateModelCostInr(db, userModel, null);
      const fullText = buildDemoReply(lastUser, mode);
      const chunks = fullText.match(/[\s\S]{1,20}/g) || [fullText];
      let closed = false;
      res.on('close', () => {
        if (!res.writableEnded) closed = true;
      });
      for (const chunk of chunks) {
        if (closed) break;
        sendEvent({ type: 'delta', text: chunk });
        await new Promise((r) => setTimeout(r, 8));
      }

      if (!closed) {
        recordChatUsage(db, {
          userId: user?.id,
          model: userModel,
          taskType: labelResult.taskType,
          summary: lastUser,
          costInr,
        });
        const refreshedUser = listUsers(db).find((u) => u.id === user?.id) || null;
        sendEvent({
          type: 'done',
          demo: true,
          model: userModel,
          modelLabel: getModelTierLabel(userModel),
          labelModel: labelResult.labelModel,
          taskType: labelResult.taskType,
          costInr,
          user: refreshedUser,
        });
      }
      return res.end();
    }

    const client = anthropicFactory ? anthropicFactory(apiKey) : new Anthropic({ apiKey });
    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) abortController.abort();
    });

    try {
      const labelPromise = labelTaskType({ apiKey, promptText: lastUser, db, anthropicFactory });
      const stream = client.messages.stream(
        {
          model: userModel,
          max_tokens: 4096,
          system: buildSystemPrompt({ mode, workspaceContext, customTone }),
          messages: sanitizedMessages,
        },
        { signal: abortController.signal }
      );

      stream.on('text', (text) => {
        sendEvent({ type: 'delta', text });
      });

      const [finalMessage, labelResult] = await Promise.all([stream.finalMessage(), labelPromise]);
      const actualModel = resolveModelId(finalMessage?.model || userModel);
      const usage = finalMessage?.usage || { input_tokens: 0, output_tokens: 0 };
      const chatCostInr = calculateModelCostInr(db, actualModel, usage);
      const totalCostInr = Number((chatCostInr + (labelResult.labelCostInr || 0)).toFixed(4));

      recordChatUsage(db, {
        userId: user?.id,
        model: actualModel,
        taskType: labelResult.taskType,
        summary: lastUser,
        inputTokens: Number(usage.input_tokens || 0),
        outputTokens: Number(usage.output_tokens || 0),
        costInr: totalCostInr,
      });

      const refreshedUser = listUsers(db).find((u) => u.id === user?.id) || null;
      sendEvent({
        type: 'done',
        usage,
        model: finalMessage?.model || userModel,
        modelLabel: getModelTierLabel(actualModel),
        labelModel: labelResult.labelModel,
        taskType: labelResult.taskType,
        costInr: totalCostInr,
        user: refreshedUser,
      });
      res.end();
    } catch (err) {
      if (abortController.signal.aborted) {
        return res.end();
      }
      const status = err?.status || 500;
      const message =
        status === 401
          ? 'Invalid Anthropic API key on company server.'
          : err?.message || 'Claude API request failed.';
      sendEvent({ type: 'error', status, message });
      res.end();
    }
  });

  app.post('/api/suggest', async (req, res) => {
    const { topic = '', mode = 'merged' } = req.body || {};
    const apiKey = resolveApiKey(req);

    const fallbackSuggestions = [
      'Draft an executive summary with key metrics and risks',
      'Turn messy meeting notes into an owner + deadline table',
      'Write a crisp stakeholder update email for this week',
      'Create a 5-step project launch checklist',
    ];

    if (!apiKey) {
      return res.json({ source: 'curated', suggestions: fallbackSuggestions });
    }

    try {
      const client = anthropicFactory ? anthropicFactory(apiKey) : new Anthropic({ apiKey });
      const msg = await client.messages.create({
        model: MODEL_LIGHT,
        max_tokens: 300,
        system: 'Return ONLY a JSON array of 4 short, actionable office cowork & chat prompt suggestions (each under 10 words). No markdown fences.',
        messages: [
          {
            role: 'user',
            content: `Mode: ${mode}. Workspace topic: ${topic || 'General office productivity, planning, writing, and analysis'}.`,
          },
        ],
      });

      const raw = msg.content?.find((b) => b.type === 'text')?.text?.trim() || '[]';
      const parsed = JSON.parse(raw.replace(/^```json\s*|\s*```$/g, ''));
      if (Array.isArray(parsed) && parsed.length > 0) {
        return res.json({ source: 'claude', suggestions: parsed.slice(0, 4) });
      }
    } catch {
      // Graceful fallback
    }

    res.json({ source: 'curated', suggestions: fallbackSuggestions });
  });

  app.use((_req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  return { app, db, port: PORT };
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  const { app, port } = createApp();
  app.listen(port, () => {
    console.log(`Claude Cowork Web running at http://localhost:${port}`);
  });
}
