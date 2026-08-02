const { OrdemServico, Cliente, Veiculo, Usuario } = require("../models");

async function listarOrdensServico(req, res) {
    try {
        const ordens = await OrdemServico.findAll({
            include: [
                {
                    model: Cliente,
                    as: "cliente",
                },
                {
                    model: Veiculo,
                    as: "veiculo",
                },
                {
                    model: Usuario,
                    as: "usuario",
                    attributes: { exclude: ["senha"] },
                },
            ],
            order: [["id", "ASC"]],
        });

        return res.status(200).json(ordens);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao listar ordens de serviço.",
            erro: error.message,
        });
    }
}

async function buscarOrdemServicoPorId(req, res) {
    try {
        const { id } = req.params;

        const ordem = await OrdemServico.findByPk(id, {
            include: [
                {
                    model: Cliente,
                    as: "cliente",
                },
                {
                    model: Veiculo,
                    as: "veiculo",
                },
                {
                    model: Usuario,
                    as: "usuario",
                    attributes: { exclude: ["senha"] },
                },
            ],
        });

        if (!ordem) {
            return res.status(404).json({
                mensagem: "Ordem de serviço não encontrada.",
            });
        }

        return res.status(200).json(ordem);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao buscar ordem de serviço.",
            erro: error.message,
        });
    }
}

async function criarOrdemServico(req, res) {
    try {
        const {
            cliente_id,
            veiculo_id,
            usuario_id,
            solicitado,
            observacoes,
            conclusao,
            status,
            valor_total,
            orcamento_pdf,
            data_criacao,
            data_conclusao,
        } = req.body;

        if (!cliente_id || !veiculo_id || !usuario_id || !solicitado || !status) {
            return res.status(400).json({
                mensagem:
                    "Cliente, veículo, usuário, solicitação e status são obrigatórios.",
            });
        }

        const cliente = await Cliente.findByPk(cliente_id);

        if (!cliente) {
            return res.status(404).json({
                mensagem: "Cliente não encontrado.",
            });
        }

        const veiculo = await Veiculo.findByPk(veiculo_id);

        if (!veiculo) {
            return res.status(404).json({
                mensagem: "Veículo não encontrado.",
            });
        }

        const usuario = await Usuario.findByPk(usuario_id);

        if (!usuario) {
            return res.status(404).json({
                mensagem: "Usuário não encontrado.",
            });
        }

        const novaOrdem = await OrdemServico.create({
            cliente_id,
            veiculo_id,
            usuario_id,
            solicitado,
            observacoes,
            conclusao,
            status,
            valor_total: valor_total ?? 0,
            orcamento_pdf,
            data_criacao,
            data_conclusao,
        });

        return res.status(201).json({
            mensagem: "Ordem de serviço criada com sucesso.",
            ordem_servico: novaOrdem,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao criar ordem de serviço.",
            erro: error.message,
        });
    }
}

async function atualizarOrdemServico(req, res) {
    try {
        const { id } = req.params;

        const {
            cliente_id,
            veiculo_id,
            usuario_id,
            solicitado,
            observacoes,
            conclusao,
            status,
            valor_total,
            orcamento_pdf,
            data_criacao,
            data_conclusao,
        } = req.body;

        const ordem = await OrdemServico.findByPk(id);

        if (!ordem) {
            return res.status(404).json({
                mensagem: "Ordem de serviço não encontrada.",
            });
        }

        if (cliente_id) {
            const cliente = await Cliente.findByPk(cliente_id);

            if (!cliente) {
                return res.status(404).json({
                    mensagem: "Cliente não encontrado.",
                });
            }
        }

        if (veiculo_id) {
            const veiculo = await Veiculo.findByPk(veiculo_id);

            if (!veiculo) {
                return res.status(404).json({
                    mensagem: "Veículo não encontrado.",
                });
            }
        }

        if (usuario_id) {
            const usuario = await Usuario.findByPk(usuario_id);

            if (!usuario) {
                return res.status(404).json({
                    mensagem: "Usuário não encontrado.",
                });
            }
        }

        await ordem.update({
            cliente_id,
            veiculo_id,
            usuario_id,
            solicitado,
            observacoes,
            conclusao,
            status,
            valor_total,
            orcamento_pdf,
            data_criacao,
            data_conclusao,
        });

        return res.status(200).json({
            mensagem: "Ordem de serviço atualizada com sucesso.",
            ordem_servico: ordem,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao atualizar ordem de serviço.",
            erro: error.message,
        });
    }
}

async function deletarOrdemServico(req, res) {
    try {
        const { id } = req.params;

        const ordem = await OrdemServico.findByPk(id);

        if (!ordem) {
            return res.status(404).json({
                mensagem: "Ordem de serviço não encontrada.",
            });
        }

        await ordem.destroy();

        return res.status(200).json({
            mensagem: "Ordem de serviço deletada com sucesso.",
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao deletar ordem de serviço.",
            erro: error.message,
        });
    }
}

module.exports = {
    listarOrdensServico,
    buscarOrdemServicoPorId,
    criarOrdemServico,
    atualizarOrdemServico,
    deletarOrdemServico,
};