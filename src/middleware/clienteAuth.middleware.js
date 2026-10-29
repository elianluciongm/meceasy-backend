const { autenticarToken } = require("../services/clienteSessao.service");

async function autenticarCliente(req, res, next) {
    const cabecalho = req.headers.authorization || "";
    const partes = cabecalho.split(" ");
    if (partes.length !== 2 || partes[0] !== "Bearer" || !partes[1]) {
        return res.status(401).json({ mensagem: "Sessão do cliente não informada." });
    }
    try {
        const identidade = await autenticarToken(partes[1]);
        if (!identidade) return res.status(401).json({ mensagem: "Sessão inválida. Entre novamente." });
        req.cliente = identidade.cliente;
        req.clienteSessao = identidade.sessao;
        req.clienteSessaoLegada = identidade.legado;
        next();
    } catch (error) {
        console.error("[PORTAL] Erro ao consultar sessão:", error.message);
        res.status(503).json({ mensagem: "Não foi possível validar a sessão. Tente novamente." });
    }
}

module.exports = autenticarCliente;
