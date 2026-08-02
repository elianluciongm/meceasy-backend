const { VeiculoCliente, Cliente, Veiculo } = require("../models");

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
};