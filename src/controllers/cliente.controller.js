const { sequelize, Cliente, Veiculo, OrdemServico, VeiculoCliente, ClientePushSubscription } = require("../models");
const { dadosCliente, dadosVeiculo, digitos, erroValidacao } = require("../services/cadastroDados");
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

// Permite incluir novos veículos no cadastro do cliente, de forma atômica.
async function verificarDocumentoDuplicado(documento, idIgnorar, transaction) {
    const { Op, fn, col, where } = require("sequelize");
    const existente = await Cliente.findOne({
        where: {
            [Op.and]: [
                where(fn('regexp_replace', col('cpf_cnpj'), '[^0-9]', '', 'g'), digitos(documento)),
                ...(idIgnorar ? [{ id: { [Op.ne]: idIgnorar } }] : []),
            ],
        }, transaction,
    });
    if (existente) throw erroValidacao('Já existe um cliente cadastrado com este CPF/CNPJ.');
}

function verificarVeiculosRecebidos(novos, edicoes) {
    if (!Array.isArray(novos) || !Array.isArray(edicoes) || novos.length > 30 || edicoes.length > 100) {
        throw erroValidacao('Lista de veículos inválida.');
    }
    const placas = [...novos, ...edicoes].map((item) => dadosVeiculo(item).placa);
    if (new Set(placas).size !== placas.length) throw erroValidacao('Não repita a mesma placa nos veículos informados.');
}

async function incluirVeiculos(clienteId, novos, transaction) {
    const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    for (const dados of novos) {
        const novoVeiculo = await Veiculo.create(dadosVeiculo(dados), { transaction });
        await VeiculoCliente.create({ cliente_id: clienteId, veiculo_id: novoVeiculo.id, data_inicio: hoje, data_fim: null }, { transaction });
    }
}

function erroCadastro(res, error, padrao) {
    if (error.status) return res.status(error.status).json({ mensagem: error.message });
    if (error.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ mensagem: 'CPF/CNPJ, e-mail ou placa já cadastrado.' });
    if (error.name === 'SequelizeForeignKeyConstraintError') return res.status(409).json({ mensagem: 'Há registros vinculados que impedem esta alteração.' });
    console.error(padrao, error);
    return res.status(500).json({ mensagem: padrao });
}

async function criarCliente(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const dados = dadosCliente(req.body);
        const novos = req.body.veiculos_novos || [];
        verificarVeiculosRecebidos(novos, []);
        await verificarDocumentoDuplicado(dados.cpf_cnpj, null, transaction);
        const cliente = await Cliente.create(dados, { transaction });
        await incluirVeiculos(cliente.id, novos, transaction);
        await transaction.commit();
        emitirDadosAlterados('clientes', 'criado', cliente.id);
        if (novos.length) { emitirDadosAlterados('veiculos', 'criado', cliente.id); emitirDadosAlterados('vinculos', 'atualizados', cliente.id); }
        return res.status(201).json({ mensagem: 'Cliente cadastrado com sucesso.', cliente });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        return erroCadastro(res, error, 'Erro ao criar cliente.');
    }
}

async function atualizarCliente(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const cliente = await Cliente.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!cliente) { await transaction.rollback(); return res.status(404).json({ mensagem: 'Cliente não encontrado.' }); }
        const dados = dadosCliente(req.body, cliente);
        const novos = req.body.veiculos_novos || [];
        const edicoes = req.body.veiculos_editar || [];
        verificarVeiculosRecebidos(novos, edicoes);
        await verificarDocumentoDuplicado(dados.cpf_cnpj, cliente.id, transaction);
        // Protege veículos de outros clientes e os históricos de propriedade.
        for (const item of edicoes) {
            const vinculo = await VeiculoCliente.findOne({ where: { cliente_id: cliente.id, veiculo_id: item.id, data_fim: null }, transaction });
            if (!vinculo) throw erroValidacao('Um veículo informado não pertence atualmente a este cliente.');
            const veiculo = await Veiculo.findByPk(item.id, { transaction, lock: transaction.LOCK.UPDATE });
            if (!veiculo) throw erroValidacao('Veículo não encontrado.');
            await veiculo.update(dadosVeiculo(item, veiculo), { transaction });
        }
        await cliente.update(dados, { transaction });
        await incluirVeiculos(cliente.id, novos, transaction);
        await transaction.commit();
        emitirDadosAlterados('clientes', 'atualizado', cliente.id);
        if (novos.length || edicoes.length) { emitirDadosAlterados('veiculos', 'atualizados', cliente.id); emitirDadosAlterados('vinculos', 'atualizados', cliente.id); }
        return res.status(200).json({ mensagem: 'Cliente atualizado com sucesso.', cliente });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        return erroCadastro(res, error, 'Erro ao atualizar cliente.');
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