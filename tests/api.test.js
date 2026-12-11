import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';

test('HTTP server health, setup wizard redirect, and CSRF enforcement', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, 'ok');

    // 2. Setup status
    const statusRes = await fetch(`${baseUrl}/api/setup/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(typeof statusJson.requiresSetupSecret, 'boolean');

    // 3. Setup page renders HTML
    const setupPageRes = await fetch(`${baseUrl}/setup`);
    assert.equal(setupPageRes.status, 200);
    const html = await setupPageRes.text();
    assert.ok(html.includes('Sakxu Portfolio'));

    // 4. Uninstalled app blocks /api/public/* with 503
    const uninstalledRes = await fetch(`${baseUrl}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', email: 'a@b.com', message: 'Hi' }),
    });
    assert.equal(uninstalledRes.status, 503);

    // 5. CSRF rejects POST to /api/setup/verify-secret without CSRF token
    const csrfRes = await fetch(`${baseUrl}/api/setup/verify-secret`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ setupSecret: 'test' }),
    });
    assert.equal(csrfRes.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
