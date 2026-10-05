const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function controller(nome, models, eventos) {
  const filename = path.resolve(__dirname, `../src/controllers/${nome}.controller.js`);
  const original = Module._load;
  delete require.cache[filename];
  Module._load = function (request, parent, isMain) {
    if (parent?.filename === filename && request === '../models') return models;
    if (parent?.filename === filename && request === '../socket') {
      return { emitirDadosAlterados: (...args) => eventos.push(['emissao', ...args]) };
    }
    return original.apply(this, arguments);
  };
  try { return require(filename); } finally { Module._load = original; }
}

function resposta() {
  return {
    code: null, body: null,
    status(n) { this.code = n; return this; },
    json(json) { this.body = json; return this; },
  };
}
function transaction(evts) {
  return {
    LOCK: { UPDATE: 'UPDATE' }, finished: null,
    async commit() { evts.push('commit'); this.finished = 'commit'; },
    async rollback() { evts.push('rollback'); this.finished = 'rollback'; },
  };
}
function mocks(tipo, opcoes = {}) {
  const ordem = [], emits = [];
  const tx = transaction(ordem);
  const alvo = { id: 17, async destroy({ transaction: t }) {
    assert.equal(t, tx);
    ordem.push(`destroy:${tipo}`);
  }};
  const models = {
    sequelize: { transaction: async () => tx },
    Cliente: { findByPk: async () => tipo === 'cliente' ? alvo : null },
    Veiculo: { findByPk: async () => tipo === 'veiculo' ? alvo : null },
    OrdemServico: { count: async ({ where, transaction: t }) => {
      assert.equal(t, tx);
      assert.equal(where[`${tipo}_id`], 17);
      ordem.push('count:OS');
      return opcoes.temOS ? 1 : 0;
    }},
    VeiculoCliente: { destroy: async ({ where, transaction: t }) => {
      assert.equal(t, tx);
      assert.equal(where[`${tipo}_id`], 17);
      ordem.push('destroy:vinculos');
      if (opcoes.falha) throw Object.assign(new Error('FK'), { name: 'SequelizeForeignKeyConstraintError' });
    }},
    ClientePushSubscription: { destroy: async ({ where, transaction: t }) => {
      assert.equal(where.cliente_id, 17); assert.equal(t, tx);
      ordem.push('destroy:push');
    }},
  };
  return { models, ordem, emits, tx };
}

for (const tipo of ['cliente', 'veiculo']) {
  test(`${tipo}: exclui dependências e cadastro sem OS, e só emite depois do commit`, async () => {
    const ctx = mocks(tipo);
    const controllerFn = controller(tipo, ctx.models, ctx.emits)[tipo === 'cliente' ? 'deletarCliente' : 'deletarVeiculo'];
    const res = resposta();
    await controllerFn({ params: { id: 17 } }, res);
    assert.equal(res.code, 200);
    const esperado = ['count:OS', ...(tipo === 'cliente' ? ['destroy:push'] : []), 'destroy:vinculos', `destroy:${tipo}`, 'commit'];
    assert.deepEqual(ctx.ordem, esperado);
    assert.deepEqual(ctx.emits.map(e => e[1]), [tipo === 'cliente' ? 'clientes' : 'veiculos', 'vinculos']);
  });
  test(`${tipo}: bloqueia exclusão se tiver OS, preservando histórico`, async () => {
    const ctx = mocks(tipo, { temOS: true });
    const res = resposta();
    await controller(tipo, ctx.models, ctx.emits)[tipo === 'cliente' ? 'deletarCliente' : 'deletarVeiculo']({ params: { id: 17 } }, res);
    assert.equal(res.code, 409);
    assert.match(res.body.mensagem, /ordens de serviço/);
    assert.deepEqual(ctx.ordem, ['count:OS', 'rollback']);
    assert.equal(ctx.emits.length, 0);
  });
  test(`${tipo}: rollback e 409 se FK falhar, sem emitir evento`, async () => {
    const ctx = mocks(tipo, { falha: true });
    const res = resposta();
    await controller(tipo, ctx.models, ctx.emits)[tipo === 'cliente' ? 'deletarCliente' : 'deletarVeiculo']({ params: { id: 17 } }, res);
    assert.equal(res.code, 409);
    assert.equal(ctx.tx.finished, 'rollback');
    assert.equal(ctx.emits.length, 0);
  });
  test(`${tipo}: ID não encontrado retorna 404`, async () => {
    const ctx = mocks(tipo);
    ctx.models[tipo === 'cliente' ? 'Cliente' : 'Veiculo'].findByPk = async () => null;
    const res = resposta();
    await controller(tipo, ctx.models, ctx.emits)[tipo === 'cliente' ? 'deletarCliente' : 'deletarVeiculo']({ params: { id: 88 } }, res);
    assert.equal(res.code, 404);
    assert.deepEqual(ctx.ordem, ['rollback']);
  });
}

