'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('config/publica denies anonymous requests before reaching its controller', () => {
  const stack = [];
  const router = {
    post(path, ...handlers) { stack.push({ method: 'POST', path, handlers }); },
    get(path, ...handlers) { stack.push({ method: 'GET', path, handlers }); },
    put(path, ...handlers) { stack.push({ method: 'PUT', path, handlers }); },
    patch(path, ...handlers) { stack.push({ method: 'PATCH', path, handlers }); },
    delete(path, ...handlers) { stack.push({ method: 'DELETE', path, handlers }); },
    use(handler) { stack.push({ method: 'USE', handlers: [handler] }); },
  };
  const authenticate = (_req, res) => { res.status = 401; };
  const configController = (_req, res) => { res.status = 200; };
  const stubs = {
    express: { Router: () => router },
    '../controllers/reconhecerController': {},
    '../controllers/adminController': { obterConfigPublica: configController },
    '../config/env': { ALLOW_BOOTSTRAP_ADMIN: false },
    '../middleware/upload': { upload: { single: () => () => {}, array: () => () => {} }, uploadImportacaoUsuarios: { single: () => () => {} }, tratarErroUpload: () => {} },
    '../middleware/auth': { autenticar: authenticate, autorizar: () => () => {} },
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/routes/reconhecer.js'), 'utf8'), {
    require: (name) => stubs[name], module: { exports: {} },
  });
  const response = {};
  for (const layer of stack) {
    if (layer.method === 'USE') layer.handlers[0]({}, response);
    if (layer.method === 'GET' && layer.path === '/config/publica') {
      if (response.status !== 401) layer.handlers[0]({}, response);
      break;
    }
  }
  assert.equal(response.status, 401);
});
