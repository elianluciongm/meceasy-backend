const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

const arquivo = path.resolve(__dirname, '../src/controllers/ordemServico.controller.js');

function preparar({ status = 'PENDENTE', statusOrcamento = 'PENDENTE', falharLog = false } = {}) {
    const eventos = [];
    const ordem = {
        id: 17,
        cliente_id: 5,
        status,
        status_orcamento: statusOrcamento,
        async update(dados, { transaction }) {
            assert.ok(transaction);
            eventos.push('update');
            Object.assign(this, dados);
        },
    };
    const transacao = {
        LOCK: { UPDATE: 'UPDATE' },
        finished: null,
        async commit() { eventos.push('commit'); this.finished = 'commit'; },
        async rollback() { eventos.push('rollback'); this.finished = 'rollback'; },
    };
    const modelos = {
        sequelize: { async transaction() { eventos.push('transaction'); return transacao; } },
        OrdemServico: { async findByPk(id, opcoes) {
            assert.equal(Number(id), 17);
            if (opcoes.lock) eventos.push('lock');
            return ordem;
        } },
    };
    const servicos = {
        async registrarLogOS(dados) {
            assert.equal(dados.ordemServicoId, 17);
            assert.equal(dados.usuarioId, 7);
            assert.equal(dados.transaction, transacao);
            eventos.push('log');
            if (falharLog) throw new Error('falha no log');
            assert.match(dados.acao, /ORÇAMENTO APROVADO MANUALMENTE/);
            assert.match(dados.acao, /sem assinatura digital/);
        },
    };
    const socket = {
        emitirOrdemAtualizada(valor) {
            assert.equal(valor.id, 17);
            eventos.push('socket');
        },
    };
    const push = {
        enviarNotificacaoOrcamento: async ({ ordem, aprovado }) => {
            assert.equal(ordem.id, 17);
            assert.equal(aprovado, true);
            eventos.push('push');
        },
    };
    const dependencias = {
        './pdf.controller': { persistirPdfOrdemServico: async () => {} },
        '../models': modelos,
        '../services/ordemServico.service': servicos,
        '../socket': socket,
        '../services/push.service': push,
    };
    const original = Module._load;
    delete require.cache[arquivo];
    Module._load = function (id, parent, main) {
        if (parent?.filename === arquivo && Object.hasOwn(dependencias, id)) return dependencias[id];
        return original.apply(this, arguments);
    };
    let controlador;
    try { controlador = require(arquivo); }
    finally { Module._load = original; }
    const res = { codigo: null, dados: null, status(codigo) { this.codigo = codigo; return this; }, json(dados) { this.dados = dados; return this; } };
    return { controlador, req: { params: { id: '17' }, usuario: { id: 7 } }, res, ordem, eventos };
}

test('aprovação manual: atualiza status e registra log na mesma transação, antes de notificar', async () => {
    const ctx = preparar();
    ctx.req.body = { forma_confirmacao: 'TELEFONE', observacao: 'Cliente autorizou o valor.' };
    await ctx.controlador.aprovarOrcamentoManual(ctx.req, ctx.res);
    assert.equal(ctx.res.codigo, 200);
    assert.equal(ctx.ordem.status, 'EM_ANDAMENTO');
    assert.equal(ctx.ordem.status_orcamento, 'APROVADO');
    assert.ok(ctx.ordem.data_resposta_orcamento instanceof Date);
    assert.deepEqual(ctx.eventos.slice(0, 5), ['transaction', 'lock', 'update', 'log', 'commit']);
    assert.ok(ctx.eventos.indexOf('socket') > ctx.eventos.indexOf('commit'));
});

test('aprovação manual: não substitui resposta já dada pelo portal', async () => {
    const ctx = preparar({ status: 'EM_ANDAMENTO', statusOrcamento: 'APROVADO' });
    ctx.req.body = { forma_confirmacao: 'PRESENCIAL' };
    await ctx.controlador.aprovarOrcamentoManual(ctx.req, ctx.res);
    assert.equal(ctx.res.codigo, 409);
    assert.deepEqual(ctx.eventos, ['transaction', 'lock', 'rollback']);
});

test('aprovação manual: valida forma de confirmação e não grava sem log', async () => {
    const ctx = preparar();
    ctx.req.body = { forma_confirmacao: 'DIGITAL' };
    await ctx.controlador.aprovarOrcamentoManual(ctx.req, ctx.res);
    assert.equal(ctx.res.codigo, 400);
    assert.deepEqual(ctx.eventos, []);
    ctx.req.body = { forma_confirmacao: 'WHATSAPP', observacao: 'x'.repeat(251) };
    await ctx.controlador.aprovarOrcamentoManual(ctx.req, ctx.res);
    assert.equal(ctx.res.codigo, 400);
    assert.deepEqual(ctx.eventos, []);
});

test('aprovação manual: se o log falhar, desfaz a transação e não notifica', async () => {
    const ctx = preparar({ falharLog: true });
    ctx.req.body = { forma_confirmacao: 'PRESENCIAL' };
    await ctx.controlador.aprovarOrcamentoManual(ctx.req, ctx.res);
    assert.equal(ctx.res.codigo, 500);
    assert.deepEqual(ctx.eventos, ['transaction', 'lock', 'update', 'log', 'rollback']);
});
