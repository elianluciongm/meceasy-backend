const { Pecas } = require("../models");

async function listarPecas(req, res) {
    try {
        const pecas = await Pecas.findAll({
            order: [["id", "ASC"]],
        });

        return res.status(200).json(pecas);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao listar peças.",
            erro: error.message,
        });
    }
}

async function buscarPecaPorId(req, res) {
    try {
        const { id } = req.params;

        const peca = await Pecas.findByPk(id);

        if (!peca) {
            return res.status(404).json({
                mensagem: "Peça não encontrada.",
            });
        }

        return res.status(200).json(peca);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao buscar peça.",
            erro: error.message,
        });
    }
}

async function criarPeca(req, res) {
    try {
        const { nome, quantidade } = req.body;

        if (!nome) {
            return res.status(400).json({
                mensagem: "Nome da peça é obrigatório.",
            });
        }

        const novaPeca = await Pecas.create({
            nome,
            quantidade: quantidade ?? 0,
        });

        return res.status(201).json({
            mensagem: "Peça cadastrada com sucesso.",
            peca: novaPeca,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao criar peça.",
            erro: error.message,
        });
    }
}

async function atualizarPeca(req, res) {
    try {
        const { id } = req.params;
        const { nome, quantidade } = req.body;

        const peca = await Pecas.findByPk(id);

        if (!peca) {
            return res.status(404).json({
                mensagem: "Peça não encontrada.",
            });
        }

        await peca.update({
            nome,
            quantidade,
        });

        return res.status(200).json({
            mensagem: "Peça atualizada com sucesso.",
            peca,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao atualizar peça.",
            erro: error.message,
        });
    }
}

async function deletarPeca(req, res) {
    try {
        const { id } = req.params;

        const peca = await Pecas.findByPk(id);

        if (!peca) {
            return res.status(404).json({
                mensagem: "Peça não encontrada.",
            });
        }

        await peca.destroy();

        return res.status(200).json({
            mensagem: "Peça deletada com sucesso.",
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao deletar peça.",
            erro: error.message,
        });
    }
}

module.exports = {
    listarPecas,
    buscarPecaPorId,
    criarPeca,
    atualizarPeca,
    deletarPeca,
};