'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function resolve(url) {
  const source = fs.readFileSync(require.resolve('../dev-server.js'), 'utf8');
  const server = { listen() {} };
  const context = vm.createContext({
    require: (name) => name === 'http' ? { createServer: () => server } : require(name),
    __dirname: path.resolve(__dirname, '..'),
    process: { env: {} },
    console,
    URL,
  });
  vm.runInContext(source, context);
  return vm.runInContext(`resolveStaticFile(${JSON.stringify(url)})`, context);
}

test('serves the application entry and public web assets', () => {
  assert.equal(path.basename(resolve('/')), 'index.html');
  assert.equal(path.basename(resolve('/pages/sessoes.html')), 'sessoes.html');
  assert.equal(path.basename(resolve('/scripts/auth.js')), 'auth.js');
  assert.equal(path.basename(resolve('/styles/base.css')), 'base.css');
  assert.equal(path.basename(resolve('/assets/img/logo.png')), 'logo.png');
});

test('does not expose server code, build files, tests, or sibling paths', () => {
  for (const url of ['/dev-server.js', '/Dockerfile', '/package.json', '/.dockerignore', '/tests/auth-visibility.test.js', '/pages/../../backend/server.js']) {
    assert.equal(resolve(url), null, url);
  }
});
