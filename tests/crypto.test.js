import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  hashPassword,
  hmacSign,
  hmacVerify,
  verifyPassword,
  verifyTotpCode,
} from '../src/services/crypto.js';

test('scrypt password hashing and verification', () => {
  const hash = hashPassword('SuperSecurePass123!');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPassword('SuperSecurePass123!', hash), true);
  assert.equal(verifyPassword('WrongPassword', hash), false);
});

test('AES-256-GCM secret encryption roundtrip', () => {
  const master = 'master-secret-key-32-chars-minimum';
  const encrypted = encryptSecret('smtp-app-password-xyz', master);
  assert.ok(encrypted.startsWith('enc:v1:'));
  assert.notEqual(encrypted, 'smtp-app-password-xyz');
  assert.equal(decryptSecret(encrypted, master), 'smtp-app-password-xyz');
});

test('HMAC signing and timing-safe verification', () => {
  const sig = hmacSign('payload-123', 'csrf-secret');
  assert.equal(hmacVerify('payload-123', sig, 'csrf-secret'), true);
  assert.equal(hmacVerify('payload-124', sig, 'csrf-secret'), false);
});

test('TOTP 2FA generation, verification, and recovery codes', () => {
  const secret = generateTotpSecret();
  const code = generateTotpCode(secret, 0);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code), true);
  assert.equal(verifyTotpCode(secret, '000000'), false);

  const recovery = generateRecoveryCodes(8);
  assert.equal(recovery.length, 8);
  assert.match(recovery[0], /^[A-F0-9]{5}-[A-F0-9]{5}$/);
});
