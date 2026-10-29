const { persistirPdfOrdemServico } = require("./pdf.controller");
const {
    sequelize,
    OrdemServico,
    Cliente,
    Veiculo,
    Usuario,
    Pecas,
    Servico,
    PecaOS,
    ServicoOS,
    LogOS,
} = require("../models");
const { converterDataHoraOficina, validarOrdemCronologica, validarDataNaoFutura } = require("../services/datasOs.service");
const {
    registrarLogOS,
    sincronizarPecas,
    sincronizarServicos,
    recalcularValorTotal,
    ajustarEstoque,
    liberarEstoqueDaOrdem,
} = require("../services/ordemServico.service");
const { emitirOrdemAtualizada, emitirOrdemCriada, emitirOrdemExcluida } = require("../socket");
const { enviarNotificacaoStatusOS, enviarNotificacaoOrcamento } = require("../services/push.service");

const STATUS_VALIDOS = [
    "PENDENTE",
    "ABERTA", // compatibilidade com registros antigos
    "EM_ANDAMENTO",
    "CONCLUIDA",
    "ENCERRADA",
    "CANCELADA",
];

const includesOrdem = [
    { model: Cliente, as: "cliente" },
    { model: Veiculo, as: "veiculo" },
    { model: Usuario, as: "usuario", attributes: { exclude: ["senha"] } },
    {
        model: PecaOS,
        as: "pecas_os",
        include: [{ model: Pecas, as: "peca" }],
    },
    {
        model: ServicoOS,
        as: "servicos_os",
        include: [{ model: Servico, as: "servico" }],
    },
    {
        model: LogOS,
        as: "logs",
        // O teste unitário simula apenas transações; no Sequelize real a hora
        // civil vem da coluna SQL, sem conversões de fuso no navegador.
        ...(typeof sequelize.fn === "function" && typeof sequelize.col === "function"
            ? { attributes: { include: [[sequelize.fn("to_char", sequelize.col("logs.data"), 'YYYY-MM-DD"T"HH24:MI:SS.MS'), "data_local"]] } }
            : {}),
        include: [{ model: Usuario, as: "usuario", attributes: ["id", "nome", "perfil"] }],
    },
];

function httpError(mensagem, status = 400) {
    const erro = new Error(mensagem);
    erro.status = status;
    return erro;
}

// Compara itens efetivamente persistidos: não basta comparar o valor total.
// Duas listas diferentes podem ter o mesmo preço e ainda exigir nova autorização.
async function assinaturaItensOrcamento(ordemId, transaction) {
    const [pecas, servicos] = await Promise.all([
        PecaOS.findAll({ where: { ordem_servico_id: ordemId }, transaction }),
        ServicoOS.findAll({ where: { ordem_servico_id: ordemId }, transaction }),
    ]);
    return JSON.stringify({
        pecas: pecas.map(item => [Number(item.id), Number(item.peca_id), Number(item.quantidade), Number(item.valor_unitario)]).sort((a, b) => a[0] - b[0]),
        servicos: servicos.map(item => [Number(item.id), Number(item.servico_id), Number(item.valor_servico)]).sort((a, b) => a[0] - b[0]),
    });
}

function formatarRegistroObservacao(texto, usuario) {
    const data = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    return `[${data} - ${usuario?.nome || "Usuário"}] ${String(texto).trim()}`;
}

async function validarRelacionamentos({ cliente_id, veiculo_id, usuario_id, transaction }) {
    if (cliente_id !== undefined) {
        const cliente = await Cliente.findByPk(cliente_id, { transaction });
        if (!cliente) throw httpError("Cliente não encontrado.", 404);
    }
    if (veiculo_id !== undefined) {
        const veiculo = await Veiculo.findByPk(veiculo_id, { transaction });
        if (!veiculo) throw httpError("Veículo não encontrado.", 404);
    }
    if (usuario_id !== undefined) {
        const usuario = await Usuario.findByPk(usuario_id, { transaction });
        if (!usuario) throw httpError("Usuário não encontrado.", 404);
    }
}

