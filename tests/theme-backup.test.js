import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TEMPLATES, DEFAULT_THEMES } from '../src/templates/themes/presets.js';
import { buildThemeCssVariables } from '../src/templates/layout.js';
import { validateBackupPayload } from '../src/services/backup.js';
import { sha256 } from '../src/services/crypto.js';
import { cache } from '../src/services/cache.js';

test('built-in themes and templates have 5 distinct presets', () => {
  assert.equal(DEFAULT_THEMES.length, 5);
  assert.equal(DEFAULT_TEMPLATES.length, 5);
  const css = buildThemeCssVariables(DEFAULT_THEMES[0]);
  assert.ok(css.includes('--primary:'));
  assert.ok(css.includes('--bg:'));
});

test('backup payload validation detects tampering', () => {
  const collections = { pages: [{ slug: 'home' }] };
  const validPayload = {
    schemaVersion: 1,
    type: 'full',
    collections,
    checksum: sha256(JSON.stringify(collections)),
  };
  assert.equal(validateBackupPayload(validPayload).valid, true);

  const tampered = { ...validPayload, collections: { pages: [{ slug: 'hacked' }] } };
  assert.equal(validateBackupPayload(tampered).valid, false);
});

test('in-memory cache stores, retrieves, and invalidates by prefix', async () => {
  await cache.set('page:home', { title: 'Home' }, 60);
  const hit = await cache.get('page:home');
  assert.deepEqual(hit, { title: 'Home' });
  await cache.invalidatePrefix('page:');
  const miss = await cache.get('page:home');
  assert.equal(miss, null);
});
