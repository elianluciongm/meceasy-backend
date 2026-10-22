const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const crypto = require("node:crypto");
const path = require("node:path");
const raiz = path.resolve(__dirname, "../src");
const caminhoServico = path.join(raiz, "services/orcamentoLink.service.js");
const caminhoControlador = path.join(raiz, "controllers/orcamentoPublico.controller.js");

// Simula apenas o pacote JWT, permitindo executar estes testes sem banco/servidor.
const fakeJwt = {
    sign(payload, chave, { expiresIn }) {
        const corpo = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + expiresIn })).toString("base64url");
        return corpo + "." + crypto.createHmac("sha256", chave).update(corpo).digest("base64url");
    },
    verify(token, chave) {
        const [corpo, assinatura] = token.split(".");
        if (!corpo || !assinatura || crypto.createHmac("sha256", chave).update(corpo).digest("base64url") !== assinatura) {
            const e = new Error("Invalid token"); e.name = "JsonWebTokenError"; throw e;
        }
        const dados = JSON.parse(Buffer.from(corpo, "base64url").toString());
        if (dados.exp <= Math.floor(Date.now() / 1000)) {
            const e = new Error("Token expired"); e.name = "TokenExpiredError"; throw e;
        }
        return dados;
    },
};

function carregar(arquivo, modulos) {
    const original = Module._load;
    delete require.cache[arquivo];
    Module._load = function(id, parent, main) {
        if (parent?.filename === arquivo && Object.hasOwn(modulos, id)) return modulos[id];
        return original.apply(this, arguments);
    };
    try { return require(arquivo); }
    finally { Module._load = original; }
}

const chaveAnterior = process.env.JWT_SECRET;
process.env.JWT_SECRET = "chave-temporaria-forte-para-testes-1234567";
const tokenService = carregar(caminhoServico, { jsonwebtoken: fakeJwt });
process.env.JWT_SECRET = chaveAnterior;

function preparar() {
    const eventos = [];
    const pecas = [{ id: 19, peca_id: 3, quantidade: 2, valor_unitario: "15.00", peca: { nome: "Pastilha" } }];
    const servicos = [{ id: 25, servico_id: 4, valor_servico: "90.00", servico: { descricao: "Troca" } }];
    const ordem = {
        id: 18, cliente_id: 8, veiculo_id: 5, status: "PENDENTE", status_orcamento: "PENDENTE", valor_total: "120.00",
        async update(dados, { transaction }) { assert.ok(transaction); Object.assign(this, dados); eventos.push("update"); },
    };
    const transaction = { LOCK: { UPDATE: "UPDATE" }, finished: null,
        async commit() { this.finished = "commit"; eventos.push("commit"); },
        async rollback() { this.finished = "rollback"; eventos.push("rollback"); },
    };
    const models = {
        sequelize: { async transaction() { eventos.push("transaction"); return transaction; } },
        OrdemServico: { async findByPk(id, opts = {}) { assert.equal(Number(id), 18); if (opts.lock) eventos.push("lock"); return ordem; } },
        PecaOS: { async findAll() { return pecas; } },
        ServicoOS: { async findAll() { return servicos; } },
        Pecas: {}, Servico: {},
    };
    const service = { ...tokenService };
    const ctrl = carregar(caminhoControlador, {
        "../models": models,
        "../services/ordemServico.service": {
            async registrarLogOS({ acao }) { assert.match(acao, /LINK DE WHATSAPP/); eventos.push("log"); },
            async liberarEstoqueDaOrdem() { eventos.push("liberarEstoque"); },
        },
        "../services/orcamentoLink.service": service,
        "../socket": { emitirOrdemAtualizada() { eventos.push("socket"); } },
        "../services/push.service": { enviarNotificacaoOrcamento: async () => eventos.push("push") },
    });
    const res = () => ({ statusCode: 200, data: null, status(code) { this.statusCode = code; return this; }, set() { return this; }, json(data) { this.data = data; return this; } });
    return { ordem, pecas, servicos, ctrl, eventos, res };
}