function validarKmEntrada(valor) {
    if (valor === undefined) return undefined;
    if (valor === null || String(valor).trim() === "") return null;
    const km = Number(valor);
    if (!Number.isSafeInteger(km) || km < 0 || km > 9999999) {
        throw httpError("Informe a quilometragem de entrada em km, como um número inteiro entre 0 e 9.999.999.");
    }
    return km;
}

function validarStatus(status, motivoCancelamento) {
    if (status !== undefined && !STATUS_VALIDOS.includes(status)) {
        throw httpError("Status da ordem de serviço inválido.");
    }
    if (status === "CANCELADA" && !String(motivoCancelamento || "").trim()) {
        throw httpError("Informe o motivo do cancelamento da ordem de serviço.");
    }
}

async function buscarCompleta(id, transaction = null) {
    return OrdemServico.findByPk(id, {
        include: includesOrdem,
        transaction,
    });
}

async function listarOrdensServico(req, res) {
    try {
        const ordens = await OrdemServico.findAll({
            include: includesOrdem,
            order: [["id", "ASC"]],
        });
        return res.status(200).json(ordens);
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao listar ordens de serviço.", erro: error.message });
    }
}

async function buscarOrdemServicoPorId(req, res) {
    try {
        const ordem = await buscarCompleta(req.params.id);
        if (!ordem) return res.status(404).json({ mensagem: "Ordem de serviço não encontrada." });
        return res.status(200).json(ordem);
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao buscar ordem de serviço.", erro: error.message });
    }
}

async function criarOrdemServico(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const {
            cliente_id,
            veiculo_id,
            solicitado,
            km_entrada,
            observacoes,
            nova_observacao,
            conclusao,
            status = "PENDENTE",
            data_criacao,
            orcamento_pdf,
            pecas = [],
            servicos = [],
        } = req.body;

        if (!cliente_id || !veiculo_id || !solicitado?.trim()) {
            throw httpError("Cliente, veículo e solicitação são obrigatórios.");
        }
        validarStatus(status, req.body.motivo_cancelamento);
        if (!["PENDENTE", "ABERTA"].includes(status)) {
            throw httpError("Uma nova ordem de serviço deve iniciar como PENDENTE.");
        }

        // O responsável pela abertura é sempre o usuário autenticado.
        const usuario_id = req.usuario.id;
        await validarRelacionamentos({ cliente_id, veiculo_id, usuario_id, transaction });

        const novaObservacaoTexto = String(nova_observacao || "").trim();
        const observacoesIniciais = novaObservacaoTexto
            ? formatarRegistroObservacao(novaObservacaoTexto, req.usuario)
            : (observacoes || null);

        const inicio = data_criacao ? converterDataHoraOficina(data_criacao, "Data e hora de início") : new Date();
        validarDataNaoFutura(inicio, "Data e hora de início");
        const novaOrdem = await OrdemServico.create(
            {
                cliente_id,
                veiculo_id,
                usuario_id,
                solicitado: solicitado.trim(),
                km_entrada: validarKmEntrada(km_entrada) ?? null,
                observacoes: observacoesIniciais,
                conclusao: String(conclusao || "").trim() || null,
                status,
                valor_total: 0,
                orcamento_pdf: orcamento_pdf || null,
                data_criacao: inicio,
                data_conclusao: status === "CONCLUIDA" || status === "ENCERRADA" ? new Date() : null,
                motivo_cancelamento: status === "CANCELADA" ? String(req.body.motivo_cancelamento).trim() : null,
            },
            { transaction }
        );

        await registrarLogOS({
            ordemServicoId: novaOrdem.id,
            usuarioId: req.usuario.id,
            acao: "ORDEM DE SERVIÇO CRIADA.",
            transaction,
        });

        if (novaObservacaoTexto) {
            await registrarLogOS({
                ordemServicoId: novaOrdem.id,
                usuarioId: req.usuario.id,
                acao: `DIAGNÓSTICO/OBSERVAÇÃO REGISTRADO: ${novaObservacaoTexto}`,
                transaction,
            });
        }

        await sincronizarPecas({ ordem: novaOrdem, itensDesejados: pecas, usuarioId: req.usuario.id, transaction });
        await sincronizarServicos({ ordem: novaOrdem, itensDesejados: servicos, usuarioId: req.usuario.id, transaction });

        const valorTotal = await recalcularValorTotal(novaOrdem.id, transaction);
        await novaOrdem.update({ valor_total: valorTotal }, { transaction });

        await transaction.commit();
        const ordemCompleta = await buscarCompleta(novaOrdem.id);
        emitirOrdemCriada(ordemCompleta);

        return res.status(201).json({
            mensagem: "Ordem de serviço criada com sucesso.",
            ordem_servico: ordemCompleta,
        });
    } catch (error) {
        await transaction.rollback();
        return res.status(error.status || 500).json({
            mensagem: error.status ? error.message : "Erro ao criar ordem de serviço.",
            erro: error.status ? undefined : error.message,
        });
    }
}

