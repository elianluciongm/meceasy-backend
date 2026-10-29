const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function preparar() {
  const filename = path.resolve(__dirname, '../src/services/clienteSessao.service.js');
  const original = Module._load;
  const clientes = new Map([[1, { id: 1, nome: 'Cliente teste' }]]);
  const sessoes = [];
  const opcoesCriacao = [];
  const modelos = {
    Cliente: { findByPk: async id => clientes.get(Number(id)) || null },
    ClienteSessao: {
      async create(dados, opcoes) { opcoesCriacao.push(opcoes); const registro = { ...dados, id: sessoes.length + 1, revogado_em: null }; sessoes.push(registro); return registro; },
      async findOne({ where }) { return sessoes.find(s => s.token_hash === where.token_hash && s.revogado_em === null) || null; },
      async update(dados, { where }) { const s = sessoes.find(s => s.id === where.id); if (s) Object.assign(s, dados); },
    },
  };
  delete require.cache[filename];
  Module._load = function (name, parent) {
    if (parent?.filename === filename) {
      if (name === '../models') return modelos;
      if (name === 'jsonwebtoken') return { verify(token) {
        if (token === 'jwt-valido') return { id: 1, tipo: 'CLIENTE' };
        throw new Error('Token inválido/expirado');
      }};
    }
    return original.apply(this, arguments);
  };
  let service;
  try { service = require(filename); }
  finally { Module._load = original; }
  return { service, sessoes, clientes, opcoesCriacao };
}

test('sessão persistente do cliente gera token aleatório, salva somente hash e autentica', async () => {
  const { service, sessoes } = preparar();
  const token = await service.criarSessao(1);
  assert.match(token, /^mc_[a-f0-9]{64}$/);
  assert.notEqual(sessoes[0].token_hash, token);
  assert.equal(sessoes[0].token_hash, service.hashToken(token));
  const identidade = await service.autenticarToken(token);
  assert.equal(identidade.cliente.id, 1);
  assert.equal(identidade.legado, false);
  assert.equal(await service.autenticarToken(`mc_${'0'.repeat(64)}`), null);
  await service.revogarSessao(identidade.sessao);
  assert.equal(await service.autenticarToken(token), null);
});

test('sessões do cliente são independentes por dispositivo e JWT legado pode migrar', async () => {
  const { service, clientes } = preparar();
  const a = await service.criarSessao(1);
  const b = await service.criarSessao(1);
  assert.notEqual(a, b);
  await service.revogarSessao((await service.autenticarToken(a)).sessao);
  assert.equal(await service.autenticarToken(a), null);
  assert.equal((await service.autenticarToken(b)).cliente.id, 1);
  assert.equal((await service.autenticarToken('jwt-valido')).legado, true);
  assert.equal(await service.autenticarToken('jwt-expirado'), null);
  clientes.delete(1);
  assert.equal(await service.autenticarToken(b), null);
});


test('criação de sessão aceita transação para não consumir OTP em caso de falha', async () => {
  const { service, opcoesCriacao } = preparar();
  const transaction = { id: 'transacao-teste' };
  const token = await service.criarSessao(1, { transaction });
  assert.match(token, /^mc_[a-f0-9]{64}$/);
  assert.equal(opcoesCriacao[0]?.transaction, transaction);
});
