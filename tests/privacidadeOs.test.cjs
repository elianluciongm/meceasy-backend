const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function mockRequire(arquivo, dependencias) {
    const original = Module._load;
    const caminho = path.resolve(__dirname, arquivo);
    delete require.cache[caminho];
    Module._load = function (id, parent, main) {
        if (parent?.filename === caminho && Object.hasOwn(dependencias, id)) return dependencias[id];
        return original.apply(this, arguments);
    };
    try { return require(caminho); } finally { Module._load = original; }
}
function resposta() {
    return { statusCode: 200, body: null, status(statusCode) { this.statusCode = statusCode; return this; }, json(body) { this.body = body; return this; } };
}
function moduloPortal(ordem, eventos = []) {
    const transacao = { LOCK: { UPDATE: true }, async commit() { eventos.push('commit'); }, async rollback() { eventos.push('rollback'); } };
    const models = {
        sequelize: { transaction: async () => transacao },
        VeiculoCliente: { findAll: async () => [{ veiculo: { id: 7, modelo: 'Gol' } }] },
        OrdemServico: {
            findAll: async () => [ordem],
            findOne: async () => ({ ...ordem, async update(values) { Object.assign(this, values); eventos.push('update'); } }),
        },
    };
    const controller = mockRequire('../src/controllers/clientePortal.controller.js', {
        '../services/acessoArquivos.service': { serializarFoto: (foto) => ({ ...foto, tratada: true }) },
        jsonwebtoken: { sign: () => 'token' },
        bcrypt: {},
        '../models': models,
        '../services/ordemServico.service': {
            registrarLogOS: async () => eventos.push('log'),
            liberarEstoqueDaOrdem: async () => eventos.push('restore'),
        },
        '../services/email.service': {},
        '../socket': { emitirOrdemAtualizada: () => eventos.push('socket') },
        '../services/clienteSessao.service': { criarSessao: async () => 'mc_token', revogarSessao: async () => {} },
        '../services/push.service': {
            enviarNotificacaoOrcamento: async () => eventos.push('push'),
        },
    });
    return { controller, eventos };
}
function ordemFake(status) {
    const dados = {
        id: 8, cliente_id: 3, status, status_orcamento: 'PENDENTE',
        solicitado: 'Barulho no motor', observacoes: 'DIAGNOSTICO PRIVADO DA OFICINA',
        conclusao: 'CONCLUSAO EM RASCUNHO', logs: [{ acao: 'DIAGNOSTICO PRIVADO DA OFICINA' }],
        fotos_vistoria: [{ id: 1, caminho_arquivo: '/a' }],
        observacao_cliente: 'MENSAGEM ANTIGA DO CLIENTE',
        motivo_cancelamento: 'Orçamento recusado: MENSAGEM ANTIGA DO CLIENTE',
    };
    return { ...dados, toJSON() { return { id: this.id, cliente_id: this.cliente_id, status: this.status, status_orcamento: this.status_orcamento, solicitado: this.solicitado, observacoes: this.observacoes, conclusao: this.conclusao, logs: this.logs, fotos_vistoria: this.fotos_vistoria, observacao_cliente: this.observacao_cliente, motivo_cancelamento: this.motivo_cancelamento }; } };
}
test('portal do cliente: omite anotações internas e rascunhos em qualquer etapa antes de concluir', async () => {
    for (const status of ['PENDENTE', 'ABERTA', 'EM_ANDAMENTO', 'CANCELADA']) {
        const { controller } = moduloPortal(ordemFake(status));
        const os = controller.serializarOrdemParaCliente(ordemFake(status));
        assert.equal(os.observacoes, undefined);
        assert.equal(os.observacao_cliente, undefined);
        assert.equal(os.motivo_cancelamento, undefined);
        assert.equal(os.logs, undefined);
        assert.equal(os.conclusao, null);
        assert.equal(os.solicitado, 'Barulho no motor');
        assert.equal(os.fotos_vistoria, undefined);
    }
});

test('portal do cliente: mostra a conclusão apenas a partir de CONCLUIDA', async () => {
    for (const status of ['CONCLUIDA', 'ENCERRADA']) {
        const { controller } = moduloPortal(ordemFake(status));
        const os = controller.serializarOrdemParaCliente(ordemFake(status));
        assert.equal(os.conclusao, 'CONCLUSAO EM RASCUNHO');
        assert.equal(os.observacoes, undefined);
    }
});

