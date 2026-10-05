const { sequelize, Cliente, OrdemServico, VeiculoCliente, ClientePushSubscription } = require("../models");
const { emitirDadosAlterados } = require("../socket");

async function listarClientes(req, res) {
    try {
        const clientes = await Cliente.findAll({
            order: [["id", "ASC"]],
        });

        return res.status(200).json(clientes);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao listar clientes.",
            erro: error.message,
        });
    }
}

async function buscarClientePorId(req, res) {
    try {
        const { id } = req.params;

        const cliente = await Cliente.findByPk(id);

        if (!cliente) {
            return res.status(404).json({
                mensagem: "Cliente não encontrado.",
            });
        }

        return res.status(200).json(cliente);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao buscar cliente.",
            erro: error.message,
        });
    }
}

async function criarCliente(req, res) {
    try {
        const { nome, cpf_cnpj, email, telefone } = req.body;

        if (!nome || !cpf_cnpj || !email || !telefone) {
            return res.status(400).json({
                mensagem: "Nome, CPF/CNPJ, e-mail e telefone são obrigatórios.",
            });
        }

        const clienteExistente = await Cliente.findOne({
            where: { cpf_cnpj },
        });

        if (clienteExistente) {
            return res.status(400).json({
                mensagem: "Já existe um cliente cadastrado com este CPF/CNPJ.",
            });
        }

        const novoCliente = await Cliente.create({
            nome,
            cpf_cnpj,
            email,
            telefone,
        });

        emitirDadosAlterados("clientes", "criado", novoCliente.id);
        return res.status(201).json({
            mensagem: "Cliente cadastrado com sucesso.",
            cliente: novoCliente,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao criar cliente.",
            erro: error.message,
        });
    }
}

async function atualizarCliente(req, res) {
    try {
        const { id } = req.params;
        const { nome, cpf_cnpj, email, telefone } = req.body;

        const cliente = await Cliente.findByPk(id);

        if (!cliente) {
            return res.status(404).json({
                mensagem: "Cliente não encontrado.",
            });
        }

        await cliente.update({
            nome,
            cpf_cnpj,
            email,
            telefone,
        });

        emitirDadosAlterados("clientes", "atualizado", cliente.id);
        return res.status(200).json({
            mensagem: "Cliente atualizado com sucesso.",
            cliente,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao atualizar cliente.",
            erro: error.message,
        });
    }
}

async function deletarCliente(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const cliente = await Cliente.findByPk(req.params.id, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
        if (!cliente) {
            await transaction.rollback();
            return res.status(404).json({ mensagem: "Cliente não encontrado." });
        }

        // Uma OS deve continuar apontando para o cliente original (RF07/RF19/RF21).
        const possuiOS = await OrdemServico.count({ where: { cliente_id: cliente.id }, transaction });
        if (possuiOS) {
            await transaction.rollback();
            return res.status(409).json({
                mensagem: "Não é possível excluir este cliente: há ordens de serviço vinculadas. Mantenha o cadastro para preservar o histórico de atendimentos.",
            });
        }

        // Para cadastros sem atendimentos, remove dependências que causavam erro de FK.
        await ClientePushSubscription.destroy({ where: { cliente_id: cliente.id }, transaction });
        await VeiculoCliente.destroy({ where: { cliente_id: cliente.id }, transaction });
        await cliente.destroy({ transaction });
        await transaction.commit();
        emitirDadosAlterados("clientes", "excluido", cliente.id);
        emitirDadosAlterados("vinculos", "atualizados", cliente.id);
        return res.status(200).json({ mensagem: "Cliente excluído com sucesso." });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({ mensagem: "Não é possível excluir este cliente porque existem registros associados." });
        }
        console.error("Erro ao excluir cliente:", error);
        return res.status(500).json({ mensagem: "Erro ao excluir cliente." });
    }
}

module.exports = {
    listarClientes,
    buscarClientePorId,
    criarCliente,
    atualizarCliente,
    deletarCliente,
};