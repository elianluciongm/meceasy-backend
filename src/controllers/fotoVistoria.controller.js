const { FotoVistoria, OrdemServico } = require("../models");
const { registrarLogOS } = require("../services/ordemServico.service");
const { salvarFotoVistoria, removerFotoNaoRegistrada } = require("../services/arquivo.service");
const { serializarFoto } = require("../services/acessoArquivos.service");

async function listarFotosVistoria(req, res) {
    try {
        const fotos = await FotoVistoria.findAll({ include: [{ model: OrdemServico, as: "ordem_servico" }], order: [["id", "ASC"]] });
        return res.status(200).json(fotos.map(serializarFoto));
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao listar fotos de vistoria." });
    }
}

async function listarFotosPorOrdemServico(req, res) {
    try {
        const fotos = await FotoVistoria.findAll({ where: { ordem_servico_id: req.params.ordem_servico_id }, include: [{ model: OrdemServico, as: "ordem_servico" }], order: [["id", "DESC"]] });
        return res.status(200).json(fotos.map(serializarFoto));
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao listar fotos da ordem de serviço." });
    }
}

async function buscarFotoVistoriaPorId(req, res) {
    try {
        const foto = await FotoVistoria.findByPk(req.params.id, { include: [{ model: OrdemServico, as: "ordem_servico" }] });
        if (!foto) return res.status(404).json({ mensagem: "Foto de vistoria não encontrada." });
        return res.status(200).json(serializarFoto(foto));
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao buscar foto de vistoria." });
    }
}

async function criarFotoVistoria(req, res) {
    let arquivos = null;
    let registrada = false;
    try {
        const id = Number(req.body?.ordem_servico_id);
        if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ mensagem: "Ordem de serviço é obrigatória." });
        if (!req.file) return res.status(400).json({ mensagem: "A foto da vistoria é obrigatória." });
        const ordem = await OrdemServico.findByPk(id);
        if (!ordem) return res.status(404).json({ mensagem: "Ordem de serviço não encontrada." });
        if (!["PENDENTE", "ABERTA"].includes(ordem.status) || ordem.status_orcamento !== "PENDENTE") {
            return res.status(409).json({ mensagem: "A vistoria de chegada só pode receber fotos antes da aprovação do orçamento e do início do serviço." });
        }
        arquivos = await salvarFotoVistoria(req.file.buffer, req.file.mimetype);
        const foto = await FotoVistoria.create({ caminho_arquivo: arquivos.caminho, ordem_servico_id: id });
        registrada = true;
        try {
            await registrarLogOS({ ordemServicoId: id, usuarioId: req.usuario?.id || null, acao: "FOTO DE VISTORIA ADICIONADA À OS." });
        } catch (error) {
            console.error("[VISTORIA] Foto salva, mas log falhou:", error.message);
        }
        return res.status(201).json({ mensagem: "Foto de vistoria cadastrada com sucesso.", foto_vistoria: serializarFoto(foto) });
    } catch (error) {
        if (!registrada && arquivos) await removerFotoNaoRegistrada(arquivos);
        console.error("[VISTORIA] Falha ao cadastrar foto:", error.message);
        return res.status(error.status || 500).json({ mensagem: error.status ? error.message : "Erro ao cadastrar a foto de vistoria." });
    }
}

module.exports = { listarFotosVistoria, listarFotosPorOrdemServico, buscarFotoVistoriaPorId, criarFotoVistoria };