test('GET minha-area retorna somente dados públicos de OS', async () => {
    const { controller } = moduloPortal(ordemFake('EM_ANDAMENTO'));
    const res = resposta();
    await controller.minhaAreaCliente({ cliente: { id: 3, nome: 'Cliente' } }, res);
    assert.equal(res.statusCode, 200);
    const os = res.body.ordens[0];
    assert.equal(os.conclusao, null);
    assert.equal(os.observacoes, undefined);
    assert.equal(os.logs, undefined);
    assert.equal(os.fotos_vistoria, undefined);
    assert.equal(os.observacao_cliente, undefined);
    assert.equal(os.motivo_cancelamento, undefined);
    assert.equal(os.solicitado, 'Barulho no motor');
});

test('resposta de aprovação digital também não devolve diagnóstico interno', async () => {
    const eventos = [];
    const { controller } = moduloPortal(ordemFake('PENDENTE'), eventos);
    const res = resposta();
    await controller.responderOrcamento({ cliente: { id: 3 }, params: { id: 8 }, body: { status_orcamento: 'APROVADO' } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ordem.status, 'EM_ANDAMENTO');
    assert.equal(res.body.ordem.observacoes, undefined);
    assert.equal(res.body.ordem.conclusao, null);
    assert.ok(eventos.indexOf('commit') < eventos.indexOf('socket'));
});


test('resposta do cliente ignora mensagem avulsa e registra somente a decisão', async () => {
    const eventos = [];
    const { controller } = moduloPortal(ordemFake('PENDENTE'), eventos);
    const res = resposta();
    await controller.responderOrcamento({
        cliente: { id: 3 }, params: { id: 8 },
        body: { status_orcamento: 'REPROVADO', observacao_cliente: 'Não deve mais ser enviada' },
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ordem.observacao_cliente, undefined);
    assert.equal(res.body.ordem.motivo_cancelamento, undefined);
    assert.equal(res.body.ordem.status, 'CANCELADA');
    assert.ok(eventos.includes('restore'));
});

function moduloAtualizarOrdem(status = 'EM_ANDAMENTO') {
    const eventos = [];
    const os = {
        id: 10, status, status_orcamento: 'APROVADO',
        solicitado: 'Revisar', conclusao: null, observacoes: null, data_conclusao: null,
        motivo_cancelamento: null,
        toJSON() { return { ...this }; },
        async update(dados) { Object.assign(this, dados); eventos.push('update'); },
    };
    const transacao = { LOCK: { UPDATE: true }, async commit() { eventos.push('commit'); }, async rollback() { eventos.push('rollback'); } };
    const models = {
        sequelize: { transaction: async () => transacao },
        OrdemServico: { findByPk: async () => os },
    };
    const controller = mockRequire('../src/controllers/ordemServico.controller.js', {
        './pdf.controller': { persistirPdfOrdemServico: async () => {} },
        '../models': models,
        '../services/ordemServico.service': {
            registrarLogOS: async () => eventos.push('log'),
            sincronizarPecas: async () => {}, sincronizarServicos: async () => {},
            recalcularValorTotal: async () => 0,
            ajustarEstoque: async () => {}, liberarEstoqueDaOrdem: async () => {},
        },
        '../socket': { emitirOrdemAtualizada: () => eventos.push('socket') },
        '../services/clienteSessao.service': { criarSessao: async () => 'mc_token', revogarSessao: async () => {} },
        '../services/push.service': { enviarNotificacaoStatusOS: async () => {}, enviarNotificacaoOrcamento: async () => {} },
    });
    return { controller, os, eventos };
}
test('funcionário pode salvar conclusão como rascunho sem alterar status ou data de conclusão', async () => {
    const { controller, os, eventos } = moduloAtualizarOrdem('EM_ANDAMENTO');
    const res = resposta();
    await controller.atualizarOrdemServico({ params: { id: 10 }, usuario: { id: 4, nome: 'Funcionário' }, body: { conclusao: '  Peças instaladas; testar novamente. ' } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(os.conclusao, 'Peças instaladas; testar novamente.');
    assert.equal(os.status, 'EM_ANDAMENTO');
    assert.equal(os.data_conclusao, null);
    assert.deepEqual(eventos.slice(-2), ['commit', 'socket']);
});

test('PDF compartilhável não escreve anotações internas nem conclusão em rascunho', async () => {
    const { EventEmitter } = require('node:events');
    class PdfFalso extends EventEmitter {
        constructor() { super(); this.textos = []; this.y = 0; }
        rect() { return this; } fill() { return this; } font() { return this; }
        fontSize() { return this; } fillColor() { return this; }
        moveTo() { return this; } lineTo() { return this; } strokeColor() { return this; }
        lineWidth() { return this; } stroke() { return this; } roundedRect() { return this; }
        text(valor) { this.textos.push(String(valor)); this.y += 14; return this; }
        bufferedPageRange() { return { start: 0, count: 1 }; }
        switchToPage() { return this; } addPage() { this.y = 0; return this; }
        end() { this.emit('data', Buffer.from(this.textos.join('\n'))); this.emit('end'); }
    }
    const documento = { id: 8, status: 'EM_ANDAMENTO', status_orcamento: 'APROVADO',
        solicitado: 'Revisão do freio', observacoes: 'INTERNO: falha mecânica',
        conclusao: 'RASCUNHO AINDA NÃO PUBLICADO',
        data_criacao: new Date('2026-10-12T10:00:00Z'),
        updated_at: new Date('2026-10-12T10:01:00Z'),
        cliente: { nome: 'Teste' }, veiculo: { placa: 'AAA0000' },
        pecas_os: [], servicos_os: [], logs: [], valor_total: 0,
    };
    const controller = mockRequire('../src/controllers/pdf.controller.js', {
        pdfkit: PdfFalso,
        '../models': { OrdemServico: { findByPk: async () => documento } },
        '../services/arquivo.service': { caminhoPdf: () => '/nao-existe/documento-antigo.pdf', salvarAtomicamente: async () => {} },
        '../services/acessoArquivos.service': { verificarPdf: () => ({ ordemId: 8, versao: String(documento.updated_at.getTime()) }) },
    });
    const andamento = (await controller.gerarPdfBuffer(documento)).toString();
    assert.match(andamento, /Revisão do freio/);
    assert.doesNotMatch(andamento, /INTERNO: falha mecânica/);
    assert.doesNotMatch(andamento, /RASCUNHO AINDA NÃO PUBLICADO/);
    documento.status = 'CONCLUIDA';
    const final = (await controller.gerarPdfBuffer(documento)).toString();
    assert.match(final, /RASCUNHO AINDA NÃO PUBLICADO/);
    assert.doesNotMatch(final, /INTERNO: falha mecânica/);
    const res = { headers: null, payload: null, set(headers) { this.headers = headers; return this; }, send(pdf) { this.payload = pdf; return this; }, status(c) { this.statusCode = c; return this; }, json(dados) { this.body = dados; return this; } };
    await controller.abrirPdfCompartilhado({ params: { token: 'legado-antigo' } }, res);
    assert.ok(res.payload instanceof Buffer, 'Link antigo deve regenerar PDF sanitizado, não enviar arquivo legado.');
    assert.doesNotMatch(res.payload.toString(), /INTERNO: falha mecânica/);
});

test('portal não envia observações internas, CPF em objetos desnecessários nem dados de estoque nos itens', () => {
    const { controller } = moduloPortal(ordemFake('CONCLUIDA'));
    const fake = ordemFake('CONCLUIDA');
    fake.toJSON = () => ({
        ...fake,
        cliente: { cpf_cnpj: '99999999999', codigo_verificacao_hash: 'hash privado' },
        usuario: { senha: 'segredo' },
        veiculo: { id: 8, placa: 'ABC1234', modelo: 'Uno', observacoes: 'OBS INTERNA' },
        pecas_os: [{ id: 1, valor_unitario: 40, quantidade: 1, saldo_estoque: 10, peca: { nome: 'Filtro', preco_custo: 9 } }],
        servicos_os: [{ id: 2, valor_servico: 50, servico: { descricao: 'Troca', custo: 20 } }],
    });
    const serializado = controller.serializarOrdemParaCliente(fake);
    assert.equal(serializado.veiculo.observacoes, undefined);
    assert.equal(serializado.pecas_os[0].saldo_estoque, undefined);
    assert.equal(serializado.pecas_os[0].peca.preco_custo, undefined);
    assert.equal(serializado.cliente, undefined);
    assert.equal(serializado.usuario, undefined);
    assert.equal(serializado.pecas_os[0].peca.nome, 'Filtro');
    assert.equal(serializado.servicos_os[0].servico.descricao, 'Troca');
});

test('sessão do portal é persistente após conferir o código, mantendo OTP de uso único', async () => {
    const cliente = {
        id: 3, nome: 'Cliente', cpf_cnpj: '12345678900',
        codigo_verificacao_hash: 'hash', codigo_verificacao_expira_em: new Date(Date.now() + 60000),
        codigo_verificacao_tentativas: 0,
        async update(valores) { Object.assign(this, valores); },
    };
    const eventos = [];
    const transacao = {
        finished: null,
        async commit() { eventos.push('commit'); this.finished = 'commit'; },
        async rollback() { eventos.push('rollback'); this.finished = 'rollback'; },
    };
    const controller = mockRequire('../src/controllers/clientePortal.controller.js', {
        '../services/acessoArquivos.service': { serializarFoto: (foto) => foto },
        bcrypt: { compare: async () => true },
        '../models': { sequelize: { transaction: async () => transacao }, Cliente: { findAll: async () => [cliente] } },
        '../services/ordemServico.service': {}, '../services/email.service': {},
        '../socket': {}, '../services/push.service': {},
        '../services/clienteSessao.service': {
            criarSessao: async (_id, opcoes) => {
                assert.equal(opcoes.transaction, transacao);
                eventos.push('criarSessao');
                return 'mc_token';
            },
            revogarSessao: async () => {},
        },
    });
    const res = resposta();
    await controller.verificarCodigoCliente({ body: { cpf_cnpj: cliente.cpf_cnpj, codigo: '123456' } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.token, 'mc_token');
    assert.equal(cliente.codigo_verificacao_hash, null);
    assert.deepEqual(eventos, ['criarSessao', 'commit']);
});

test('falha ao criar sessão persistente não consome o código de acesso válido', async () => {
    const cliente = {
        id: 7, cpf_cnpj: '12345678900', codigo_verificacao_hash: 'hash-valido',
        codigo_verificacao_expira_em: new Date(Date.now() + 60000),
        codigo_verificacao_tentativas: 0,
        async update(dados) { Object.assign(this, dados); },
    };
    const eventos = [];
    const transacao = {
        finished: null,
        async commit() { eventos.push('commit'); this.finished = 'commit'; },
        async rollback() { eventos.push('rollback'); this.finished = 'rollback'; },
    };
    const controller = mockRequire('../src/controllers/clientePortal.controller.js', {
        bcrypt: { compare: async () => true },
        '../models': { sequelize: { transaction: async () => transacao }, Cliente: { findAll: async () => [cliente] } },
        '../services/ordemServico.service': {}, '../services/email.service': {},
        '../socket': {}, '../services/push.service': {},
        '../services/clienteSessao.service': {
            criarSessao: async () => { throw Object.assign(new Error('relation does not exist'), { parent: { code: '42P01' } }); },
        },
    });
    const res = resposta();
    await controller.verificarCodigoCliente({ body: { cpf_cnpj: cliente.cpf_cnpj, codigo: '123456' } }, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.erro, undefined); // não divulgar mensagens internas do PostgreSQL
    assert.equal(cliente.codigo_verificacao_hash, 'hash-valido');
    assert.equal(cliente.codigo_verificacao_tentativas, 0);
    assert.deepEqual(eventos, ['rollback']);
});

test('falha na invalidação do código também reverte a sessão recém-criada', async () => {
    const cliente = {
        id: 7, cpf_cnpj: '12345678900', codigo_verificacao_hash: 'hash-valido',
        codigo_verificacao_expira_em: new Date(Date.now() + 60000),
        codigo_verificacao_tentativas: 0,
        async update() { throw new Error('banco indisponível'); },
    };
    const eventos = [];
    const transacao = {
        finished: null,
        async commit() { eventos.push('commit'); this.finished = 'commit'; },
        async rollback() { eventos.push('rollback'); this.finished = 'rollback'; },
    };
    const controller = mockRequire('../src/controllers/clientePortal.controller.js', {
        bcrypt: { compare: async () => true },
        '../models': { sequelize: { transaction: async () => transacao }, Cliente: { findAll: async () => [cliente] } },
        '../services/ordemServico.service': {}, '../services/email.service': {},
        '../socket': {}, '../services/push.service': {},
        '../services/clienteSessao.service': { criarSessao: async () => { eventos.push('criarSessao'); return 'mc_token'; } },
    });
    const res = resposta();
    await controller.verificarCodigoCliente({ body: { cpf_cnpj: cliente.cpf_cnpj, codigo: '123456' } }, res);
    assert.equal(res.statusCode, 503);
    assert.equal(cliente.codigo_verificacao_hash, 'hash-valido');
    assert.deepEqual(eventos, ['criarSessao', 'rollback']);
});

test('portal mostra somente nomes de peças e serviços, sem identificadores internos', () => {
    const { controller } = moduloPortal(ordemFake('EM_ANDAMENTO'));
    const ordem = {
        status: 'EM_ANDAMENTO', status_orcamento: 'PENDENTE',
        pecas_os: [{ id: 1, quantidade: '3.500', valor_unitario: 50, peca: { nome: '[Compra direta] ÓLEO 5W30' } }],
        servicos_os: [{ id: 2, valor_servico: 80, servico: { descricao: '[Avulso] Troca de óleo' } }],
    };
    const dados = controller.serializarOrdemParaCliente(ordem);
    assert.equal(dados.pecas_os[0].peca.nome, 'ÓLEO 5W30');
    assert.equal(dados.servicos_os[0].servico.descricao, 'Troca de óleo');
    assert.equal(dados.pecas_os[0].quantidade, '3.500');
});
