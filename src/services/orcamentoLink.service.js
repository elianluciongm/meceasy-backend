// Links de aprovação sem login: assinatura temporária + versão do orçamento.
// Não há nova tabela; uma alteração nos itens invalida o link anterior.
const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const DURACAO_SEGUNDOS = 7 * 24 * 60 * 60;

function descreverPeca(item) {
    return String(item.peca?.nome || `Peça #${item.peca_id}`).replace(/^\[Compra direta\] /, "");
}
function descreverServico(item) {
    return String(item.servico?.descricao || `Serviço #${item.servico_id}`).replace(/^\[Avulso\] /, "");
}
function preco(valor) {
    return Number(valor || 0).toFixed(2);
}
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
function gerarTokenOrcamento(resumo) {
    return jwt.sign({ tipo: "APROVACAO_ORCAMENTO", os: resumo.id, versao: versaoOrcamento(resumo) }, chave(), {
        expiresIn: DURACAO_SEGUNDOS,
        algorithm: "HS256",
    });
}
function validarTokenOrcamento(token) {
    if (typeof token !== "string" || token.length > 2048 || !/^[\w.-]+$/.test(token)) {
        const erro = new Error("Link inválido."); erro.status = 400; throw erro;
    }
    try {
        const payload = jwt.verify(token, chave(), { algorithms: ["HS256"] });
        if (payload.tipo !== "APROVACAO_ORCAMENTO" || !Number.isSafeInteger(payload.os) || payload.os < 1 || !/^[a-f0-9]{64}$/.test(payload.versao)) {
            throw new Error("Dados inválidos");
        }
        return payload;
    } catch (erro) {
        if (erro.status) throw erro;
        const expirado = erro.name === "TokenExpiredError";
        const excecao = new Error(expirado ? "Este link expirou. Solicite outro orçamento à oficina." : "Este link de orçamento não é válido.");
        excecao.status = expirado ? 410 : 403;
        throw excecao;
    }
}
module.exports = { resumoOrcamento, versaoOrcamento, gerarTokenOrcamento, validarTokenOrcamento, DURACAO_SEGUNDOS };
