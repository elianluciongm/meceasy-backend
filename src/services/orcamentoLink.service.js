// Link de aprovação sem login, sem tabela nova: expiração, versão do conteúdo e HMAC.
// Tokens JWT emitidos anteriormente continuam válidos até o vencimento.
const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");

const DURACAO_SEGUNDOS = 7 * 24 * 60 * 60;
const MARCADOR = "v1";

function descreverPeca(item) {
    return String(item.peca?.nome || `Peça #${item.peca_id}`).replace(/^\[Compra direta\] /, "");
}
function descreverServico(item) {
    return String(item.servico?.descricao || `Serviço #${item.servico_id}`).replace(/^\[Avulso\] /, "");
}
function preco(valor) { return Number(valor || 0).toFixed(2); }
function resumoOrcamento(ordem, pecas = [], servicos = []) {
    const listaPecas = pecas.map(item => ({
        id: Number(item.id), descricao: descreverPeca(item), quantidade: Number(item.quantidade),
        valor_unitario: preco(item.valor_unitario), subtotal: preco(Number(item.quantidade) * Number(item.valor_unitario)),
    })).sort((a, b) => a.id - b.id);
    const listaServicos = servicos.map(item => ({
        id: Number(item.id), descricao: descreverServico(item), valor: preco(item.valor_servico),
    })).sort((a, b) => a.id - b.id);
    return {
        id: Number(ordem.id), cliente_id: Number(ordem.cliente_id), veiculo_id: Number(ordem.veiculo_id),
        pecas: listaPecas, servicos: listaServicos, valor_total: preco(ordem.valor_total),
    };
}
function versaoOrcamento(resumo) {
    return crypto.createHash("sha256").update(JSON.stringify(resumo)).digest("hex");
}
function chave() {
    const segredo = process.env.ORCAMENTO_LINK_SECRET || process.env.JWT_SECRET;
    if (!segredo || segredo.length < 24) throw new Error("Configure JWT_SECRET ou ORCAMENTO_LINK_SECRET com uma chave forte na VPS.");
    return segredo;
}
function assinatura(base, versao) {
    // A assinatura cobre o hash COMPLETO do orçamento, não apenas o indicador abreviado no link.
    return crypto.createHmac("sha256", chave()).update(`orcamento:${base}:${versao}`).digest().subarray(0, 16).toString("base64url");
}
function indicadorVersao(versao) {
    return Buffer.from(versao.slice(0, 16), "hex").toString("base64url");
}
function gerarTokenOrcamento(resumo) {
    const exp = Math.floor(Date.now() / 1000) + DURACAO_SEGUNDOS;
    const versao = versaoOrcamento(resumo);
    const base = `${MARCADOR}.${resumo.id.toString(36)}.${exp.toString(36)}.${indicadorVersao(versao)}`;
    return `${base}.${assinatura(base, versao)}`;
}
function erroLink(mensagem, status) {
    const erro = new Error(mensagem); erro.status = status; return erro;
}
function validarTokenOrcamento(token) {
    if (typeof token !== "string" || token.length > 2048 || !/^[\w.-]+$/.test(token)) {
        throw erroLink("Link inválido.", 400);
    }
    if (token.startsWith(`${MARCADOR}.`)) {
        const partes = token.split(".");
        if (partes.length !== 5 || !/^[1-9a-z][0-9a-z]*$/.test(partes[1]) || !/^[0-9a-z]+$/.test(partes[2]) || !/^[A-Za-z0-9_-]{11}$/.test(partes[3]) || !/^[A-Za-z0-9_-]{22}$/.test(partes[4])) {
            throw erroLink("Link de orçamento inválido.", 403);
        }
        const os = parseInt(partes[1], 36);
        const exp = parseInt(partes[2], 36);
        if (!Number.isSafeInteger(os) || os < 1 || !Number.isSafeInteger(exp) || exp < 1 || os.toString(36) !== partes[1] || exp.toString(36) !== partes[2]) {
            throw erroLink("Link de orçamento inválido.", 403);
        }
        if (exp <= Math.floor(Date.now() / 1000)) throw erroLink("Este link expirou. Solicite outro orçamento à oficina.", 410);
        // Evita aceitar tokens com validade arbitrariamente longa, ainda que assinados por chaves antigas.
        if (exp > Math.floor(Date.now() / 1000) + DURACAO_SEGUNDOS + 60) throw erroLink("Link de orçamento inválido.", 403);
        return { tipo: "APROVACAO_ORCAMENTO", os, exp, modo: "curto", indicador: partes[3], assinatura: partes[4], base: partes.slice(0, 4).join(".") };
    }
    try {
        const payload = jwt.verify(token, chave(), { algorithms: ["HS256"] });
        if (payload.tipo !== "APROVACAO_ORCAMENTO" || !Number.isSafeInteger(payload.os) || payload.os < 1 || !/^[a-f0-9]{64}$/.test(payload.versao)) {
            throw new Error("Dados inválidos");
        }
        return payload;
    } catch (erro) {
        const expirado = erro.name === "TokenExpiredError";
        throw erroLink(expirado ? "Este link expirou. Solicite outro orçamento à oficina." : "Este link de orçamento não é válido.", expirado ? 410 : 403);
    }
}
function confirmarVersaoTokenOrcamento(dados, resumo) {
    const versao = versaoOrcamento(resumo);
    if (dados.modo === "curto") {
        if (dados.indicador !== indicadorVersao(versao)) throw erroLink("O orçamento foi atualizado. Peça à oficina um novo link.", 410);
        const esperado = Buffer.from(assinatura(dados.base, versao), "base64url");
        const recebido = Buffer.from(dados.assinatura, "base64url");
        // base64url aceita variações no último caractere que decodificam os mesmos bytes.
        // Exigir codificação canônica evita tokens visualmente adulterados serem aceitos.
        if (recebido.toString("base64url") !== dados.assinatura ||
            esperado.length !== recebido.length || !crypto.timingSafeEqual(esperado, recebido)) {
            throw erroLink("Este link de orçamento não é válido.", 403);
        }
    } else if (dados.versao !== versao) {
        throw erroLink("O orçamento foi atualizado. Peça à oficina um novo link.", 410);
    }
    return versao;
}
module.exports = { resumoOrcamento, versaoOrcamento, gerarTokenOrcamento, validarTokenOrcamento, confirmarVersaoTokenOrcamento, DURACAO_SEGUNDOS };
