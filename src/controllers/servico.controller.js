const { Op } = require("sequelize");
const { Servico, ServicoOS } = require("../models");
const { emitirDadosAlterados } = require("../socket");

const PERFIS_CADASTRO = ["ADMINISTRADOR", "GERENTE"];

async function listarServicos(req, res) {
    try {
        const servicos = await Servico.findAll({
            where: { descricao: { [Op.notLike]: "[Avulso] %" } },
            order: [["id", "ASC"]],
        });
        return res.status(200).json(servicos);
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao listar serviços.", erro: error.message });
    }
}

async function buscarServicoPorId(req, res) {
    try {
        const servico = await Servico.findByPk(req.params.id);
        if (!servico) return res.status(404).json({ mensagem: "Serviço não encontrado." });
        return res.status(200).json(servico);
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao buscar serviço.", erro: error.message });
    }
}

async function criarServico(req, res) {
    try {
        const { descricao, valor_base, tempo_estimado } = req.body;
        if (!descricao?.trim()) return res.status(400).json({ mensagem: "Descrição do serviço é obrigatória." });
        const valor = Number(valor_base ?? 0);
        if (!Number.isFinite(valor) || valor < 0) return res.status(400).json({ mensagem: "Valor base inválido." });

        const novoServico = await Servico.create({
            descricao: descricao.trim(),
            valor_base: valor,
            tempo_estimado: tempo_estimado?.trim() || null,
        });
        emitirDadosAlterados("servicos", "criado", novoServico.id);
        return res.status(201).json({ mensagem: "Serviço cadastrado com sucesso.", servico: novoServico });
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao criar serviço.", erro: error.message });
    }
}

async function atualizarServico(req, res) {
    try {
        const servico = await Servico.findByPk(req.params.id);
        if (!servico) return res.status(404).json({ mensagem: "Serviço não encontrado." });

        const { descricao, valor_base, tempo_estimado } = req.body;
        const dados = {};
        if (descricao !== undefined) {
            if (!String(descricao).trim()) return res.status(400).json({ mensagem: "Descrição do serviço é obrigatória." });
            dados.descricao = String(descricao).trim();
        }
        if (valor_base !== undefined) {
            const valor = Number(valor_base);
            if (!Number.isFinite(valor) || valor < 0) return res.status(400).json({ mensagem: "Valor base inválido." });
            dados.valor_base = valor;
        }
        if (tempo_estimado !== undefined) dados.tempo_estimado = String(tempo_estimado || "").trim() || null;

        await servico.update(dados);
        emitirDadosAlterados("servicos", "atualizado", servico.id);
        return res.status(200).json({ mensagem: "Serviço atualizado com sucesso.", servico });
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao atualizar serviço.", erro: error.message });
    }
}

async function deletarServico(req, res) {
    try {
        const servico = await Servico.findByPk(req.params.id);
        if (!servico) return res.status(404).json({ mensagem: "Serviço não encontrado." });

        const emUso = await ServicoOS.count({ where: { servico_id: servico.id } });
        if (emUso > 0) {
            return res.status(409).json({
                mensagem: "Este serviço já está vinculado a uma ordem de serviço e não pode ser excluído.",
            });
        }

        await servico.destroy();
        emitirDadosAlterados("servicos", "excluido", servico.id);
        return res.status(200).json({ mensagem: "Serviço excluído com sucesso." });
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao excluir serviço.", erro: error.message });
    }
}

module.exports = {
    listarServicos,
    buscarServicoPorId,
    criarServico,
    atualizarServico,
    deletarServico,
    PERFIS_CADASTRO,
};
