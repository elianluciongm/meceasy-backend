const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const { Usuario } = require("../models");
const { autenticarToken, hashToken, tokenPersistente } = require("../services/clienteSessao.service");

const PERFIS_INTERNOS = new Set(["ADMINISTRADOR", "GERENTE", "MECANICO"]);
const SALA_INTERNA = "usuarios:internos";
let io = null;

function erroSessao(mensagem) {
    const erro = new Error(mensagem);
    erro.data = { code: "SESSAO_INVALIDA" };
    return erro;
}

// Reaproveita a mesma assinatura JWT da API, mas mantém os canais separados.
async function autenticarConexao(socket, next) {
    const token = socket.handshake.auth?.token;
    if (!token) return next(erroSessao("Token não informado."));
    try {
        if (tokenPersistente(token)) {
            const identidade = await autenticarToken(token);
            if (!identidade) return next(erroSessao("Sessão do cliente inválida."));
            socket.data.identidade = { tipo: "CLIENTE", id: identidade.cliente.id };
            socket.data.clienteTokenHash = hashToken(token);
            return next();
        }
        let decoded;
        try { decoded = jwt.verify(token, process.env.JWT_SECRET); }
        catch { return next(erroSessao("Token inválido ou expirado.")); }
        if (decoded.tipo === "CLIENTE") {
            const identidade = await autenticarToken(token);
            if (!identidade) return next(erroSessao("Cliente não encontrado."));
            socket.data.identidade = { tipo: "CLIENTE", id: identidade.cliente.id };
            return next();
        }

        if (decoded.tipo || !PERFIS_INTERNOS.has(decoded.perfil)) {
            return next(erroSessao("Perfil não autorizado para o canal interno."));
        }
        const usuario = await Usuario.findByPk(decoded.id);
        if (!usuario || usuario.perfil !== decoded.perfil || !PERFIS_INTERNOS.has(usuario.perfil)) {
            return next(erroSessao("Usuário interno não autorizado."));
        }
        socket.data.identidade = { tipo: "INTERNO", id: usuario.id };
        return next();
    } catch (error) {
        if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
            return next(erroSessao("Token inválido ou expirado."));
        }
        console.error("[SOCKET] Falha temporária na autenticação:", error.message);
        return next(new Error("Não foi possível autenticar o canal em tempo real. Tente novamente."));
    }
}

function desconectarSessaoCliente(token) {
    if (!io || !tokenPersistente(token)) return;
    const hash = hashToken(token);
    for (const socket of io.sockets.sockets.values()) {
        if (socket.data.clienteTokenHash === hash) socket.disconnect(true);
    }
}

function inicializarSocket(httpServer) {
    io = new Server(httpServer, {
        cors: {
            origin: ["https://meceasy.com.br", "http://localhost:5173"],
            methods: ["GET", "POST"],
        },
    });
    io.use(autenticarConexao);

    io.on("connection", (socket) => {
        const { tipo, id } = socket.data.identidade;
        const sala = tipo === "CLIENTE" ? `cliente:${id}` : SALA_INTERNA;
        socket.join(sala);
        console.log(`[SOCKET] ${tipo} ${id} conectado: ${socket.id}`);
        socket.on("disconnect", (reason) => {
            console.log(`[SOCKET] ${tipo} ${id} desconectado: ${reason}`);
        });
        // Nenhum evento de cliente pode escolher a sala ou transmitir dados a outros usuários.
    });
    return io;
}

// O painel recebe somente um aviso para buscar novamente os dados pela API,
// respeitando o middleware de permissões e evitando propagar CPF/e-mail pelo socket.
function emitirDadosAlterados(recurso, acao, id) {
    if (!io) return;
    io.to(SALA_INTERNA).emit("dados:alterados", { recurso, acao, id });
}

function emitirOrdemAtualizada(ordem) {
    if (!ordem?.id) return;
    if (io && ordem.cliente_id) {
        io.to(`cliente:${ordem.cliente_id}`).emit("ordem:atualizada", {
            id: ordem.id,
            cliente_id: ordem.cliente_id,
            status: ordem.status,
            status_orcamento: ordem.status_orcamento,
            motivo_cancelamento: ordem.motivo_cancelamento,
            data_conclusao: ordem.data_conclusao,
            updated_at: ordem.updated_at,
        });
    }
    emitirDadosAlterados("ordens-servico", "atualizada", ordem.id);
}

function emitirOrdemCriada(ordem) {
    if (!ordem?.id) return;
    if (io && ordem.cliente_id) {
        io.to(`cliente:${ordem.cliente_id}`).emit("ordem:criada", { id: ordem.id });
    }
    emitirDadosAlterados("ordens-servico", "criada", ordem.id);
}

function emitirOrdemExcluida(ordem) {
    if (!ordem?.id) return;
    if (io && ordem.cliente_id) {
        io.to(`cliente:${ordem.cliente_id}`).emit("ordem:removida", { id: ordem.id });
    }
    emitirDadosAlterados("ordens-servico", "excluida", ordem.id);
}

module.exports = { inicializarSocket, emitirDadosAlterados, emitirOrdemAtualizada, emitirOrdemCriada, emitirOrdemExcluida, desconectarSessaoCliente };
