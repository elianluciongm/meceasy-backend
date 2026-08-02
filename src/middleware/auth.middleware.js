const jwt = require("jsonwebtoken");

function autenticar(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                mensagem: "Token não informado.",
            });
        }

        const partes = authHeader.split(" ");

        if (partes.length !== 2) {
            return res.status(401).json({
                mensagem: "Token inválido.",
            });
        }

        const [tipo, token] = partes;

        if (tipo !== "Bearer") {
            return res.status(401).json({
                mensagem: "Formato do token inválido.",
            });
        }

        const usuarioDecodificado = jwt.verify(token, process.env.JWT_SECRET);

        req.usuario = usuarioDecodificado;

        return next();
    } catch (error) {
        return res.status(401).json({
            mensagem: "Token inválido ou expirado.",
        });
    }
}

module.exports = autenticar;