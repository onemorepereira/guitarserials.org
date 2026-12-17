import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

// Run the function file the way CloudFront does: a plain script whose
// top-level `handler` is called with the event. No Node globals leak in.
const source = readFileSync(new URL('../lib/viewer-request.js', import.meta.url), 'utf8');
const sandbox = {};
vm.runInNewContext(source, sandbox, { filename: 'viewer-request.js' });
const { handler } = sandbox;

function event({ uri, host = 'guitarserials.org', querystring = {} }) {
  return {
    version: '1.0',
    context: { eventType: 'viewer-request' },
    viewer: { ip: '198.51.100.11' },
    request: {
      method: 'GET',
      uri,
      querystring,
      headers: { host: { value: host } },
      cookies: {},
    },
  };
}

// Objects built inside the vm context have that context's prototypes, so
// normalise them before deep comparisons.
function run(opts) {
  return JSON.parse(JSON.stringify(handler(event(opts))));
}

function assertRedirect(result, location) {
  assert.equal(result.statusCode, 301);
  assert.equal(result.statusDescription, 'Moved Permanently');
  assert.deepEqual(result.headers, {
    location: { value: location },
    'cache-control': { value: 'public, max-age=604800' },
  });
}

test('www with trailing slash → one 301 to the apex, same path', () => {
  assertRedirect(
    run({ uri: '/brands/gibson/', host: 'www.guitarserials.org' }),
    'https://guitarserials.org/brands/gibson/',
  );
});

test('www without trailing slash → one 301 with the slash already added', () => {
  assertRedirect(
    run({ uri: '/brands/gibson', host: 'www.guitarserials.org' }),
    'https://guitarserials.org/brands/gibson/',
  );
});

test('www root → apex root', () => {
  assertRedirect(run({ uri: '/', host: 'www.guitarserials.org' }), 'https://guitarserials.org/');
});

test('www keeps the query string', () => {
  assertRedirect(
    run({
      uri: '/brands/gibson',
      host: 'www.guitarserials.org',
      querystring: { s: { value: '012345678' }, b: { value: 'gibson' } },
    }),
    'https://guitarserials.org/brands/gibson/?s=012345678&b=gibson',
  );
});

test('www emits every multiValue value and keeps empty values', () => {
  assertRedirect(
    run({
      uri: '/',
      host: 'www.guitarserials.org',
      querystring: {
        tag: { value: 'a', multiValue: [{ value: 'a' }, { value: 'b,c' }] },
        empty: { value: '' },
      },
    }),
    'https://guitarserials.org/?tag=a&tag=b,c&empty=',
  );
});

test('www passes encoded query values through unchanged (no double encoding)', () => {
  assertRedirect(
    run({
      uri: '/brands/gibson/',
      host: 'www.guitarserials.org',
      querystring: { s: { value: 'A%20B' }, q: { value: '%26%3D%2F' } },
    }),
    'https://guitarserials.org/brands/gibson/?s=A%20B&q=%26%3D%2F',
  );
});

test('uppercase WWW host still redirects to the hard-coded apex', () => {
  assertRedirect(
    run({ uri: '/about', host: 'WWW.GuitarSerials.ORG' }),
    'https://guitarserials.org/about/',
  );
});

test('www keeps extensionful paths as they are', () => {
  assertRedirect(
    run({ uri: '/favicon.ico', host: 'www.guitarserials.org' }),
    'https://guitarserials.org/favicon.ico',
  );
  assertRedirect(
    run({ uri: '/sitemap-index.xml', host: 'www.guitarserials.org', querystring: {} }),
    'https://guitarserials.org/sitemap-index.xml',
  );
});

test('apex never redirects to itself: slash path is rewritten, not redirected', () => {
  const result = run({ uri: '/brands/gibson/', querystring: { s: { value: 'x' } } });
  assert.equal(result.statusCode, undefined);
  assert.equal(result.uri, '/brands/gibson/index.html');
  assert.deepEqual(result.querystring, { s: { value: 'x' } });
});

test('apex root is rewritten to /index.html', () => {
  const result = run({ uri: '/' });
  assert.equal(result.statusCode, undefined);
  assert.equal(result.uri, '/index.html');
});

test('apex without trailing slash → 301 to the slash form, relative, query kept', () => {
  assertRedirect(run({ uri: '/brands/gibson' }), '/brands/gibson/');
  assertRedirect(
    run({ uri: '/brands/gibson', querystring: { s: { value: 'A%20B' } } }),
    '/brands/gibson/?s=A%20B',
  );
});

test('apex extensionful paths pass through untouched', () => {
  for (const uri of ['/favicon.ico', '/_astro/index.abc123.js', '/og/gibson.png']) {
    const result = run({ uri });
    assert.equal(result.statusCode, undefined, uri);
    assert.equal(result.uri, uri);
  }
});

test('a host that merely contains www is not redirected', () => {
  const result = run({ uri: '/', host: 'notwww.guitarserials.org' });
  assert.equal(result.statusCode, undefined);
  assert.equal(result.uri, '/index.html');
});

test('a missing host header is treated as apex', () => {
  const e = event({ uri: '/' });
  delete e.request.headers.host;
  const result = JSON.parse(JSON.stringify(handler(e)));
  assert.equal(result.uri, '/index.html');
});
