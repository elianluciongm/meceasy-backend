const { sequelize, Veiculo, VeiculoCliente, OrdemServico } = require("../models");
const { emitirDadosAlterados } = require("../socket");

async function listarVeiculos(req, res) {
    try {
        const veiculos = await Veiculo.findAll({
            order: [["id", "ASC"]],
        });

        return res.status(200).json(veiculos);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao listar veículos.",
            erro: error.message,
        });
    }
}

async function buscarVeiculoPorId(req, res) {
    try {
        const { id } = req.params;

        const veiculo = await Veiculo.findByPk(id);

        if (!veiculo) {
            return res.status(404).json({
                mensagem: "Veículo não encontrado.",
            });
        }

        return res.status(200).json(veiculo);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao buscar veículo.",
            erro: error.message,
        });
    }
}

async function criarVeiculo(req, res) {
    try {
        const { placa, modelo, observacoes } = req.body;

        if (!placa || !modelo) {
            return res.status(400).json({
                mensagem: "Placa e modelo são obrigatórios.",
            });
        }

        const veiculoExistente = await Veiculo.findOne({
            where: { placa },
        });

        if (veiculoExistente) {
            return res.status(400).json({
                mensagem: "Já existe um veículo cadastrado com esta placa.",
            });
        }

        const novoVeiculo = await Veiculo.create({
            placa,
            modelo,
            observacoes,
        });

        emitirDadosAlterados("veiculos", "criado", novoVeiculo.id);
        return res.status(201).json({
            mensagem: "Veículo cadastrado com sucesso.",
            veiculo: novoVeiculo,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao criar veículo.",
            erro: error.message,
        });
    }
}

async function atualizarVeiculo(req, res) {
    try {
        const { id } = req.params;
        const { placa, modelo, observacoes } = req.body;

        const veiculo = await Veiculo.findByPk(id);

        if (!veiculo) {
            return res.status(404).json({
                mensagem: "Veículo não encontrado.",
            });
        }

        await veiculo.update({
            placa,
            modelo,
            observacoes,
        });

        emitirDadosAlterados("veiculos", "atualizado", veiculo.id);
        return res.status(200).json({
            mensagem: "Veículo atualizado com sucesso.",
            veiculo,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao atualizar veículo.",
            erro: error.message,
        });
    }
}

async function deletarVeiculo(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const veiculo = await Veiculo.findByPk(req.params.id, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
        if (!veiculo) {
            await transaction.rollback();
            return res.status(404).json({ mensagem: "Veículo não encontrado." });
        }

        const possuiOS = await OrdemServico.count({ where: { veiculo_id: veiculo.id }, transaction });
        if (possuiOS) {
            await transaction.rollback();
            return res.status(409).json({
                mensagem: "Não é possível excluir este veículo: há ordens de serviço vinculadas. O histórico do veículo deve ser preservado.",
            });
        }

        await VeiculoCliente.destroy({ where: { veiculo_id: veiculo.id }, transaction });
        await veiculo.destroy({ transaction });
        await transaction.commit();
        emitirDadosAlterados("veiculos", "excluido", veiculo.id);
        emitirDadosAlterados("vinculos", "atualizados", veiculo.id);
        return res.status(200).json({ mensagem: "Veículo excluído com sucesso." });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({ mensagem: "Não é possível excluir este veículo porque existem registros associados." });
        }
        console.error("Erro ao excluir veículo:", error);
        return res.status(500).json({ mensagem: "Erro ao excluir veículo." });
    }
}

module.exports = {
    listarVeiculos,
    buscarVeiculoPorId,
    criarVeiculo,
    atualizarVeiculo,
    deletarVeiculo,
};