const { sequelize, VeiculoCliente, Cliente, Veiculo } = require("../models");
const { emitirDadosAlterados } = require("../socket");

async function listarVinculos(req, res) {
    try {
        const vinculos = await VeiculoCliente.findAll({
            include: [
                {
                    model: Cliente,
                    as: "cliente",
                },
                {
                    model: Veiculo,
                    as: "veiculo",
                },
            ],
            order: [["id", "ASC"]],
        });

        return res.status(200).json(vinculos);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao listar vínculos entre clientes e veículos.",
            erro: error.message,
        });
    }
}

async function buscarVinculoPorId(req, res) {
    try {
        const { id } = req.params;

        const vinculo = await VeiculoCliente.findByPk(id, {
            include: [
                {
                    model: Cliente,
                    as: "cliente",
                },
                {
                    model: Veiculo,
                    as: "veiculo",
                },
            ],
        });

        if (!vinculo) {
            return res.status(404).json({
                mensagem: "Vínculo não encontrado.",
            });
        }

        return res.status(200).json(vinculo);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao buscar vínculo.",
            erro: error.message,
        });
    }
}

async function criarVinculo(req, res) {
    try {
        const { cliente_id, veiculo_id, data_inicio, data_fim } = req.body;

        if (!cliente_id || !veiculo_id || !data_inicio) {
            return res.status(400).json({
                mensagem: "Cliente, veículo e data de início são obrigatórios.",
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

        const novoVinculo = await VeiculoCliente.create({
            cliente_id,
            veiculo_id,
            data_inicio,
            data_fim,
        });

        emitirDadosAlterados("vinculos", "atualizados", novoVinculo.id);
        return res.status(201).json({
            mensagem: "Vínculo criado com sucesso.",
            vinculo: novoVinculo,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao criar vínculo.",
            erro: error.message,
        });
    }
}

async function atualizarVinculo(req, res) {
    try {
        const { id } = req.params;
        const { cliente_id, veiculo_id, data_inicio, data_fim } = req.body;

        const vinculo = await VeiculoCliente.findByPk(id);

        if (!vinculo) {
            return res.status(404).json({
                mensagem: "Vínculo não encontrado.",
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

        await vinculo.update({
            cliente_id,
            veiculo_id,
            data_inicio,
            data_fim,
        });

        emitirDadosAlterados("vinculos", "atualizados", vinculo.id);
        return res.status(200).json({
            mensagem: "Vínculo atualizado com sucesso.",
            vinculo,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao atualizar vínculo.",
            erro: error.message,
        });
    }
}

// Troca de proprietário sem sobrescrever vínculos anteriores (RF06).
// A operação inteira é atômica: falha na criação => vínculo anterior permanece aberto.
async function transferirVinculo(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const novoClienteId = Number(req.body.cliente_id);
        if (!Number.isSafeInteger(novoClienteId) || novoClienteId <= 0) {
            await transaction.rollback();
            return res.status(400).json({ mensagem: "Informe um cliente válido para o veículo." });
        }
        const veiculo = await Veiculo.findByPk(req.params.veiculoId, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
        const cliente = await Cliente.findByPk(novoClienteId, { transaction });
        if (!veiculo || !cliente) {
            await transaction.rollback();
            return res.status(404).json({ mensagem: "Cliente ou veículo não encontrado." });
        }
        const ativos = await VeiculoCliente.findAll({
            where: { veiculo_id: veiculo.id, data_fim: null },
            order: [["id", "DESC"]],
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
        if (ativos.length === 1 && Number(ativos[0].cliente_id) === novoClienteId) {
            await transaction.commit();
            return res.status(200).json({ mensagem: "Vínculo atual mantido.", vinculo: ativos[0] });
        }
        const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
        for (const vinculo of ativos) {
            await vinculo.update({ data_fim: hoje }, { transaction });
        }
        const novoVinculo = await VeiculoCliente.create({
            cliente_id: cliente.id,
            veiculo_id: veiculo.id,
            data_inicio: hoje,
            data_fim: null,
        }, { transaction });
        await transaction.commit();
        emitirDadosAlterados("vinculos", "transferido", novoVinculo.id);
        return res.status(200).json({ mensagem: "Vínculo atualizado com histórico preservado.", vinculo: novoVinculo });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        console.error("Erro ao transferir vínculo:", error);
        return res.status(500).json({ mensagem: "Não foi possível alterar o vínculo do veículo." });
    }
}

async function deletarVinculo(req, res) {
    try {
        const { id } = req.params;

        const vinculo = await VeiculoCliente.findByPk(id);

        if (!vinculo) {
            return res.status(404).json({
                mensagem: "Vínculo não encontrado.",
            });
        }

        await vinculo.destroy();

        emitirDadosAlterados("vinculos", "atualizados", vinculo.id);
        return res.status(200).json({
            mensagem: "Vínculo deletado com sucesso.",
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao deletar vínculo.",
            erro: error.message,
        });
    }
}

module.exports = {
    listarVinculos,
    buscarVinculoPorId,
    criarVinculo,
    atualizarVinculo,
    deletarVinculo,
    transferirVinculo,
};