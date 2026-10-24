const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function criarModulo() {
    const arquivo = path.resolve(__dirname, '../src/controllers/notificacaoOrcamento.controller.js');
    const carregarOriginal = Module._load;
    const consultas = [];
    const operadores = { like: Symbol('like'), notIn: Symbol('notIn') };
    const modelos = {
        LogOS: { async findAll(options) { consultas.push(options); return []; } },
        OrdemServico: {}, Cliente: {}, Veiculo: {},
        sequelize: { fn: (...args) => args, col: (c) => c },
    };
    delete require.cache[arquivo];
    Module._load = function (pedido, pai, isMain) {
        if (pai?.filename === arquivo) {
            if (pedido === 'sequelize') return { Op: operadores };
            if (pedido === '../models') return modelos;
        }
        return carregarOriginal.apply(this, arguments);
    };
    try { return { modulo: require(arquivo), consultas, operadores, modelos }; }
    finally { Module._load = carregarOriginal; }
}

function registro(id, osId, acao, status = 'EM_ANDAMENTO', statusOrcamento = 'APROVADO') {
    return { id, acao, data: '2026-10-24T17:00:00', ordem_servico: {
        id: osId, status, status_orcamento: statusOrcamento, valor_total: 200,
        cliente: { nome: 'Cliente Teste' }, veiculo: { modelo: 'Uno', placa: 'ABC1234' },
    }, get: () => '2026-10-24T17:00:00' };
}

test('aprovação manual não é anunciada como aprovação do cliente', () => {
    const { modulo } = criarModulo();
    const lista = modulo.selecionarAprovacoesCliente([
        registro(30, 5, 'ORÇAMENTO APROVADO MANUALMENTE PELA OFICINA'),
        registro(29, 5, 'ORÇAMENTO APROVADO PELO CLIENTE.'),
        registro(28, 4, 'ORÇAMENTO APROVADO PELO CLIENTE VIA LINK DE WHATSAPP.'),
    ]);
    assert.deepEqual(lista.map(n => n.ordem_servico_id), [4]);
    assert.equal(lista[0].cliente, 'Cliente Teste');
});

test('endpoint usa autorização da ordem, filtra OS encerradas e evita expor logs completos', async () => {
    const { modulo, consultas, operadores, modelos } = criarModulo();
    modelos.LogOS.findAll = async (opcoes) => {
        consultas.push(opcoes);
        return [registro(21, 10, 'ORÇAMENTO APROVADO PELO CLIENTE.')];
    };
    let body;
    await modulo.listarNotificacoesOrcamento({}, { json(dados) { body = dados; } });
    assert.equal(body[0].ordem_servico_id, 10);
    assert.equal(body[0].acao, undefined);
    const options = consultas[0];
    assert.equal(options.where.acao[operadores.like], 'ORÇAMENTO APROVADO%');
    assert.deepEqual(options.include[0].where.status[operadores.notIn], ['ENCERRADA', 'CANCELADA']);
    assert.equal(options.include[0].where.status_orcamento, 'APROVADO');
    assert.equal(options.limit, 300);
});
