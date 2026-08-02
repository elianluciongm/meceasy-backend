const jwt = require("jsonwebtoken");
const { Cliente } = require("../models");

async function autenticarCliente(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                mensagem: "Token não informado.",
            });
        }

        const [, token] = authHeader.split(" ");

        if (!token) {
            return res.status(401).json({
                mensagem: "Token inválido.",
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.tipo !== "CLIENTE") {
            return res.status(403).json({
                mensagem: "Acesso permitido apenas para clientes.",
            });
        }

        const cliente = await Cliente.findByPk(decoded.id);

        if (!cliente) {
            return res.status(404).json({
                mensagem: "Cliente não encontrado.",
            });
        }

        req.cliente = cliente;

        next();
    } catch (error) {
        return res.status(401).json({
            mensagem: "Token inválido ou expirado.",
        });
    }
}

module.exports = autenticarCliente;