const { sequelize, Veiculo, VeiculoCliente, OrdemServico } = require("../models");

async function adicionarUltimaKm(veiculos) {
    const { Op } = require("sequelize");
    const historico = await OrdemServico.findAll({
        where: { km_entrada: { [Op.ne]: null } },
        attributes: ["id", "veiculo_id", "km_entrada"],
        order: [["data_criacao", "DESC"], ["id", "DESC"]],
    });
    const kmPorVeiculo = new Map();
    for (const os of historico) {
        if (!kmPorVeiculo.has(Number(os.veiculo_id))) {
            kmPorVeiculo.set(Number(os.veiculo_id), { km: os.km_entrada, os: os.id });
        }
    }
    return veiculos.map(veiculo => {
        const dados = typeof veiculo.toJSON === "function" ? veiculo.toJSON() : veiculo;
        const ultima = kmPorVeiculo.get(Number(dados.id));
        return { ...dados, ultima_km_entrada: ultima?.km ?? null, ultima_km_os_id: ultima?.os ?? null };
    });
}
const { emitirDadosAlterados } = require("../socket");
const { dadosVeiculo } = require("../services/cadastroDados");

async function listarVeiculos(req, res) {
    try {
        const veiculos = await Veiculo.findAll({
            order: [["id", "ASC"]],
        });

        return res.status(200).json(await adicionarUltimaKm(veiculos));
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

        return res.status(200).json((await adicionarUltimaKm([veiculo]))[0]);
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao buscar veículo.",
            erro: error.message,
        });
    }
}

async function criarVeiculo(req, res) {
    try {
        const dados = dadosVeiculo(req.body);
        const existente = await Veiculo.findOne({ where: { placa: dados.placa } });
        if (existente) return res.status(409).json({ mensagem: 'Já existe um veículo cadastrado com esta placa.' });
        const veiculo = await Veiculo.create(dados);
        emitirDadosAlterados('veiculos', 'criado', veiculo.id);
        return res.status(201).json({ mensagem: 'Veículo cadastrado com sucesso.', veiculo });
    } catch (error) { return responderErroVeiculo(res, error); }
}
async function atualizarVeiculo(req, res) {
    try {
        const veiculo = await Veiculo.findByPk(req.params.id);
        if (!veiculo) return res.status(404).json({ mensagem: 'Veículo não encontrado.' });
        await veiculo.update(dadosVeiculo(req.body, veiculo));
        emitirDadosAlterados('veiculos', 'atualizado', veiculo.id);
        return res.status(200).json({ mensagem: 'Veículo atualizado com sucesso.', veiculo });
    } catch (error) { return responderErroVeiculo(res, error); }
}
function responderErroVeiculo(res, error) {
    if (error.status) return res.status(error.status).json({ mensagem: error.message });
    if (error.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ mensagem: 'Já existe um veículo com essa placa.' });
    console.error('Erro no cadastro de veículo:', error);
    return res.status(500).json({ mensagem: 'Erro ao salvar veículo.' });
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