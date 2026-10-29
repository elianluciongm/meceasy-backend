const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const arquivo = path.resolve(__dirname, '../src/controllers/ordemServico.controller.js');
const { converterDataHoraOficina, validarOrdemCronologica } = require('../src/services/datasOs.service');

function preparar() {
  const logs = [], pecas = [{ id: 1, peca_id: 2, quantidade: 1, valor_unitario: 50 }], servicos = [];
  let estado = { id: 20, status: 'EM_ANDAMENTO', status_orcamento: 'APROVADO', valor_total: 50,
    data_criacao: new Date('2026-10-21T13:00:00Z'), data_conclusao: null,
    cliente_id: 4, veiculo_id: 5, solicitado: 'barulho', conclusao: null, observacoes: null };
  const ordem = { ...estado, toJSON() { return { ...estado, ...this }; }, async update(obj) { Object.assign(this,obj); } };
  const transaction = { LOCK: { UPDATE: 'UPDATE' }, finished: null,
    async commit() { this.finished = 'commit'; }, async rollback() { this.finished = 'rollback'; } };
  const deps = {
    './pdf.controller': { persistirPdfOrdemServico: async () => {} },
    '../models': {
      sequelize: { async transaction() { return { ...transaction, finished: null }; } },
      OrdemServico: { async findByPk() { return ordem; } },
      PecaOS: { async findAll() { return pecas; } },
      ServicoOS: { async findAll() { return servicos; } },
      Cliente: {}, Veiculo: {}, Usuario: {}, Pecas: {}, Servico: {}, LogOS: {},
    },
    '../services/ordemServico.service': {
      async registrarLogOS({ acao }) { logs.push(acao); },
      async sincronizarPecas({ itensDesejados }) { pecas.splice(0, pecas.length, ...itensDesejados.map(p => ({ ...p, id: p.id || 8 }))); },
      async sincronizarServicos({ itensDesejados }) { servicos.splice(0, servicos.length, ...itensDesejados); },
      async recalcularValorTotal() { return pecas.reduce((x, p) => x + p.quantidade * p.valor_unitario, 0); },
    },
    '../socket': { emitirOrdemAtualizada() {} },
    '../services/push.service': { enviarNotificacaoStatusOS: async () => {}, enviarNotificacaoOrcamento: async () => {} },
  };
  const original = Module._load;
  delete require.cache[arquivo];
  Module._load = function(id, parent, main) { if (parent?.filename === arquivo && Object.hasOwn(deps, id)) return deps[id]; return original.apply(this, arguments); };
  let controller;
  try { controller = require(arquivo); } finally { Module._load = original; }
  const res = { code: 200, status(n) { this.code=n; return this; }, json(value) { this.data=value; return this; } };
  const req = { params: { id: 20 }, usuario: { id: 1 }, body: {} };
  return { controller, req, res, logs, ordem };
}

test('horários locais brasileiros validam calendário e ordem cronológica', () => {
  assert.equal(converterDataHoraOficina('2026-10-21T10:45').toISOString(), '2026-10-21T13:45:00.000Z');
  assert.throws(() => converterDataHoraOficina('2026-02-30T12:00'), /inválida/);
  assert.throws(() => validarOrdemCronologica(new Date('2026-10-22T15:00Z'), new Date('2026-10-21T15:00Z')), /anterior/);
});

test('alteração em itens aprovados exige nova aprovação, preserva OS em andamento e registra histórico', async () => {
  const c=preparar();
  c.req.body={ status: 'EM_ANDAMENTO', pecas: [{ id:1, peca_id:2, quantidade:2, valor_unitario:50 }], servicos: [] };
  await c.controller.atualizarOrdemServico(c.req,c.res);
  assert.equal(c.res.code,200);
  assert.equal(c.ordem.status,'EM_ANDAMENTO');
  assert.equal(c.ordem.status_orcamento,'PENDENTE');
  assert.equal(c.ordem.data_resposta_orcamento,null);
  assert.ok(c.logs.some(l => l.includes('ORÇAMENTO REVISTO PARA NOVA APROVAÇÃO')));
});

test('salvar sem mudar itens não desfaz a aprovação anterior', async () => {
  const c=preparar();
  c.req.body={ status:'EM_ANDAMENTO', nova_observacao:'Verifiquei o freio', pecas: [{ id:1, peca_id:2, quantidade:1, valor_unitario:50 }], servicos:[] };
  await c.controller.atualizarOrdemServico(c.req,c.res);
  assert.equal(c.res.code,200);
  assert.equal(c.ordem.status_orcamento,'APROVADO');
  assert.equal(c.logs.some(l => l.includes('ORÇAMENTO REVISTO')),false);
});

test('conclusão exige orçamento atual aprovado', async () => {
  const c=preparar(); c.ordem.status_orcamento='PENDENTE';
  c.req.body={ status:'CONCLUIDA', data_conclusao:'2026-10-22T12:00' };
  await c.controller.atualizarOrdemServico(c.req,c.res);
  assert.equal(c.res.code,409);
  assert.match(c.res.data.mensagem,/orçamento/i);
});

test('data de início não muda por reenvio acidental; correção explícita permite data retroativa', async () => {
  const c=preparar();
  c.req.body={ data_criacao:'2026-10-20T07:30', status:'EM_ANDAMENTO' };
  await c.controller.atualizarOrdemServico(c.req,c.res);
  assert.equal(c.res.code,200);
  assert.equal(c.ordem.data_criacao.toISOString(),'2026-10-21T13:00:00.000Z');
  c.req.body={ data_criacao:'2026-10-20T07:30', corrigir_data_criacao: true, status:'EM_ANDAMENTO' };
  await c.controller.atualizarOrdemServico(c.req,c.res);
  assert.equal(c.res.code,200);
  assert.equal(c.ordem.data_criacao.toISOString(),'2026-10-20T10:30:00.000Z');
});
