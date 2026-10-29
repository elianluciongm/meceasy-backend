const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function configurarSocket() {
  const file = path.resolve(__dirname, '../src/socket/index.js');
  const original = Module._load;
  const mensagens = [];
  let servidor = null;
  class ServidorFalso {
    constructor() { this.eventos = {}; servidor = this; }
    use(fn) { this.middleware = fn; }
    on(ev, fn) { this.eventos[ev] = fn; }
    to(sala) { return { emit: (evento, payload) => mensagens.push({ sala, evento, payload }) }; }
  }
  const jwt = { verify(token) {
    switch (token) {
      case 'cliente': return { id: 11, tipo: 'CLIENTE' };
      case 'admin': return { id: 10, perfil: 'ADMINISTRADOR' };
      case 'mecanico': return { id: 12, perfil: 'MECANICO' };
      case 'forjado': return { id: 10, perfil: 'GERENTE' };
      default: throw new Error('Expired');
    }
  }};
  const models = {
    Cliente: { findByPk: async (id) => id === 11 ? { id } : null },
    Usuario: { findByPk: async (id) => id === 10 ? { id, perfil: 'ADMINISTRADOR' } : id === 12 ? { id, perfil: 'MECANICO' } : null },
  };
  delete require.cache[file];
  Module._load = function (request, parent, isMain) {
    if (parent?.filename === file) {
      if (request === 'socket.io') return { Server: ServidorFalso };
      if (request === 'jsonwebtoken') return jwt;
      if (request === '../models') return models;
      if (request === '../services/clienteSessao.service') return {
        tokenPersistente: token => token.startsWith('mc_'),
        hashToken: token => token,
        autenticarToken: async token => token === 'cliente' || token === 'mc_persistente'
          ? { cliente: { id: 11 } } : null,
      };
    }
    return original.apply(this, arguments);
  };
  let modulo;
  try { modulo = require(file); } finally { Module._load = original; }
  modulo.inicializarSocket({});
  async function autenticar(token) {
    const socket = { handshake: { auth: { token } }, data: {}, salas: [], join(s) { this.salas.push(s); }, on() {}, id: 'teste' };
    const error = await new Promise((resolve) => servidor.middleware(socket, resolve));
    if (!error) servidor.eventos.connection(socket);
    return { error, socket };
  }
  return { modulo, mensagens, autenticar };
}

test('Socket: isola a sala do cliente da sala administrativa, sem CPF/PII no aviso', async () => {
  const { modulo, mensagens, autenticar } = configurarSocket();
  assert.deepEqual((await autenticar('cliente')).socket.salas, ['cliente:11']);
  assert.deepEqual((await autenticar('mc_persistente')).socket.salas, ['cliente:11']);
  assert.deepEqual((await autenticar('admin')).socket.salas, ['usuarios:internos']);
  assert.deepEqual((await autenticar('mecanico')).socket.salas, ['usuarios:internos']);
  modulo.emitirOrdemAtualizada({ id: 91, cliente_id: 11, status: 'EM_ANDAMENTO', status_orcamento: 'APROVADO' });
  assert.equal(mensagens[0].sala, 'cliente:11');
  assert.equal(mensagens[0].evento, 'ordem:atualizada');
  assert.equal(mensagens[1].sala, 'usuarios:internos');
  assert.deepEqual(mensagens[1].payload, { recurso: 'ordens-servico', acao: 'atualizada', id: 91 });
  modulo.emitirOrdemCriada({ id: 92, cliente_id: 11 });
  modulo.emitirOrdemExcluida({ id: 93, cliente_id: 11 });
  assert.deepEqual(mensagens.filter(m => m.sala === 'cliente:11').map(m => m.evento), ['ordem:atualizada','ordem:criada','ordem:removida']);
});

test('Socket: rejeita token expirado, ausente e perfil incompatível com DB', async () => {
  const { autenticar } = configurarSocket();
  for (const token of [null, 'expirado', 'forjado']) {
    const { error, socket } = await autenticar(token);
    assert.equal(error.data.code, 'SESSAO_INVALIDA');
    assert.deepEqual(socket.salas, []);
  }
});
