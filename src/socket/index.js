const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const { Cliente } = require("../models");

let io = null;

function inicializarSocket(httpServer) {
    io = new Server(httpServer, {
        cors: {
            origin: [
                "https://meceasy.com.br",
                "http://localhost:5173",
            ],
            methods: ["GET", "POST"],
        },
    });

    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;

            if (!token) {
                return next(new Error("Token do cliente não informado."));
            }

            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            if (decoded.tipo !== "CLIENTE") {
                return next(new Error("Socket permitido apenas para clientes."));
            }

            const cliente = await Cliente.findByPk(decoded.id);

            if (!cliente) {
                return next(new Error("Cliente não encontrado."));
            }

            socket.cliente = cliente;
            next();
        } catch (error) {
            next(new Error("Token do cliente inválido ou expirado."));
        }
    });

    io.on("connection", (socket) => {
        const sala = `cliente:${socket.cliente.id}`;
        socket.join(sala);

        console.log(`[SOCKET] Cliente ${socket.cliente.id} conectado: ${socket.id}`);

        socket.on("disconnect", (reason) => {
            console.log(`[SOCKET] Cliente ${socket.cliente.id} desconectado: ${reason}`);
        });
    });

    return io;
}

function emitirOrdemAtualizada(ordem) {
    if (!io || !ordem?.cliente_id) return;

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

module.exports = {
    inicializarSocket,
    emitirOrdemAtualizada,
};
