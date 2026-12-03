import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and trims the address', () => {
  const config = normalizeConfig({ host: ' 192.168.1.50 ', port: 15082, poll_frequency: 120 });
  assert.deepEqual(config, { host: '192.168.1.50', port: 15082, poll_frequency: 120 });
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  const config = normalizeConfig({ port: '15081', poll_frequency: '600' });
  assert.equal(config.port, 15081);
  assert.equal(config.poll_frequency, 600);
});

test('normalizeConfig falls back to the defaults on invalid numbers', () => {
  const config = normalizeConfig({ port: 'abc', poll_frequency: 'x' });
  assert.equal(config.port, DEFAULT_CONFIG.port);
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
});
