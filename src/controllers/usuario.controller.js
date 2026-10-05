const bcrypt = require("bcrypt");
const { Op, fn, col, where } = require("sequelize");
const { Usuario, OrdemServico } = require("../models");
const { emitirDadosAlterados } = require("../socket");

const PERFIS_VALIDOS = ["ADMINISTRADOR", "GERENTE", "MECANICO"];

async function listarUsuarios(req, res) {
    try {
        const usuarios = await Usuario.findAll({
            attributes: { exclude: ["senha"] },
            order: [["id", "ASC"]],
        });

        return res.status(200).json(usuarios);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao listar usuários.",
            erro: error.message,
        });
    }
}

async function buscarUsuarioPorId(req, res) {
    try {
        const { id } = req.params;

        const usuario = await Usuario.findByPk(id, {
            attributes: { exclude: ["senha"] },
        });

        if (!usuario) {
            return res.status(404).json({
                mensagem: "Usuário não encontrado.",
            });
        }

        return res.status(200).json(usuario);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao buscar usuário.",
            erro: error.message,
        });
    }
}

async function criarUsuario(req, res) {
    try {
        const { nome, usuario, senha, perfil } = req.body;

        if (!nome || !usuario || !senha || !perfil) {
            return res.status(400).json({
                mensagem: "Nome, usuário, senha e perfil são obrigatórios.",
            });
        }

        if (!PERFIS_VALIDOS.includes(perfil)) {
            return res.status(400).json({
                mensagem: "Perfil inválido. Utilize ADMINISTRADOR, GERENTE ou MECANICO.",
            });
        }

        const loginNormalizado = String(usuario).trim();
        const usuarioExistente = await Usuario.findOne({
            where: where(fn("LOWER", col("usuario")), {
                [Op.eq]: loginNormalizado.toLowerCase(),
            }),
        });

        if (usuarioExistente) {
            return res.status(400).json({
                mensagem: "Já existe um usuário cadastrado com este login.",
            });
        }

        const senhaCriptografada = await bcrypt.hash(senha, 10);

        const novoUsuario = await Usuario.create({
            nome,
            usuario: loginNormalizado,
            senha: senhaCriptografada,
            perfil,
        });

        const usuarioSemSenha = {
            id: novoUsuario.id,
            nome: novoUsuario.nome,
            usuario: novoUsuario.usuario,
            perfil: novoUsuario.perfil,
            created_at: novoUsuario.created_at,
            updated_at: novoUsuario.updated_at,
        };

        emitirDadosAlterados("usuarios", "criado", novoUsuario.id);
        return res.status(201).json({
            mensagem: "Usuário cadastrado com sucesso.",
            usuario: usuarioSemSenha,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao criar usuário.",
            erro: error.message,
        });
    }
}

async function atualizarUsuario(req, res) {
    try {
        const { id } = req.params;
        const { nome, usuario, senha, perfil } = req.body;

        const usuarioEncontrado = await Usuario.findByPk(id);

        if (!usuarioEncontrado) {
            return res.status(404).json({
                mensagem: "Usuário não encontrado.",
            });
        }

        if (perfil !== undefined && !PERFIS_VALIDOS.includes(perfil)) {
            return res.status(400).json({
                mensagem: "Perfil inválido. Utilize ADMINISTRADOR, GERENTE ou MECANICO.",
            });
        }

        if (usuario !== undefined) {
            const loginNormalizado = String(usuario).trim();
            if (!loginNormalizado) {
                return res.status(400).json({ mensagem: "Login do usuário é obrigatório." });
            }

            const duplicado = await Usuario.findOne({
                where: {
                    [Op.and]: [
                        where(fn("LOWER", col("usuario")), { [Op.eq]: loginNormalizado.toLowerCase() }),
                        { id: { [Op.ne]: usuarioEncontrado.id } },
                    ],
                },
            });

            if (duplicado) {
                return res.status(400).json({ mensagem: "Já existe um usuário cadastrado com este login." });
            }
        }

        let senhaAtualizada = usuarioEncontrado.senha;

        if (senha) {
            senhaAtualizada = await bcrypt.hash(senha, 10);
        }

        await usuarioEncontrado.update({
            nome,
            usuario: usuario !== undefined ? String(usuario).trim() : usuarioEncontrado.usuario,
            senha: senhaAtualizada,
            perfil,
        });

        const usuarioSemSenha = {
            id: usuarioEncontrado.id,
            nome: usuarioEncontrado.nome,
            usuario: usuarioEncontrado.usuario,
            perfil: usuarioEncontrado.perfil,
            created_at: usuarioEncontrado.created_at,
            updated_at: usuarioEncontrado.updated_at,
        };

        emitirDadosAlterados("usuarios", "atualizado", usuarioEncontrado.id);
        return res.status(200).json({
            mensagem: "Usuário atualizado com sucesso.",
            usuario: usuarioSemSenha,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao atualizar usuário.",
            erro: error.message,
        });
    }
}

async function deletarUsuario(req, res) {
    try {
        const { id } = req.params;

        const usuario = await Usuario.findByPk(id);

        if (!usuario) {
            return res.status(404).json({
                mensagem: "Usuário não encontrado.",
            });
        }

        if (Number(usuario.id) === Number(req.usuario?.id)) {
            return res.status(409).json({ mensagem: "Não é permitido excluir o próprio usuário conectado." });
        }
        const possuiOS = await OrdemServico.count({ where: { usuario_id: usuario.id } });
        if (possuiOS) {
            return res.status(409).json({ mensagem: "Não é possível excluir este usuário: existem ordens de serviço sob sua responsabilidade. Preserve o histórico da oficina." });
        }
        await usuario.destroy();
        emitirDadosAlterados("usuarios", "excluido", usuario.id);

        return res.status(200).json({
            mensagem: "Usuário deletado com sucesso.",
        });
    } catch (error) {
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({ mensagem: "Este usuário possui registros associados e não pode ser excluído." });
        }
        return res.status(500).json({
            mensagem: "Erro ao deletar usuário.",
            erro: error.message,
        });
    }
}

module.exports = {
    listarUsuarios,
    buscarUsuarioPorId,
    criarUsuario,
    atualizarUsuario,
    deletarUsuario,
};