test('RF06: transferência de veículo mantém o vínculo antigo e cria o novo na mesma transação', async () => {
  const eventos = [], chamadas = [];
  const tx = transaction(chamadas);
  const antigo = { id: 8, cliente_id: 1, async update(changes, opts) {
    assert.equal(opts.transaction, tx); assert.ok(changes.data_fim);
    chamadas.push('encerrar-antigo');
  }};
  const models = {
    sequelize: { transaction: async () => tx },
    Veiculo: { findByPk: async () => ({ id: 50 }) },
    Cliente: { findByPk: async () => ({ id: 2 }) },
    VeiculoCliente: {
      findAll: async () => [antigo],
      create: async (dados, opts) => {
        assert.equal(opts.transaction, tx);
        assert.equal(dados.cliente_id, 2); assert.equal(dados.veiculo_id, 50);
        assert.equal(dados.data_fim, null);
        chamadas.push('criar-novo');
        return { ...dados, id: 99 };
      },
    },
  };
  const res = resposta();
  await controller('veiculoCliente', models, eventos).transferirVinculo({ params: { veiculoId: 50 }, body: { cliente_id: 2 } }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(chamadas, ['encerrar-antigo', 'criar-novo', 'commit']);
  assert.deepEqual(eventos, [['emissao', 'vinculos', 'transferido', 99]]);
});

test('RF06: falha ao criar o novo vínculo causa rollback de toda a transferência', async () => {
  const eventos = [], chamadas = [], tx = transaction(chamadas);
  const models = {
    sequelize: { transaction: async () => tx },
    Veiculo: { findByPk: async () => ({ id: 50 }) },
    Cliente: { findByPk: async () => ({ id: 2 }) },
    VeiculoCliente: {
      findAll: async () => [{ id: 8, cliente_id: 1, update: async () => chamadas.push('update-antigo') }],
      create: async () => { throw new Error('falha simulada'); },
    },
  };
  const res = resposta();
  const logOriginal = console.error;
  console.error = () => {};
  try {
    await controller('veiculoCliente', models, eventos).transferirVinculo({ params: { veiculoId: 50 }, body: { cliente_id: 2 } }, res);
  } finally { console.error = logOriginal; }
  assert.equal(res.code, 500);
  assert.deepEqual(chamadas, ['update-antigo', 'rollback']);
  assert.deepEqual(eventos, []);
});

test('RF06: selecionar o proprietário já ativo não altera a data original de posse', async () => {
  const eventos = [], chamadas = [], tx = transaction(chamadas);
  const models = {
    sequelize: { transaction: async () => tx },
    Veiculo: { findByPk: async () => ({ id: 50 }) },
    Cliente: { findByPk: async () => ({ id: 2 }) },
    VeiculoCliente: {
      findAll: async () => [{ id: 8, cliente_id: 2, data_inicio: '2026-01-01', data_fim: null }],
      create: async () => { throw new Error('nao deve criar'); },
    },
  };
  const res = resposta();
  await controller('veiculoCliente', models, eventos).transferirVinculo({ params: { veiculoId: 50 }, body: { cliente_id: 2 } }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(chamadas, ['commit']);
  assert.deepEqual(eventos, []);
});
