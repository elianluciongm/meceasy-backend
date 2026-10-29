const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { Cliente, ClienteSessao } = require("../models");

// Credenciais aleatórias por dispositivo, revogáveis individualmente.
// Não armazenar o token puro no banco ou nos logs.
function hashToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}

function tokenPersistente(token) {
    return typeof token === "string" && /^mc_[a-f0-9]{64}$/.test(token);
}

async function criarSessao(clienteId, opcoes = {}) {
    const token = `mc_${crypto.randomBytes(32).toString("hex")}`;
    await ClienteSessao.create({ cliente_id: clienteId, token_hash: hashToken(token) }, opcoes);
    return token;
}

async function autenticarToken(token) {
    if (tokenPersistente(token)) {
        const sessao = await ClienteSessao.findOne({ where: { token_hash: hashToken(token), revogado_em: null } });
        if (!sessao) return null;
        const cliente = await Cliente.findByPk(sessao.cliente_id);
        if (!cliente) return null;
        return { cliente, sessao, legado: false };
    }
    // Permite converter tokens emitidos antes da implantação sem novo código por e-mail.
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.tipo !== "CLIENTE") return null;
        const cliente = await Cliente.findByPk(decoded.id);
        return cliente ? { cliente, sessao: null, legado: true } : null;
    } catch {
        return null;
    }
}

async function revogarSessao(sessao) {
    if (!sessao) return;
    await ClienteSessao.update({ revogado_em: new Date() }, { where: { id: sessao.id, revogado_em: null } });
}

module.exports = { criarSessao, autenticarToken, revogarSessao, tokenPersistente, hashToken };
