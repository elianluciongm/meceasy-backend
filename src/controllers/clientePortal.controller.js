const crypto = require("crypto");
const bcrypt = require("bcrypt");

const {
    sequelize,
    Cliente,
    Veiculo,
    VeiculoCliente,
    OrdemServico,
    Pecas,
    Servico,
    PecaOS,
    ServicoOS,
    LogOS,
} = require("../models");
const { registrarLogOS, liberarEstoqueDaOrdem } = require("../services/ordemServico.service");
const { enviarCodigoVerificacao } = require("../services/email.service");
const { emitirOrdemAtualizada, desconectarSessaoCliente } = require("../socket");
const { criarSessao, revogarSessao } = require("../services/clienteSessao.service");
const {
    obterChavePublicaVapid,
    salvarAssinatura,
    removerAssinatura,
    enviarNotificacaoOrcamento,
} = require("../services/push.service");

const CODIGO_EXPIRACAO_MINUTOS = 10;
const MAX_TENTATIVAS_CODIGO = 5;

function limparDocumento(documento) {
    if (!documento) return "";
    return String(documento).replace(/\D/g, "");
}

function gerarCodigoVerificacao() {
    return String(crypto.randomInt(100000, 1000000));
}

function dadosPublicosCliente(cliente) {
    return {
        id: cliente.id,
        nome: cliente.nome,
        cpf_cnpj: cliente.cpf_cnpj,
        email: cliente.email,
        telefone: cliente.telefone,
    };
}

async function localizarClientePorDocumento(cpfCnpj) {
    const documentoDigitado = limparDocumento(cpfCnpj);
    if (!documentoDigitado) return null;

    const clientes = await Cliente.findAll();

    return clientes.find((item) => {
        return limparDocumento(item.cpf_cnpj) === documentoDigitado;
    }) || null;
}

async function enviarNovoCodigo(cliente) {
    if (!cliente.email) {
        const erro = new Error("Este cliente não possui e-mail cadastrado.");
        erro.status = 400;
        throw erro;
    }

    if (cliente.codigo_verificacao_enviado_em) {
        const segundosDesdeEnvio = Math.floor(
            (Date.now() - new Date(cliente.codigo_verificacao_enviado_em).getTime()) / 1000
        );

        if (segundosDesdeEnvio < 60) {
            const erro = new Error(`Aguarde ${60 - segundosDesdeEnvio}s antes de solicitar outro código.`);
            erro.status = 429;
            throw erro;
        }
    }

    const codigo = gerarCodigoVerificacao();
    const hash = await bcrypt.hash(codigo, 10);
    const agora = new Date();
    const expiraEm = new Date(agora.getTime() + CODIGO_EXPIRACAO_MINUTOS * 60 * 1000);

    await cliente.update({
        codigo_verificacao_hash: hash,
        codigo_verificacao_expira_em: expiraEm,
        codigo_verificacao_tentativas: 0,
        codigo_verificacao_enviado_em: agora,
    });

    try {
        await enviarCodigoVerificacao({
            destinatario: cliente.email,
            nome: cliente.nome,
            codigo,
        });
    } catch (error) {
        await cliente.update({
            codigo_verificacao_hash: null,
            codigo_verificacao_expira_em: null,
            codigo_verificacao_tentativas: 0,
            codigo_verificacao_enviado_em: null,
        });
        throw error;
    }
}

async function loginClienteCpf(req, res) {
    try {
        const { cpf_cnpj } = req.body;

        if (!cpf_cnpj) {
            return res.status(400).json({
                mensagem: "CPF/CNPJ é obrigatório.",
            });
        }

        const cliente = await localizarClientePorDocumento(cpf_cnpj);

        if (!cliente) {
            return res.status(404).json({
                mensagem: "Cliente não encontrado com este CPF/CNPJ.",
            });
        }

        await enviarNovoCodigo(cliente);

        return res.status(200).json({
            mensagem: "Código de verificação enviado para o e-mail cadastrado.",
            requer_verificacao: true,
            cliente: {
                nome: cliente.nome,
                email_mascarado: mascararEmail(cliente.email),
            },
        });
    } catch (error) {
        return res.status(error.status || 500).json({
            mensagem: error.status ? error.message : "Erro ao solicitar código de verificação.",
            erro: error.status ? undefined : error.message,
        });
    }
}