async function atualizarOrdemServico(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const ordem = await OrdemServico.findByPk(req.params.id, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
        if (!ordem) throw httpError("Ordem de serviço não encontrada.", 404);

        if (["ENCERRADA", "CANCELADA"].includes(ordem.status)) {
            throw httpError("Ordens encerradas ou canceladas são somente para consulta e não podem ser alteradas.");
        }

        const antes = ordem.toJSON();
        // A autorização não pode ser transferida silenciosamente para outro
        // cliente/veículo após o início do atendimento.
        if (ordem.status === "EM_ANDAMENTO" &&
            ((req.body.cliente_id !== undefined && Number(req.body.cliente_id) !== Number(ordem.cliente_id)) ||
             (req.body.veiculo_id !== undefined && Number(req.body.veiculo_id) !== Number(ordem.veiculo_id)))) {
            throw httpError("Cliente e veículo não podem ser trocados após o início do serviço.", 409);
        }
        const camposPermitidos = [
            "cliente_id",
            "veiculo_id",
            "solicitado",
            "observacoes",
            "km_entrada",
            "conclusao",
            "status",
            "orcamento_pdf",
            "motivo_cancelamento",
        ];
        const dados = {};
        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) dados[campo] = req.body[campo];
        }

        if (dados.km_entrada !== undefined) dados.km_entrada = validarKmEntrada(dados.km_entrada);
        if (dados.solicitado !== undefined && !String(dados.solicitado).trim()) {
            throw httpError("Solicitação é obrigatória.");
        }
        if (dados.solicitado !== undefined) dados.solicitado = String(dados.solicitado).trim();
        // Uma edição comum não pode alterar data/hora já registradas, nem mesmo
        // se um cliente antigo reenviar a data convertida com fuso incorreto.
        // Para corrigir uma data existente, é necessária intenção explícita.
        if (req.body.corrigir_data_criacao === true) {
            dados.data_criacao = converterDataHoraOficina(req.body.data_criacao, "Data e hora de início");
            validarDataNaoFutura(dados.data_criacao, "Data e hora de início");
        }
        const concluindoAgora = dados.status === "CONCLUIDA" && ordem.status !== "CONCLUIDA";
        if (req.body.corrigir_data_conclusao === true && !concluindoAgora &&
            (dados.status || ordem.status) !== "CONCLUIDA") {
            throw httpError("A conclusão só pode ser corrigida antes de entregar o veículo.");
        }
        if (concluindoAgora || req.body.corrigir_data_conclusao === true) {
            if (req.body.data_conclusao !== undefined && String(req.body.data_conclusao).trim()) {
                dados.data_conclusao = converterDataHoraOficina(req.body.data_conclusao, "Data e hora de conclusão");
                validarDataNaoFutura(dados.data_conclusao, "Data e hora de conclusão");
            } else if (req.body.corrigir_data_conclusao === true) {
                throw httpError("Informe a data e hora corrigidas de conclusão.");
            }
        }


        validarStatus(dados.status, dados.motivo_cancelamento ?? ordem.motivo_cancelamento);

        if (dados.status && dados.status !== ordem.status) {
            if (dados.status === "EM_ANDAMENTO" && ordem.status_orcamento !== "APROVADO") {
                throw httpError("A OS só pode entrar em andamento após a aprovação do orçamento pelo cliente.");
            }
            if (dados.status === "CONCLUIDA" && ordem.status !== "EM_ANDAMENTO") {
                throw httpError("A OS precisa estar em andamento antes de ser concluída.");
            }
            if (dados.status === "CONCLUIDA" && ordem.status_orcamento !== "APROVADO") {
                throw httpError("Há um orçamento sem aprovação. Solicite a nova autorização antes de concluir a OS.", 409);
            }
            if (dados.status === "ENCERRADA" && ordem.status !== "CONCLUIDA") {
                throw httpError("A ordem de serviço precisa estar concluída antes de ser encerrada.");
            }
        }

        const novaObservacaoTexto = String(req.body.nova_observacao || "").trim();
        if (novaObservacaoTexto) {
            const registro = formatarRegistroObservacao(novaObservacaoTexto, req.usuario);
            dados.observacoes = [ordem.observacoes, registro].filter(Boolean).join("\n\n");
        }

        // A conclusão pode ser escrita e salva como rascunho antes da finalização.
        // O portal e o documento compartilhado só a exibem após CONCLUIDA/ENCERRADA.
        if (dados.conclusao !== undefined) dados.conclusao = String(dados.conclusao || "").trim() || null;

        await validarRelacionamentos({
            cliente_id: dados.cliente_id,
            veiculo_id: dados.veiculo_id,
            transaction,
        });


        if (["CONCLUIDA", "ENCERRADA"].includes(dados.status) && !dados.data_conclusao && !ordem.data_conclusao) {
            dados.data_conclusao = new Date();
        }
        validarOrdemCronologica(dados.data_criacao || ordem.data_criacao, dados.data_conclusao || ordem.data_conclusao);
        if (dados.status === "CANCELADA") {
            dados.motivo_cancelamento = String(
                dados.motivo_cancelamento ?? ordem.motivo_cancelamento
            ).trim();
        } else if (dados.status && dados.status !== "CANCELADA") {
            dados.motivo_cancelamento = null;
        }

        const alterandoItens = Array.isArray(req.body.pecas) || Array.isArray(req.body.servicos);
        const assinaturaAnterior = alterandoItens ? await assinaturaItensOrcamento(ordem.id, transaction) : null;
        await ordem.update(dados, { transaction });

        if (Array.isArray(req.body.pecas)) {
            await sincronizarPecas({
                ordem,
                itensDesejados: req.body.pecas,
                usuarioId: req.usuario.id,
                transaction,
            });
        }
        if (Array.isArray(req.body.servicos)) {
            await sincronizarServicos({
                ordem,
                itensDesejados: req.body.servicos,
                usuarioId: req.usuario.id,
                transaction,
            });
        }

        if (alterandoItens) {
            const assinaturaNova = await assinaturaItensOrcamento(ordem.id, transaction);
            const alterouOrcamento = assinaturaNova !== assinaturaAnterior;
            if (alterouOrcamento && ["CONCLUIDA", "ENCERRADA"].includes(ordem.status)) {
                throw httpError("O serviço já foi concluído. Não é possível alterar seu orçamento.", 409);
            }
            if (alterouOrcamento && dados.status === "CONCLUIDA") {
                throw httpError("O orçamento foi alterado. Salve e solicite aprovação antes de concluir a OS.", 409);
            }
            const valorTotal = await recalcularValorTotal(ordem.id, transaction);
            await ordem.update({ valor_total: valorTotal }, { transaction });
            if (alterouOrcamento && ["APROVADO", "REPROVADO"].includes(antes.status_orcamento)) {
                // Não desfaz o atendimento nem a autorização anterior, apenas a
                // autorização da versão atual do orçamento, registrada no histórico.
                await ordem.update({ status_orcamento: "PENDENTE", data_resposta_orcamento: null }, { transaction });
                await registrarLogOS({
                    ordemServicoId: ordem.id, usuarioId: req.usuario.id, transaction,
                    acao: `ORÇAMENTO REVISTO PARA NOVA APROVAÇÃO. Situação anterior: ${antes.status_orcamento}; valor anterior: R$ ${Number(antes.valor_total || 0).toFixed(2)}; novo valor total: R$ ${Number(valorTotal).toFixed(2)}. O orçamento anterior não autoriza os novos itens.`,
                });
            }
        }

        if (dados.status === "CANCELADA" && antes.status !== "CANCELADA") {
            await liberarEstoqueDaOrdem({
                ordemServicoId: ordem.id,
                usuarioId: req.usuario.id,
                transaction,
            });
        }

        if (dados.status && dados.status !== antes.status) {
            await registrarLogOS({
                ordemServicoId: ordem.id,
                usuarioId: req.usuario.id,
                acao: `STATUS ALTERADO: ${antes.status} → ${dados.status}.`,
                transaction,
            });
        }

        if (novaObservacaoTexto) {
            await registrarLogOS({
                ordemServicoId: ordem.id,
                usuarioId: req.usuario.id,
                acao: `DIAGNÓSTICO/OBSERVAÇÃO REGISTRADO: ${novaObservacaoTexto}`,
                transaction,
            });
        }

        const camposGerais = ["cliente_id", "veiculo_id", "km_entrada", "solicitado", "conclusao", "data_criacao", "data_conclusao"];
        const alterouDadosGerais = camposGerais.some(
            (campo) => dados[campo] !== undefined && String(dados[campo] ?? "") !== String(antes[campo] ?? "")
        );
        if (alterouDadosGerais) {
            await registrarLogOS({
                ordemServicoId: ordem.id,
                usuarioId: req.usuario.id,
                acao: "DADOS DA ORDEM DE SERVIÇO ATUALIZADOS.",
                transaction,
            });
        }

        if (dados.status === "CANCELADA" && dados.motivo_cancelamento) {
            await registrarLogOS({
                ordemServicoId: ordem.id,
                usuarioId: req.usuario.id,
                acao: `ORDEM CANCELADA. MOTIVO: ${dados.motivo_cancelamento}`,
                transaction,
            });
        }

        await transaction.commit();
        // Registra o documento final em armazenamento privado sem reverter OS já encerrada.
        if (dados.status === "ENCERRADA" && antes.status !== "ENCERRADA") {
            try { await persistirPdfOrdemServico(ordem.id); }
            catch (pdfError) { console.error("[PDF] OS encerrada, documento pendente:", pdfError.message); }
        }
        const ordemCompleta = await buscarCompleta(ordem.id);

        emitirOrdemAtualizada(ordemCompleta);

        if (dados.status && dados.status !== antes.status) {
            enviarNotificacaoStatusOS(ordemCompleta).catch((error) => {
                console.error("[PUSH] Erro ao notificar mudança de status da OS:", error.message);
            });
        }

        return res.status(200).json({ mensagem: "Ordem de serviço atualizada com sucesso.", ordem_servico: ordemCompleta });
    } catch (error) {
        await transaction.rollback();
        return res.status(error.status || 500).json({
            mensagem: error.status ? error.message : "Erro ao atualizar ordem de serviço.",
            erro: error.status ? undefined : error.message,
        });
    }
}

