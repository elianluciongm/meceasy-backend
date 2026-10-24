const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { Op, fn, col, where } = require("sequelize");

const { Usuario } = require("../models");

async function login(req, res) {
    try {
        const { usuario, senha } = req.body;

        if (!usuario || !senha) {
            return res.status(400).json({
                mensagem: "Usuário e senha são obrigatórios.",
            });
        }

        const loginNormalizado = String(usuario).trim().toLowerCase();

        const usuarioEncontrado = await Usuario.findOne({
            where: where(fn("LOWER", col("usuario")), {
                [Op.eq]: loginNormalizado,
            }),
        });

        if (!usuarioEncontrado) {
            return res.status(401).json({
                mensagem: "Usuário ou senha inválidos.",
            });
        }

        const senhaValida = await bcrypt.compare(senha, usuarioEncontrado.senha);

        if (!senhaValida) {
            return res.status(401).json({
                mensagem: "Usuário ou senha inválidos.",
            });
        }

        const token = jwt.sign(
            {
                id: usuarioEncontrado.id,
                nome: usuarioEncontrado.nome,
                usuario: usuarioEncontrado.usuario,
                perfil: usuarioEncontrado.perfil,
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "8h",
            }
        );

        return res.status(200).json({
            mensagem: "Login realizado com sucesso.",
            token,
            usuario: {
                id: usuarioEncontrado.id,
                nome: usuarioEncontrado.nome,
                usuario: usuarioEncontrado.usuario,
                perfil: usuarioEncontrado.perfil,
            },
        });
    } catch (error) {
        // Nunca registra credenciais ou hashes. O detalhe fica apenas no servidor.
        console.error("[AUTH] Falha ao autenticar usuário:", error.name, error.message);
        return res.status(500).json({ mensagem: "Não foi possível autenticar neste momento." });
    }
}

module.exports = {
    login,
};
