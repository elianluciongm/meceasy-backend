const {
    sequelize, OrdemServico, PecaOS, Pecas, ServicoOS, Servico,
} = require("../models");
const { registrarLogOS, liberarEstoqueDaOrdem } = require("../services/ordemServico.service");
const { emitirOrdemAtualizada } = require("../socket");
const { enviarNotificacaoOrcamento } = require("../services/push.service");
const { resumoOrcamento, versaoOrcamento, gerarTokenOrcamento, validarTokenOrcamento, DURACAO_SEGUNDOS } = require("../services/orcamentoLink.service");

function falha(mensagem, status = 400) { const e = new Error(mensagem); e.status = status; return e; }
const pendente = ordem => ["PENDENTE", "ABERTA"].includes(ordem.status) && ordem.status_orcamento === "PENDENTE";

async function consultarResumo(ordem, transaction) {
    const [pecas, servicos] = await Promise.all([
        PecaOS.findAll({ where: { ordem_servico_id: ordem.id }, include: [{ model: Pecas, as: "peca", attributes: ["nome"] }], transaction }),
        ServicoOS.findAll({ where: { ordem_servico_id: ordem.id }, include: [{ model: Servico, as: "servico", attributes: ["descricao"] }], transaction }),
    ]);
    return resumoOrcamento(ordem, pecas, servicos);
}

// Rota autenticada: a oficina gera o link do orçamento JÁ SALVO.
async function criarLinkOrcamento(req, res) {
    try {
        const ordem = await OrdemServico.findByPk(req.params.id);
        if (!ordem) throw falha("OS não encontrada.", 404);
        if (!pendente(ordem)) throw falha("Somente orçamentos pendentes podem ser enviados para aprovação.", 409);
        const resumo = await consultarResumo(ordem);
        if (!resumo.pecas.length && !resumo.servicos.length) throw falha("Cadastre e salve pelo menos uma peça ou serviço antes de enviar o orçamento.");
        const token = gerarTokenOrcamento(resumo);
        res.set("Cache-Control", "no-store");
        return res.json({ token, valor_total: resumo.valor_total, validade_segundos: DURACAO_SEGUNDOS });
    } catch (error) {
        return res.status(error.status || 500).json({ mensagem: error.status ? error.message : "Não foi possível preparar o link de aprovação." });
    }
}

// A consulta não requer login. O token é recebido no CORPO da requisição,
// nunca no caminho/URL da API ou logs HTTP. Somente os itens e valores são públicos.
async function consultarOrcamento(req, res) {
    try {
        const dados = validarTokenOrcamento(req.body?.token);
        const ordem = await OrdemServico.findByPk(dados.os);
        if (!ordem) throw falha("Orçamento indisponível.", 404);
        const resumo = await consultarResumo(ordem);
        if (versaoOrcamento(resumo) !== dados.versao) throw falha("O orçamento foi atualizado. Peça à oficina um novo link.", 410);
        return res.json({
            os: resumo.id, pecas: resumo.pecas.map(({ id, ...item }) => item),
            servicos: resumo.servicos.map(({ id, ...item }) => item),
            valor_total: resumo.valor_total,
            status_orcamento: ordem.status_orcamento,
            permite_resposta: pendente(ordem),
        });
    } catch (error) {
        return res.status(error.status || 500).json({ mensagem: error.status ? error.message : "Não foi possível abrir o orçamento." });
    }
}

// Duplo clique ou link reutilizado não consegue alterar uma resposta já registrada.
async function responderOrcamentoPublico(req, res) {
    const resposta = req.body?.resposta;
    if (!["APROVADO", "REPROVADO"].includes(resposta)) return res.status(400).json({ mensagem: "Escolha aprovar ou recusar." });
    let dados;
    try { dados = validarTokenOrcamento(req.body?.token); }
    catch (error) { return res.status(error.status || 500).json({ mensagem: error.status ? error.message : "Link indisponível." }); }

    let transaction;
    try {
        transaction = await sequelize.transaction();
        const ordem = await OrdemServico.findByPk(dados.os, { transaction, lock: transaction.LOCK.UPDATE });
        if (!ordem) throw falha("Orçamento indisponível.", 404);
        if (!pendente(ordem)) throw falha("Este orçamento já foi respondido ou não está mais aguardando aprovação.", 409);
        const resumo = await consultarResumo(ordem, transaction);
        if (versaoOrcamento(resumo) !== dados.versao) throw falha("O orçamento foi alterado. Solicite um novo link à oficina.", 410);
        const aprovado = resposta === "APROVADO";
        await ordem.update({
            status_orcamento: resposta,
            data_resposta_orcamento: new Date(),
            observacao_cliente: null,
            status: aprovado ? "EM_ANDAMENTO" : "CANCELADA",
            motivo_cancelamento: aprovado ? null : "Orçamento recusado pelo cliente através do link de aprovação.",
        }, { transaction });
        if (!aprovado) await liberarEstoqueDaOrdem({ ordemServicoId: ordem.id, usuarioId: null, transaction });
        await registrarLogOS({
            ordemServicoId: ordem.id, usuarioId: null,
            acao: `${aprovado ? "ORÇAMENTO APROVADO" : "ORÇAMENTO REPROVADO"} PELO CLIENTE VIA LINK DE WHATSAPP. Valor apresentado: R$ ${resumo.valor_total}. Versão: ${dados.versao.slice(0, 12)}.`,
            transaction,
        });
        await transaction.commit();
        emitirOrdemAtualizada(ordem);
        enviarNotificacaoOrcamento({ ordem, aprovado }).catch(error => console.error("[PUSH] Resposta de orçamento:", error.message));
        return res.json({ mensagem: aprovado ? "Orçamento aprovado. A oficina foi informada." : "Orçamento recusado. A oficina foi informada.", status_orcamento: resposta });
    } catch (error) {
        if (transaction && !transaction.finished) await transaction.rollback();
        return res.status(error.status || 500).json({ mensagem: error.status ? error.message : "Não foi possível registrar sua resposta." });
    }
}
module.exports = { criarLinkOrcamento, consultarOrcamento, responderOrcamentoPublico };
