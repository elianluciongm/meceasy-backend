const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function criarServico({ nome, estoqueInicial }) {
    const eventos = [];
    const peca = {
        id: 8, nome, quantidade: estoqueInicial,
        async update({ quantidade }) { this.quantidade = quantidade; },
    };
    const item = {
        id: 55, peca_id: 8, quantidade: 3.5, valor_unitario: 50,
        async update(campos) { Object.assign(this, campos); },
    };
    const modelos = {
        Pecas: { findByPk: async () => peca },
        PecaOS: { findAll: async () => [item] },
        Servico: {}, ServicoOS: {},
        LogOS: { create: async (dados) => eventos.push({ tipo: 'logOS', dados }) },
        LogPeca: { create: async (dados) => eventos.push({ tipo: 'logEstoque', dados }) },
    };
    const arquivo = path.resolve(__dirname, '../src/services/ordemServico.service.js');
    const original = Module._load;
    delete require.cache[arquivo];
    Module._load = function(id, parent, main) {
        if (parent?.filename === arquivo && id === '../models') return modelos;
        if (parent?.filename === arquivo && id === 'sequelize') return { literal: x => x };
        return original.apply(this, arguments);
    };
    let servico;
    try { servico = require(arquivo); } finally { Module._load = original; }
    return { servico, eventos, peca, item };
}

test('somar 1L a 3,5L usa o mesmo item e movimenta somente a diferença no estoque', async () => {
    const { servico, eventos, peca, item } = criarServico({ nome: 'Óleo sintético', estoqueInicial: 6.5 });
    await servico.sincronizarPecas({ ordem: { id: 12 }, itensDesejados: [{ id: 55, peca_id: 8, quantidade: 4.5, valor_unitario: 50 }], usuarioId: 1, transaction: { LOCK: { UPDATE: true } } });
    assert.equal(item.id, 55);
    assert.equal(item.quantidade, 4.5);
    assert.equal(peca.quantidade, 5.5);
    const movimentos = eventos.filter(e => e.tipo === 'logEstoque').map(e => e.dados);
    assert.equal(movimentos.length, 1);
    assert.equal(movimentos[0].tipo, 'SAIDA');
    assert.equal(movimentos[0].quantidade, 1);
});

test('compra direta permite somar nova quantidade mesmo com saldo virtual zero', async () => {
    const { servico, eventos, peca, item } = criarServico({ nome: '[Compra direta] Óleo sintético', estoqueInicial: 0 });
    await servico.sincronizarPecas({ ordem: { id: 12 }, itensDesejados: [{ id: 55, peca_id: 8, manual: true, quantidade: 4.5, valor_unitario: 50 }], usuarioId: 1, transaction: { LOCK: { UPDATE: true } } });
    assert.equal(item.quantidade, 4.5);
    assert.equal(peca.quantidade, 0);
    assert.deepEqual(eventos.filter(e => e.tipo === 'logEstoque').map(e => [e.dados.tipo, e.dados.quantidade]), [['ENTRADA', 1], ['SAIDA', 1]]);
});
