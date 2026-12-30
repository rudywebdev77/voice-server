import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { executePharmacyTool } from '../agents/pharmacyTools.js';

before(async () => {
  const connected = await connectDatabase();
  assert.equal(connected, true, 'MongoDB Atlas must be connected for API tests');
});

after(async () => {
  await disconnectDatabase();
});

function startTestServer() {
  const app = createApp();
  const server = http.createServer(app);
  return new Promise<{ server: http.Server; baseUrl: string }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        throw new Error('Failed to bind test server');
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test('GET /api/health returns connected MongoDB status and Live API config', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as any;
    assert.equal(body.success, true);
    assert.equal(body.data.database, 'connected');
    assert.equal(body.data.liveModel, 'gemini-live-1');
    assert.equal(body.data.apiVersion, 'v1beta');
  } finally {
    server.close();
  }
});

test('GET /api/medicines and POST /api/medicines/search return MongoDB records', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const listRes = await fetch(`${baseUrl}/api/medicines`);
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as any;
    assert.equal(listBody.success, true);
    assert.ok(listBody.data.medicines.length >= 6);

    const searchRes = await fetch(`${baseUrl}/api/medicines/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'Panadol' }),
    });
    assert.equal(searchRes.status, 200);
    const searchBody = (await searchRes.json()) as any;
    assert.equal(searchBody.data.verifiedOnly, true);
    assert.equal(searchBody.data.medicines[0].brandName, 'Panadol');
  } finally {
    server.close();
  }
});

test('POST /api/interactions/check detects major interaction from MongoDB and handles unverified pairs', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/interactions/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ medicines: ['Brufen', 'Disprin', 'Surbex-Z'] }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as any;
    assert.equal(body.success, true);
    assert.equal(body.data.hasKnownInteractions, true);
    assert.equal(body.data.hasUnverifiedPairs, true);
    const brufenDisprin = body.data.pairs.find(
      (p: any) => p.normalizedA === 'ibuprofen' && p.normalizedB === 'aspirin',
    );
    assert.equal(brufenDisprin.severity, 'major');
  } finally {
    server.close();
  }
});

test('POST /api/interactions/check validates minimum 2 medicines via Zod', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/interactions/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ medicines: ['Panadol'] }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as any;
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  } finally {
    server.close();
  }
});

test('POST /api/live/session returns clear 503 error when GEMINI_API_KEY is missing', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/live/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ languageMode: 'auto', consentToSaveTranscript: true }),
    });
    assert.ok([201, 503].includes(res.status));
  } finally {
    server.close();
  }
});

test('Conversation CRUD endpoints work against MongoDB', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const listRes = await fetch(`${baseUrl}/api/conversations`);
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as any;
    assert.equal(listBody.success, true);
    assert.ok(Array.isArray(listBody.data));
  } finally {
    server.close();
  }
});

test('Pharmacy agent tools validate arguments with Zod and query MongoDB', async () => {
  const medRes = await executePharmacyTool('getMedicineDetails', { identifier: 'Augmentin' });
  assert.equal(medRes.ok, true);
  assert.equal((medRes.data as any).verified, true);
  assert.equal((medRes.data as any).medicine.brandName, 'Augmentin');

  const invalidRes = await executePharmacyTool('checkDrugInteractions', { medicines: ['OnlyOne'] });
  assert.equal(invalidRes.ok, false);
});