async function verificarCodigoCliente(req, res) {
    try {
        const { cpf_cnpj, codigo } = req.body;

        if (!cpf_cnpj || !codigo) {
            return res.status(400).json({
                mensagem: "CPF/CNPJ e código de verificação são obrigatórios.",
            });
        }

        const cliente = await localizarClientePorDocumento(cpf_cnpj);

        if (!cliente) {
            return res.status(404).json({
                mensagem: "Cliente não encontrado com este CPF/CNPJ.",
            });
        }

        if (!cliente.codigo_verificacao_hash || !cliente.codigo_verificacao_expira_em) {
            return res.status(400).json({
                mensagem: "Não há um código de verificação válido. Solicite um novo código.",
            });
        }

        if (new Date(cliente.codigo_verificacao_expira_em).getTime() < Date.now()) {
            await cliente.update({
                codigo_verificacao_hash: null,
                codigo_verificacao_expira_em: null,
                codigo_verificacao_tentativas: 0,
            });

            return res.status(400).json({
                mensagem: "O código de verificação expirou. Solicite um novo código.",
            });
        }

        if (Number(cliente.codigo_verificacao_tentativas || 0) >= MAX_TENTATIVAS_CODIGO) {
            return res.status(429).json({
                mensagem: "Limite de tentativas atingido. Solicite um novo código.",
            });
        }

        const codigoValido = await bcrypt.compare(
            String(codigo).trim(),
            cliente.codigo_verificacao_hash
        );

        if (!codigoValido) {
            const tentativas = Number(cliente.codigo_verificacao_tentativas || 0) + 1;
            await cliente.update({
                codigo_verificacao_tentativas: tentativas,
            });

            return res.status(401).json({
                mensagem:
                    tentativas >= MAX_TENTATIVAS_CODIGO
                        ? "Código inválido. O limite de tentativas foi atingido; solicite um novo código."
                        : `Código inválido. Restam ${MAX_TENTATIVAS_CODIGO - tentativas} tentativa(s).`,
            });
        }

        // A sessão e a invalidação do código devem ser atômicas: se a tabela
        // cliente_sessao estiver indisponível, o código válido não é consumido.
        const transacao = await sequelize.transaction();
        let token;
        try {
            token = await criarSessao(cliente.id, { transaction: transacao });
            await cliente.update({
                codigo_verificacao_hash: null,
                codigo_verificacao_expira_em: null,
                codigo_verificacao_tentativas: 0,
            }, { transaction: transacao });
            await transacao.commit();
        } catch (erroSessao) {
            if (!transacao.finished) {
                try {
                    await transacao.rollback();
                } catch (erroRollback) {
                    console.error("[PORTAL] Falha ao reverter criação de sessão:", erroRollback.message);
                }
            }
            throw erroSessao;
        }

        return res.status(200).json({
            mensagem: "Acesso do cliente autorizado com sucesso.",
            token,
            cliente: dadosPublicosCliente(cliente),
        });
    } catch (error) {
        const codigoBanco = error?.original?.code || error?.parent?.code || error?.code;
        if (codigoBanco === "42P01") {
            console.error("[PORTAL] Tabela de sessões do cliente ausente. Execute a migração 2026-10-29-sessao-persistente-cliente.sql.");
        } else {
            console.error("[PORTAL] Erro ao verificar código de acesso:", error.message);
        }
        return res.status(503).json({
            mensagem: "Não foi possível concluir o acesso agora. Tente novamente em instantes.",
        });
    }
}

async function atualizarSessaoCliente(req, res) {
    try {
        // Clientes com JWT antigo são migrados para uma sessão persistente.
        // Se já usa a nova sessão, não duplica registros.
        const token = req.clienteSessaoLegada
            ? await criarSessao(req.cliente.id)
            : req.headers.authorization.slice(7);
        return res.json({ token });
    } catch (error) {
        console.error("[PORTAL] Erro ao atualizar sessão:", error.message);
        return res.status(503).json({ mensagem: "Não foi possível atualizar a sessão." });
    }
}

