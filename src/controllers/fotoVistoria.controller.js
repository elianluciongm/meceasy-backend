const { FotoVistoria, OrdemServico } = require("../models");
const { registrarLogOS } = require("../services/ordemServico.service");

async function listarFotosVistoria(req, res) {
    try {
        const fotos = await FotoVistoria.findAll({
            include: [
                {
                    model: OrdemServico,
                    as: "ordem_servico",
                },
            ],
            order: [["id", "ASC"]],
        });

        return res.status(200).json(fotos);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao listar fotos de vistoria.",
            erro: error.message,
        });
    }
}

async function listarFotosPorOrdemServico(req, res) {
    try {
        const { ordem_servico_id } = req.params;

        const fotos = await FotoVistoria.findAll({
            where: {
                ordem_servico_id,
            },
            include: [
                {
                    model: OrdemServico,
                    as: "ordem_servico",
                },
            ],
            order: [["id", "DESC"]],
        });

        return res.status(200).json(fotos);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao listar fotos da ordem de serviço.",
            erro: error.message,
        });
    }
}

async function buscarFotoVistoriaPorId(req, res) {
    try {
        const { id } = req.params;

        const foto = await FotoVistoria.findByPk(id, {
            include: [
                {
                    model: OrdemServico,
                    as: "ordem_servico",
                },
            ],
        });

        if (!foto) {
            return res.status(404).json({
                mensagem: "Foto de vistoria não encontrada.",
            });
        }

        return res.status(200).json(foto);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao buscar foto de vistoria.",
            erro: error.message,
        });
    }
}

async function criarFotoVistoria(req, res) {
    try {
        const { ordem_servico_id } = req.body;

        if (!ordem_servico_id) {
            return res.status(400).json({
                mensagem: "Ordem de serviço é obrigatória.",
            });
        }

        if (!req.file) {
            return res.status(400).json({
                mensagem: "A foto da vistoria é obrigatória.",
            });
        }

        const ordemServico = await OrdemServico.findByPk(ordem_servico_id);

        if (!ordemServico) {
            return res.status(404).json({
                mensagem: "Ordem de serviço não encontrada.",
            });
        }

        const caminhoArquivo = `/uploads/vistorias/${req.file.filename}`;

        const novaFoto = await FotoVistoria.create({
            caminho_arquivo: caminhoArquivo,
            ordem_servico_id,
        });

        await registrarLogOS({
            ordemServicoId: ordem_servico_id,
            usuarioId: req.usuario?.id || null,
            acao: "FOTO DE VISTORIA ADICIONADA À OS.",
        });

        return res.status(201).json({
            mensagem: "Foto de vistoria cadastrada com sucesso.",
            foto_vistoria: novaFoto,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao criar foto de vistoria.",
            erro: error.message,
        });
    }
}

async function atualizarFotoVistoria(req, res) {
    return res.status(405).json({
        mensagem: "Fotos da vistoria são registros permanentes e não podem ser alteradas ou substituídas.",
    });
}

async function deletarFotoVistoria(req, res) {
    return res.status(405).json({
        mensagem: "Fotos da vistoria são registros permanentes e não podem ser excluídas.",
    });
}

module.exports = {
    listarFotosVistoria,
    listarFotosPorOrdemServico,
    buscarFotoVistoriaPorId,
    criarFotoVistoria,
    atualizarFotoVistoria,
    deletarFotoVistoria,
};