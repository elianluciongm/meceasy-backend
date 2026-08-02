const { Veiculo } = require("../models");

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
    try {
        const { id } = req.params;

        const veiculo = await Veiculo.findByPk(id);

        if (!veiculo) {
            return res.status(404).json({
                mensagem: "Veículo não encontrado.",
            });
        }

        await veiculo.destroy();

        return res.status(200).json({
            mensagem: "Veículo deletado com sucesso.",
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao deletar veículo.",
            erro: error.message,
        });
    }
}

module.exports = {
    listarVeiculos,
    buscarVeiculoPorId,
    criarVeiculo,
    atualizarVeiculo,
    deletarVeiculo,
};