async function sairCliente(req, res) {
    try {
        await revogarSessao(req.clienteSessao);
        desconectarSessaoCliente(req.headers.authorization.slice(7));
        return res.status(204).send();
    } catch (error) {
        console.error("[PORTAL] Erro ao revogar sessão:", error.message);
        return res.status(503).json({ mensagem: "Não foi possível encerrar a sessão no servidor." });
    }
}

function mascararEmail(email) {
    const [usuario, dominio] = String(email || "").split("@");
    if (!usuario || !dominio) return "e-mail cadastrado";

    const inicio = usuario.slice(0, Math.min(2, usuario.length));
    return `${inicio}${"*".repeat(Math.max(1, usuario.length - inicio.length))}@${dominio}`;
}

async function obterChavePublicaPush(req, res) {
    const publicKey = obterChavePublicaVapid();

    if (!publicKey) {
        return res.status(503).json({
            mensagem: "Notificações do navegador ainda não estão configuradas.",
        });
    }

    return res.status(200).json({ publicKey });
}

async function cadastrarAssinaturaPush(req, res) {
    try {
        const subscription = req.body?.subscription;
        const registro = await salvarAssinatura(
            req.cliente.id,
            subscription,
            req.headers["user-agent"] || null
        );

        return res.status(201).json({
            mensagem: "Notificações do navegador ativadas com sucesso.",
            id: registro.id,
        });
    } catch (error) {
        return res.status(error.status || 500).json({
            mensagem: error.status ? error.message : "Erro ao ativar notificações do navegador.",
            erro: error.status ? undefined : error.message,
        });
    }
}

async function removerAssinaturaPush(req, res) {
    try {
        await removerAssinatura(req.cliente.id, req.body?.endpoint);

        return res.status(200).json({
            mensagem: "Assinatura de notificações removida com sucesso.",
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao remover assinatura de notificações.",
            erro: error.message,
        });
    }
}

function serializarOrdemParaCliente(ordem) {
    const dados = typeof ordem.toJSON === "function" ? ordem.toJSON() : { ...ordem };
    // Lista explícita de campos: nenhum diagnóstico, log ou anotação interna sai na API.
    const encerrada = ["CONCLUIDA", "ENCERRADA"].includes(dados.status);
    return {
        id: dados.id,
        status: dados.status,
        status_orcamento: dados.status_orcamento,
        solicitado: dados.solicitado,
        conclusao: encerrada ? (dados.conclusao || null) : null,
        data_criacao: dados.data_criacao || dados.created_at || null,
        data_conclusao: encerrada ? dados.data_conclusao || null : null,
        data_resposta_orcamento: dados.data_resposta_orcamento || null,
        valor_total: dados.valor_total,
        aprovacao_manual: dados.status_orcamento === "APROVADO" && [...(dados.logs || [])]
            .filter(log => /^(ORÇAMENTO APROVADO MANUALMENTE|ORÇAMENTO APROVADO PELO CLIENTE|ORÇAMENTO REVISTO PARA NOVA APROVAÇÃO)/.test(String(log.acao || "")))
            .sort((a, b) => Number(b.id) - Number(a.id))[0]?.acao?.startsWith("ORÇAMENTO APROVADO MANUALMENTE") === true,
        veiculo: dados.veiculo ? { id: dados.veiculo.id, placa: dados.veiculo.placa, modelo: dados.veiculo.modelo } : null,
        pecas_os: (dados.pecas_os || []).map((item) => ({
            id: item.id, quantidade: item.quantidade, valor_unitario: item.valor_unitario,
            peca: item.peca ? { nome: String(item.peca.nome || "").replace(/^\[Compra direta\]\s*/i, "") } : null,
        })),
        servicos_os: (dados.servicos_os || []).map((item) => ({
            id: item.id, valor_servico: item.valor_servico,
            servico: item.servico ? { descricao: String(item.servico.descricao || "").replace(/^\[Avulso\]\s*/i, "") } : null,
        })),
    };
}

