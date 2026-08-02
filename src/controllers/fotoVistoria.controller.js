const { FotoVistoria, OrdemServico } = require("../models");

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
    try {
        const { id } = req.params;
        const { ordem_servico_id } = req.body;

        const foto = await FotoVistoria.findByPk(id);

        if (!foto) {
            return res.status(404).json({
                mensagem: "Foto de vistoria não encontrada.",
            });
        }

        if (ordem_servico_id) {
            const ordemServico = await OrdemServico.findByPk(ordem_servico_id);

            if (!ordemServico) {
                return res.status(404).json({
                    mensagem: "Ordem de serviço não encontrada.",
                });
            }
        }

        const dadosAtualizados = {
            ordem_servico_id: ordem_servico_id || foto.ordem_servico_id,
        };

        if (req.file) {
            dadosAtualizados.caminho_arquivo = `/uploads/vistorias/${req.file.filename}`;
        }

        await foto.update(dadosAtualizados);

        return res.status(200).json({
            mensagem: "Foto de vistoria atualizada com sucesso.",
            foto_vistoria: foto,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao atualizar foto de vistoria.",
            erro: error.message,
        });
    }
}

async function deletarFotoVistoria(req, res) {
    try {
        const { id } = req.params;

        const foto = await FotoVistoria.findByPk(id);

        if (!foto) {
            return res.status(404).json({
                mensagem: "Foto de vistoria não encontrada.",
            });
        }

        await foto.destroy();

        return res.status(200).json({
            mensagem: "Foto de vistoria deletada com sucesso.",
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao deletar foto de vistoria.",
            erro: error.message,
        });
    }
}

module.exports = {
    listarFotosVistoria,
    listarFotosPorOrdemServico,
    buscarFotoVistoriaPorId,
    criarFotoVistoria,
    atualizarFotoVistoria,
    deletarFotoVistoria,
};