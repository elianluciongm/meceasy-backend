const { Cliente } = require("../models");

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
    try {
        const { id } = req.params;

        const cliente = await Cliente.findByPk(id);

        if (!cliente) {
            return res.status(404).json({
                mensagem: "Cliente não encontrado.",
            });
        }

        await cliente.destroy();

        return res.status(200).json({
            mensagem: "Cliente deletado com sucesso.",
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao deletar cliente.",
            erro: error.message,
        });
    }
}

module.exports = {
    listarClientes,
    buscarClientePorId,
    criarCliente,
    atualizarCliente,
    deletarCliente,
};