async function minhaAreaCliente(req, res) {
    try {
        const cliente = req.cliente;

        const vinculos = await VeiculoCliente.findAll({
            where: { cliente_id: cliente.id },
            include: [{ model: Veiculo, as: "veiculo" }],
            order: [["id", "DESC"]],
        });

        const veiculos = vinculos.map((vinculo) => vinculo.veiculo).filter(Boolean).map((veiculo) => ({ id: veiculo.id, placa: veiculo.placa, modelo: veiculo.modelo }));

        const ordens = await OrdemServico.findAll({
            where: { cliente_id: cliente.id },
            include: [
                { model: Cliente, as: "cliente" },
                { model: Veiculo, as: "veiculo" },
                { model: PecaOS, as: "pecas_os", include: [{ model: Pecas, as: "peca" }] },
                { model: ServicoOS, as: "servicos_os", include: [{ model: Servico, as: "servico" }] },
                { model: LogOS, as: "logs", attributes: ["acao"] },
            ],
            order: [["id", "DESC"]],
        });

        const ordensSeguras = ordens.map(serializarOrdemParaCliente);
        return res.status(200).json({ cliente: dadosPublicosCliente(cliente), veiculos, ordens: ordensSeguras });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao carregar área do cliente.",
            erro: error.message,
        });
    }
}

async function responderOrcamento(req, res) {
    const transaction = await sequelize.transaction();
    try {
        const cliente = req.cliente;
        const { id } = req.params;
        const { status_orcamento } = req.body || {};

        if (!["APROVADO", "REPROVADO"].includes(status_orcamento)) {
            await transaction.rollback();
            return res.status(400).json({ mensagem: "Status do orçamento inválido." });
        }

        const ordem = await OrdemServico.findOne({
            where: { id, cliente_id: cliente.id },
            transaction,
            lock: transaction.LOCK.UPDATE,
        });

        if (!ordem) {
            await transaction.rollback();
            return res.status(404).json({ mensagem: "Ordem de serviço não encontrada para este cliente." });
        }

        if (ordem.status_orcamento !== "PENDENTE") {
            await transaction.rollback();
            return res.status(400).json({ mensagem: "Este orçamento já foi respondido." });
        }

        if (!["PENDENTE", "ABERTA", "EM_ANDAMENTO"].includes(ordem.status)) {
            await transaction.rollback();
            return res.status(400).json({ mensagem: "Esta ordem de serviço não está mais aguardando aprovação de orçamento." });
        }

        const aprovado = status_orcamento === "APROVADO";

        await ordem.update(
            {
                status_orcamento,
                data_resposta_orcamento: new Date(),
                status: aprovado ? "EM_ANDAMENTO" : (ordem.status === "EM_ANDAMENTO" ? "EM_ANDAMENTO" : "CANCELADA"),
                motivo_cancelamento: aprovado ? null : "Orçamento recusado pelo cliente.",
            },
            { transaction }
        );

        if (!aprovado && ordem.status === "CANCELADA") {
            await liberarEstoqueDaOrdem({
                ordemServicoId: ordem.id,
                usuarioId: null,
                transaction,
            });
        }

        await registrarLogOS({
            ordemServicoId: ordem.id,
            usuarioId: null,
            acao: aprovado
                ? "ORÇAMENTO APROVADO PELO CLIENTE."
                : "ORÇAMENTO REPROVADO PELO CLIENTE.",
            transaction,
        });

        await transaction.commit();
        emitirOrdemAtualizada(ordem);
        enviarNotificacaoOrcamento({ ordem, aprovado }).catch((error) => {
            console.error("[PUSH] Erro ao notificar resposta do orçamento:", error.message);
        });

        return res.status(200).json({
            mensagem: aprovado ? "Orçamento aprovado com sucesso." : "Orçamento reprovado com sucesso.",
            ordem: serializarOrdemParaCliente(ordem),
        });
    } catch (error) {
        await transaction.rollback();
        return res.status(500).json({ mensagem: "Erro ao responder orçamento.", erro: error.message });
    }
}

module.exports = {
    loginClienteCpf,
    verificarCodigoCliente,
    atualizarSessaoCliente,
    sairCliente,
    minhaAreaCliente,
    responderOrcamento,
    obterChavePublicaPush,
    cadastrarAssinaturaPush,
    removerAssinaturaPush,
    serializarOrdemParaCliente,
};
