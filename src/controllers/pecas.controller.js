const { Op } = require("sequelize");
const { sequelize, Pecas, PecaOS, LogPeca, Usuario, OrdemServico } = require("../models");
const { registrarMovimentacaoPeca } = require("../services/ordemServico.service");
const { emitirDadosAlterados } = require("../socket");

async function listarPecas(req, res) {
    try {
        const pecas = await Pecas.findAll({
            where: { nome: { [Op.notLike]: "[Compra direta] %" } },
            order: [["id", "ASC"]],
        });
        return res.status(200).json(pecas);
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao listar peças.", erro: error.message });
    }
}

async function buscarPecaPorId(req, res) {
    try {
        const peca = await Pecas.findByPk(req.params.id);
        if (!peca) return res.status(404).json({ mensagem: "Peça não encontrada." });
        return res.status(200).json(peca);
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao buscar peça.", erro: error.message });
    }
}

async function criarPeca(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const { nome, quantidade } = req.body;
        if (!nome?.trim()) {
            await transaction.rollback();
            return res.status(400).json({ mensagem: "Nome da peça é obrigatório." });
        }

        const quantidadeInicial = Number(quantidade ?? 0);
        if (!Number.isInteger(quantidadeInicial) || quantidadeInicial < 0) {
            await transaction.rollback();
            return res.status(400).json({ mensagem: "Quantidade deve ser um número inteiro maior ou igual a zero." });
        }

        const novaPeca = await Pecas.create(
            { nome: nome.trim(), quantidade: quantidadeInicial },
            { transaction }
        );

        if (quantidadeInicial > 0) {
            await registrarMovimentacaoPeca({
                pecaId: novaPeca.id,
                usuarioId: req.usuario.id,
                tipo: "ENTRADA",
                quantidade: quantidadeInicial,
                transaction,
            });
        }

        await transaction.commit();
        emitirDadosAlterados("pecas", "criada", novaPeca.id);
        return res.status(201).json({ mensagem: "Peça cadastrada com sucesso.", peca: novaPeca });
    } catch (error) {
        await transaction.rollback();
        return res.status(500).json({ mensagem: "Erro ao criar peça.", erro: error.message });
    }
}

async function atualizarPeca(req, res) {
    try {
        const peca = await Pecas.findByPk(req.params.id);
        if (!peca) return res.status(404).json({ mensagem: "Peça não encontrada." });

        const { nome } = req.body;
        if (nome !== undefined && !String(nome).trim()) {
            return res.status(400).json({ mensagem: "Nome da peça é obrigatório." });
        }

        await peca.update({ nome: nome !== undefined ? String(nome).trim() : peca.nome });
        emitirDadosAlterados("pecas", "atualizada", peca.id);
        return res.status(200).json({
            mensagem: "Peça atualizada com sucesso. Para alterar o estoque, utilize uma movimentação de entrada ou saída.",
            peca,
        });
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao atualizar peça.", erro: error.message });
    }
}

async function registrarMovimentacao(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const { tipo, quantidade, ordem_servico_id } = req.body;
        const tipoNormalizado = String(tipo || "").toUpperCase();
        const qtd = Number(quantidade);

        if (!["ENTRADA", "SAIDA"].includes(tipoNormalizado)) {
            await transaction.rollback();
            return res.status(400).json({ mensagem: "Tipo de movimentação deve ser ENTRADA ou SAIDA." });
        }
        if (!Number.isInteger(qtd) || qtd <= 0) {
            await transaction.rollback();
            return res.status(400).json({ mensagem: "Quantidade deve ser um número inteiro maior que zero." });
        }

        const peca = await Pecas.findByPk(req.params.id, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
        if (!peca) {
            await transaction.rollback();
            return res.status(404).json({ mensagem: "Peça não encontrada." });
        }

        if (ordem_servico_id) {
            const ordem = await OrdemServico.findByPk(ordem_servico_id, { transaction });
            if (!ordem) {
                await transaction.rollback();
                return res.status(404).json({ mensagem: "Ordem de serviço informada não foi encontrada." });
            }
        }

        const atual = Number(peca.quantidade);
        const novaQuantidade = tipoNormalizado === "ENTRADA" ? atual + qtd : atual - qtd;
        if (novaQuantidade < 0) {
            await transaction.rollback();
            return res.status(400).json({ mensagem: `Estoque insuficiente. Quantidade disponível: ${atual}.` });
        }

        await peca.update({ quantidade: novaQuantidade }, { transaction });
        const log = await registrarMovimentacaoPeca({
            pecaId: peca.id,
            usuarioId: req.usuario.id,
            ordemServicoId: ordem_servico_id || null,
            tipo: tipoNormalizado,
            quantidade: qtd,
            transaction,
        });

        await transaction.commit();
        emitirDadosAlterados("pecas", "estoque", peca.id);
        return res.status(201).json({
            mensagem: `${tipoNormalizado === "ENTRADA" ? "Entrada" : "Saída"} registrada com sucesso.`,
            peca,
            movimentacao: log,
        });
    } catch (error) {
        await transaction.rollback();
        return res.status(500).json({ mensagem: "Erro ao registrar movimentação de estoque.", erro: error.message });
    }
}

async function listarMovimentacoes(req, res) {
    try {
        const peca = await Pecas.findByPk(req.params.id);
        if (!peca) return res.status(404).json({ mensagem: "Peça não encontrada." });

        const movimentacoes = await LogPeca.findAll({
            // Banco: TIMESTAMP WITHOUT TIME ZONE em hora civil da oficina.
            attributes: { include: [[sequelize.fn("to_char", sequelize.col("LogPeca.data"), 'YYYY-MM-DD"T"HH24:MI:SS.MS'), "data_local"]] },
            where: { peca_id: peca.id },
            include: [
                { model: Usuario, as: "usuario", attributes: ["id", "nome", "perfil"] },
                { model: OrdemServico, as: "ordem_servico", attributes: ["id", "status"] },
            ],
            order: [["data", "DESC"], ["id", "DESC"]],
        });

        return res.status(200).json(movimentacoes);
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao listar movimentações da peça.", erro: error.message });
    }
}

async function deletarPeca(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const peca = await Pecas.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!peca) {
            await transaction.rollback();
            return res.status(404).json({ mensagem: "Peça não encontrada." });
        }
        if (Number(peca.quantidade) > 0) {
            await transaction.rollback();
            return res.status(409).json({ mensagem: `A peça possui ${peca.quantidade} unidade(s) no estoque. Registre a saída de todo o estoque antes de excluí-la.` });
        }
        const emUso = await PecaOS.count({ where: { peca_id: peca.id }, transaction });
        if (emUso > 0) {
            await transaction.rollback();
            return res.status(409).json({ mensagem: "Esta peça está vinculada a uma ordem de serviço e não pode ser excluída." });
        }
        await peca.destroy({ transaction });
        await transaction.commit();
        emitirDadosAlterados("pecas", "excluida", peca.id);
        return res.status(200).json({ mensagem: "Peça removida da lista. O histórico de movimentações foi preservado." });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        return res.status(500).json({ mensagem: "Erro ao excluir peça.", erro: error.message });
    }
}

module.exports = {
    listarPecas,
    buscarPecaPorId,
    criarPeca,
    atualizarPeca,
    registrarMovimentacao,
    listarMovimentacoes,
    deletarPeca,
};
