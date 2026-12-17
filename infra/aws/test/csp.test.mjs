import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CSP_DIRECTIVES } from '../lib/csp.mjs';

function directive(name) {
  const found = CSP_DIRECTIVES.filter((d) => d.split(' ')[0] === name);
  assert.equal(found.length, 1, `exactly one ${name} directive`);
  return found[0].split(' ').slice(1);
}

test('font-src allows the site itself', () => {
  assert.ok(directive('font-src').includes("'self'"));
});

test('style-src allows the site itself', () => {
  assert.ok(directive('style-src').includes("'self'"));
});

test('no Google font hosts remain (fonts are self-hosted)', () => {
  for (const d of CSP_DIRECTIVES) {
    assert.ok(!/googleapis|gstatic/.test(d), `no Google host in "${d}"`);
  }
});

test('directives are bare strings, joinable into one header', () => {
  for (const d of CSP_DIRECTIVES) {
    assert.equal(typeof d, 'string');
    assert.ok(!d.includes(';'), `no ';' inside "${d}"`);
  }
});
