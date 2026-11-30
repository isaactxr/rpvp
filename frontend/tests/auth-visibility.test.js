'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(session) {
  const classes = new Set();
  const values = new Map(session ? [['laboral_auth_v1', JSON.stringify(session)]] : []);
  const location = { pathname: '/pages/sessoes.html', search: '', href: '' };
  const document = {
    body: { dataset: { layout: 'internal' }, classList: { add: (name) => classes.add(name) } },
    querySelectorAll: () => [],
    getElementById: () => null,
  };
  const localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  let resolveMe;
  const fetch = () => new Promise((resolve) => { resolveMe = resolve; });
  const window = { location };
  vm.runInNewContext(fs.readFileSync(require.resolve('../scripts/auth.js'), 'utf8'), {
    window, document, localStorage, fetch,
  });
  return { window, classes, location, resolveResponse: (response) => resolveMe(response) };
}

test('internal page is revealed only after the server validates the session', async () => {
  const env = setup({ token: 'token', user: { perfil_acesso: 'admin' } });
  const pending = env.window.Auth.requireAuth(['admin']);
  assert.equal(env.classes.has('auth-verified'), false);
  env.resolveResponse({ ok: true, json: async () => ({ user: { perfil_acesso: 'admin' } }) });
  await pending;
  assert.equal(env.classes.has('auth-verified'), true);
});

test('internal page stays hidden when there is no session', async () => {
  const env = setup();
  assert.equal(await env.window.Auth.requireAuth(['admin']), null);
  assert.equal(env.classes.has('auth-verified'), false);
  assert.match(env.location.href, /^\/pages\/login\.html/);
});

test('internal page stays hidden when the profile is forbidden', async () => {
  const env = setup({ token: 'token', user: { perfil_acesso: 'colaborador' } });
  const pending = env.window.Auth.requireAuth(['admin']);
  env.resolveResponse({ ok: true, json: async () => ({ user: { perfil_acesso: 'colaborador' } }) });
  assert.equal(await pending, null);
  assert.equal(env.classes.has('auth-verified'), false);
  assert.match(env.location.href, /^\/pages\/acesso-negado\.html/);
});
