import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MODEL_MAIN,
  MODEL_LIGHT,
  MODEL_OPUS,
  initDatabase,
  calculateModelCostInr,
  setSetting,
} from '../db.js';
import { createApp } from '../server.js';

function startTestServer(options = {}) {
  const { app, db } = createApp({ dbPath: ':memory:', ...options });
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        db,
        baseUrl: `http://127.0.0.1:${addr.port}`,
      });
    });
  });
}

function makeMockAnthropicFactory(callsLog) {
  return () => ({
    messages: {
      stream(params) {
        callsLog.stream.push(params);
        const listeners = {};
        return {
          on(event, cb) {
            listeners[event] = cb;
          },
          async finalMessage() {
            listeners.text?.('Mocked reply chunk.');
            return {
              model: params.model,
              usage: { input_tokens: 100_000, output_tokens: 50_000 },
            };
          },
        };
      },
      async create(params) {
        callsLog.create.push(params);
        return {
          model: params.model,
          content: [{ type: 'text', text: 'Excel' }],
          usage: { input_tokens: 1_000, output_tokens: 10 },
        };
      },
    },
  });
}

test('users.model column exists and defaults to MODEL_MAIN', () => {
  const db = initDatabase(':memory:');
  const cols = db.prepare('PRAGMA table_info(users)').all();
  const modelCol = cols.find((c) => c.name === 'model');
  assert.ok(modelCol, 'users.model column should exist');
  assert.equal(modelCol.dflt_value.replace(/^'|'$/g, ''), MODEL_MAIN);

  db.prepare(`INSERT INTO users (name, department) VALUES (?, ?)`).run('Temp User', 'Ops');
  const inserted = db.prepare('SELECT model FROM users WHERE name = ?').get('Temp User');
  assert.equal(inserted.model, MODEL_MAIN);
  db.close();
});

test('initDatabase migrates existing users table missing model column', () => {
  const tmpFile = path.join(os.tmpdir(), `inera-migrate-${Date.now()}.db`);
  const legacyDb = new DatabaseSync(tmpFile);
  legacyDb.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      department TEXT NOT NULL,
      limit_inr REAL NOT NULL DEFAULT 1000,
      used_inr REAL NOT NULL DEFAULT 0,
      tasks INTEGER NOT NULL DEFAULT 0,
      thumbs_up_pct INTEGER NOT NULL DEFAULT 100,
      last_active TEXT NOT NULL DEFAULT 'Just now',
      status TEXT NOT NULL DEFAULT 'active'
    );
    INSERT INTO users (name, department) VALUES ('Legacy User', 'Finance');
  `);
  legacyDb.close();

  const migrated = initDatabase(tmpFile);
  const row = migrated.prepare('SELECT model FROM users WHERE name = ?').get('Legacy User');
  assert.equal(row.model, MODEL_MAIN);
  migrated.close();
  fs.rmSync(tmpFile, { force: true });
});

test('Admin can update user model via dropdown API (Sonnet / Haiku / Opus)', async () => {
  const { server, db, baseUrl } = await startTestServer();
  try {
    let res = await fetch(`${baseUrl}/api/admin/users/1/model`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'Opus' }),
    });
    assert.equal(res.status, 200);
    let data = await res.json();
    assert.equal(data.user.model, MODEL_OPUS);
    assert.equal(data.user.modelLabel, 'Opus');

    const dbRow = db.prepare('SELECT model FROM users WHERE id = 1').get();
    assert.equal(dbRow.model, MODEL_OPUS);

    res = await fetch(`${baseUrl}/api/admin/users/1/model`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'Haiku' }),
    });
    data = await res.json();
    assert.equal(data.user.model, MODEL_LIGHT);
    assert.equal(data.user.modelLabel, 'Haiku');

    res = await fetch(`${baseUrl}/api/admin/users/1/model`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'invalid-model-xyz' }),
    });
    assert.equal(res.status, 400);
  } finally {
    db.close();
    server.close();
  }
});

test('/api/chat uses assigned user.model and always labels task type with MODEL_LIGHT', async () => {
  const callsLog = { stream: [], create: [] };
  const { server, db, baseUrl } = await startTestServer({
    anthropicFactory: makeMockAnthropicFactory(callsLog),
  });
  try {
    // Switch user 2 to Opus
    await fetch(`${baseUrl}/api/admin/users/2/model`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'Opus' }),
    });

    const chatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-anthropic-key': 'sk-ant-test-key',
      },
      body: JSON.stringify({
        userId: 2,
        messages: [{ role: 'user', content: 'Reconcile my GST Excel sheet' }],
      }),
    });
    assert.equal(chatRes.status, 200);
    const sseText = await chatRes.text();
    const doneLine = sseText
      .split('\n')
      .filter((l) => l.startsWith('data: '))
      .map((l) => JSON.parse(l.slice(6)))
      .find((e) => e.type === 'done');

    assert.equal(callsLog.stream.length, 1);
    assert.equal(callsLog.stream[0].model, MODEL_OPUS);
    assert.equal(callsLog.create.length, 1);
    assert.equal(callsLog.create[0].model, MODEL_LIGHT);
    assert.equal(doneLine.model, MODEL_OPUS);
    assert.equal(doneLine.labelModel, MODEL_LIGHT);
    assert.equal(doneLine.taskType, 'Excel');

    // Verify ₹ cost comes from settings table:
    // Opus: 100k input @ 1275/1M = 127.5, 50k output @ 6375/1M = 318.75 -> 446.25
    // Haiku labelling: 1k input @ 68/1M = 0.068, 10 output @ 340/1M = 0.0034 -> 0.0714
    // Total = 446.3214
    assert.ok(Math.abs(doneLine.costInr - 446.3214) < 0.001, `Unexpected costInr: ${doneLine.costInr}`);
  } finally {
    db.close();
    server.close();
  }
});

test('Changing settings table model pricing immediately changes ₹ cost calculation', () => {
  const db = initDatabase(':memory:');
  const defaultHaikuCost = calculateModelCostInr(db, MODEL_LIGHT, {
    input_tokens: 1_000_000,
    output_tokens: 1_000_000,
  });
  assert.equal(defaultHaikuCost, 68 + 340);

  setSetting(db, `price:${MODEL_LIGHT}`, {
    tier: 'Haiku',
    label: 'Haiku',
    inputPer1MInr: 100,
    outputPer1MInr: 500,
    demoFlatInr: 4,
  });

  const updatedHaikuCost = calculateModelCostInr(db, MODEL_LIGHT, {
    input_tokens: 1_000_000,
    output_tokens: 1_000_000,
  });
  assert.equal(updatedHaikuCost, 600);
  db.close();
});
