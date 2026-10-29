const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function preparar(perfilBanco = 'ADMINISTRADOR') {
  const arquivo = path.resolve(__dirname, '../src/controllers/auth.controller.js');
  const original = Module._load;
  const chamadas = [];
  const modelo = { Usuario: {
    findByPk: async id => id === 12 ? { id, nome: 'Mecânico', usuario: 'teste', perfil: perfilBanco } : null,
  }};
  delete require.cache[arquivo];
  Module._load = function (nome, pai) {
    if (pai?.filename === arquivo) {
      if (nome === 'bcrypt') return {};
      if (nome === 'sequelize') return { Op: {}, fn() {}, col() {}, where() {} };
      if (nome === '../models') return modelo;
      if (nome === 'jsonwebtoken') return { sign: (dados, chave, configuracao) => {
        chamadas.push({ dados, configuracao }); return 'token-renovado';
      }};
    }
    return original.apply(this, arguments);
  };
  let ctrl;
  try { ctrl = require(arquivo); } finally { Module._load = original; }
  const res = { statusCode: 200, status(n) { this.statusCode = n; return this; }, json(dados) { this.body = dados; return this; } };
  return { ctrl, res, chamadas };
}

test('renova JWT interno por mais 8h quando usuário continua ativo e autorizado', async () => {
  const { ctrl, res, chamadas } = preparar();
  await ctrl.renovar({ usuario: { id: 12, perfil: 'ADMINISTRADOR' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.token, 'token-renovado');
  assert.equal(chamadas[0].configuracao.expiresIn, '8h');
  assert.equal(chamadas[0].dados.id, 12);
});

test('recusa renovação se perfil administrativo for alterado ou usuário excluído', async () => {
  const { ctrl, res, chamadas } = preparar('MECANICO');
  await ctrl.renovar({ usuario: { id: 12, perfil: 'ADMINISTRADOR' } }, res);
  assert.equal(res.statusCode, 401);
  assert.equal(chamadas.length, 0);
});