// JWT é necessário em runtime; repondo variável de teste apenas durante invocações.
async function comSegredo(fn) {
    const anterior = process.env.JWT_SECRET;
    process.env.JWT_SECRET = "chave-temporaria-forte-para-testes-1234567";
    try { return await fn(); }
    finally { if (anterior === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = anterior; }
}

async function emitirLink(c) {
    const resposta = c.res();
    await c.ctrl.criarLinkOrcamento({ params: { id: "18" } }, resposta);
    assert.equal(resposta.statusCode, 200);
    return resposta.data.token;
}

test("link não exige login na consulta e revela somente itens, quantidades e valores", () => comSegredo(async () => {
    const c = preparar(); const token = await emitirLink(c);
    const resposta = c.res();
    await c.ctrl.consultarOrcamento({ body: { token } }, resposta);
    assert.equal(resposta.statusCode, 200);
    assert.equal(resposta.data.valor_total, "120.00");
    assert.deepEqual(Object.keys(resposta.data.pecas[0]), ["descricao", "quantidade", "valor_unitario", "subtotal"]);
    assert.ok(!JSON.stringify(resposta.data).includes("cliente_id"));
    assert.equal(resposta.data.permite_resposta, true);
}));

test("alterar orçamento invalida o link anterior e impede decisão", () => comSegredo(async () => {
    const c = preparar(); const token = await emitirLink(c);
    c.pecas[0].valor_unitario = "25.00";
    const resposta = c.res();
    await c.ctrl.consultarOrcamento({ body: { token } }, resposta);
    assert.equal(resposta.statusCode, 410);
    const decisao = c.res();
    await c.ctrl.responderOrcamentoPublico({ body: { token, resposta: "APROVADO" } }, decisao);
    assert.equal(decisao.statusCode, 410);
    assert.equal(c.ordem.status_orcamento, "PENDENTE");
    assert.deepEqual(c.eventos, ["transaction", "lock", "rollback"]);
}));

test("aprovação muda OS para andamento e não permite resposta duplicada", () => comSegredo(async () => {
    const c = preparar(); const token = await emitirLink(c);
    const resposta = c.res();
    await c.ctrl.responderOrcamentoPublico({ body: { token, resposta: "APROVADO" } }, resposta);
    assert.equal(resposta.statusCode, 200);
    assert.equal(c.ordem.status, "EM_ANDAMENTO");
    assert.equal(c.ordem.status_orcamento, "APROVADO");
    assert.deepEqual(c.eventos.slice(0, 5), ["transaction", "lock", "update", "log", "commit"]);
    const repetida = c.res();
    await c.ctrl.responderOrcamentoPublico({ body: { token, resposta: "REPROVADO" } }, repetida);
    assert.equal(repetida.statusCode, 409);
    assert.equal(c.ordem.status_orcamento, "APROVADO");
}));

test("recusa cancela OS e libera estoque na mesma transação", () => comSegredo(async () => {
    const c = preparar(); const token = await emitirLink(c);
    const resposta = c.res();
    await c.ctrl.responderOrcamentoPublico({ body: { token, resposta: "REPROVADO" } }, resposta);
    assert.equal(resposta.statusCode, 200);
    assert.equal(c.ordem.status, "CANCELADA");
    assert.deepEqual(c.eventos.slice(0, 6), ["transaction", "lock", "update", "liberarEstoque", "log", "commit"]);
}));

test("token alterado, link expirado e decisão inválida não modificam OS", () => comSegredo(async () => {
    const c = preparar(); const token = await emitirLink(c);
    const invalido = c.res();
    await c.ctrl.consultarOrcamento({ body: { token: token.slice(0,-3)+"abc" } }, invalido);
    assert.equal(invalido.statusCode, 403);
    const vencido = fakeJwt.sign({ tipo: "APROVACAO_ORCAMENTO", os: 18, versao: "a".repeat(64) }, process.env.JWT_SECRET, { expiresIn: -1 });
    const expirado = c.res();
    await c.ctrl.consultarOrcamento({ body: { token: vencido } }, expirado);
    assert.equal(expirado.statusCode, 410);
    const decisao = c.res();
    await c.ctrl.responderOrcamentoPublico({ body: { token, resposta: "OUTRO" } }, decisao);
    assert.equal(decisao.statusCode, 400);
    assert.equal(c.ordem.status, "PENDENTE");
}));

test("link novo é compacto, assinado e mantém a expiração de sete dias", () => comSegredo(async () => {
    const c = preparar();
    const token = await emitirLink(c);
    assert.match(token, /^v1\.[0-9a-z]+\.[0-9a-z]+\.[\w-]{11}\.[\w-]{22}$/);
    assert.ok(token.length < 60, `Token não está curto: ${token.length} caracteres`);
    const dados = tokenService.validarTokenOrcamento(token);
    assert.equal(dados.os, 18);
    assert.equal(dados.modo, "curto");
    assert.ok(dados.exp > Math.floor(Date.now() / 1000) + 6 * 24 * 3600);
    const resumo = tokenService.resumoOrcamento(c.ordem, c.pecas, c.servicos);
    assert.equal(tokenService.confirmarVersaoTokenOrcamento(dados, resumo), tokenService.versaoOrcamento(resumo));
}));

test("assinatura adulterada não revela orçamento nem permite aprovação", () => comSegredo(async () => {
    const c = preparar();
    const token = await emitirLink(c);
    const adulterado = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
    const consulta = c.res();
    await c.ctrl.consultarOrcamento({ body: { token: adulterado } }, consulta);
    assert.equal(consulta.statusCode, 403);
    assert.ok(!consulta.data.pecas);
    const resposta = c.res();
    await c.ctrl.responderOrcamentoPublico({ body: { token: adulterado, resposta: "APROVADO" } }, resposta);
    assert.equal(resposta.statusCode, 403);
    assert.equal(c.ordem.status, "PENDENTE");
}));

test("links JWT antigos permanecem verificáveis durante o prazo original", () => comSegredo(async () => {
    const c = preparar();
    const resumo = tokenService.resumoOrcamento(c.ordem, c.pecas, c.servicos);
    const anterior = fakeJwt.sign({ tipo: "APROVACAO_ORCAMENTO", os: 18, versao: tokenService.versaoOrcamento(resumo) }, process.env.JWT_SECRET, { expiresIn: 3600 });
    const consulta = c.res();
    await c.ctrl.consultarOrcamento({ body: { token: anterior } }, consulta);
    assert.equal(consulta.statusCode, 200);
    assert.equal(consulta.data.valor_total, "120.00");
}));

test('nova revisão invalida link de orçamento anterior mesmo que os itens tenham sido restaurados', () => comSegredo(async () => {
    const c = preparar();
    const resumoOriginal = tokenService.resumoOrcamento(c.ordem, c.pecas, c.servicos);
    const linkAntigo = tokenService.gerarTokenOrcamento(resumoOriginal);
    const resumoNovaRevisao = { ...resumoOriginal, revisao: 130 };
    assert.throws(() => tokenService.confirmarVersaoTokenOrcamento(tokenService.validarTokenOrcamento(linkAntigo), resumoNovaRevisao), /atualizado/);
}));

test('recusa de orçamento adicional preserva OS já em andamento e não libera todo o estoque', () => comSegredo(async () => {
    const c = preparar();
    c.ordem.status = 'EM_ANDAMENTO';
    const token = await emitirLink(c);
    const res = c.res();
    await c.ctrl.responderOrcamentoPublico({ body: { token, resposta: 'REPROVADO' } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(c.ordem.status, 'EM_ANDAMENTO');
    assert.equal(c.ordem.status_orcamento, 'REPROVADO');
    assert.ok(!c.eventos.includes('liberarEstoque'));
}));