// Registra a autorização recebida fora do portal, reutilizando os campos e logs da OS.
// Não simula autenticação, assinatura ou aceite digital do cliente.
async function aprovarOrcamentoManual(req, res) {
    const formas = {
        PRESENCIAL: "presencialmente",
        TELEFONE: "por telefone",
        WHATSAPP: "por WhatsApp",
    };
    const { forma_confirmacao, observacao } = req.body || {};
    if (!Object.hasOwn(formas, forma_confirmacao)) {
        return res.status(400).json({ mensagem: "Selecione como o cliente autorizou o orçamento." });
    }
    if (typeof observacao !== "undefined" && typeof observacao !== "string") {
        return res.status(400).json({ mensagem: "A observação deve ser um texto." });
    }
    const nota = String(observacao || "").replace(/[\r\n\t]+/g, " ").trim();
    if (nota.length > 250) {
        return res.status(400).json({ mensagem: "A observação deve ter até 250 caracteres." });
    }

    let transaction;
    try {
        transaction = await sequelize.transaction();
        const ordem = await OrdemServico.findByPk(req.params.id, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
        if (!ordem) throw httpError("Ordem de serviço não encontrada.", 404);
        if (!["PENDENTE", "ABERTA", "EM_ANDAMENTO"].includes(ordem.status) || ordem.status_orcamento !== "PENDENTE") {
            throw httpError("Este orçamento não está mais aguardando aprovação. Atualize a OS antes de tentar novamente.", 409);
        }
        const agora = new Date();
        await ordem.update({
            status_orcamento: "APROVADO",
            data_resposta_orcamento: agora,
            status: "EM_ANDAMENTO",
            motivo_cancelamento: null,
        }, { transaction });
        await registrarLogOS({
            ordemServicoId: ordem.id,
            usuarioId: req.usuario.id,
            acao: `ORÇAMENTO APROVADO MANUALMENTE PELA OFICINA (confirmação ${formas[forma_confirmacao]})${nota ? `. Observação: ${nota}` : "."} Registro administrativo, sem assinatura digital do cliente.`,
            transaction,
        });
        await transaction.commit();
        const ordemCompleta = await buscarCompleta(ordem.id);
        emitirOrdemAtualizada(ordemCompleta);
        enviarNotificacaoOrcamento({ ordem: ordemCompleta, aprovado: true }).catch((error) => {
            console.error("[PUSH] Falha ao informar aprovação manual:", error.message);
        });
        return res.status(200).json({
            mensagem: "Aprovação manual registrada. A OS está em andamento.",
            ordem_servico: ordemCompleta,
        });
    } catch (error) {
        if (transaction && !transaction.finished) await transaction.rollback();
        return res.status(error.status || 500).json({
            mensagem: error.status ? error.message : "Erro ao registrar aprovação manual.",
            erro: error.status ? undefined : error.message,
        });
    }
}

async function deletarOrdemServico(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const ordem = await OrdemServico.findByPk(req.params.id, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
        if (!ordem) throw httpError("Ordem de serviço não encontrada.", 404);

        if (!["PENDENTE", "ABERTA"].includes(ordem.status)) {
            throw httpError("Somente ordens pendentes/abertas podem ser excluídas. Conclua, encerre ou cancele as demais para preservar o histórico.");
        }

        const itensPeca = await PecaOS.findAll({
            where: { ordem_servico_id: ordem.id },
            transaction,
            lock: transaction.LOCK.UPDATE,
        });

        // Ao excluir uma OS, peças reservadas/baixadas por ela retornam ao estoque.
        for (const item of itensPeca) {
            await ajustarEstoque({
                pecaId: item.peca_id,
                delta: Number(item.quantidade),
                usuarioId: req.usuario.id,
                ordemServicoId: ordem.id,
                transaction,
            });
        }

        await ordem.destroy({ transaction });
        await transaction.commit();
        emitirOrdemExcluida(ordem);
        return res.status(200).json({ mensagem: "Ordem de serviço excluída com sucesso e estoque restaurado." });
    } catch (error) {
        await transaction.rollback();
        return res.status(error.status || 500).json({
            mensagem: error.status ? error.message : "Erro ao excluir ordem de serviço.",
            erro: error.status ? undefined : error.message,
        });
    }
}

module.exports = {
    listarOrdensServico,
    buscarOrdemServicoPorId,
    criarOrdemServico,
    atualizarOrdemServico,
    aprovarOrcamentoManual,
    deletarOrdemServico,
};
