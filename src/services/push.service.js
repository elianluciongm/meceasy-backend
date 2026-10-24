const webpush = require("web-push");
const { ClientePushSubscription } = require("../models");

let pushConfigurado = false;

function configurarWebPush() {
    const subject = process.env.VAPID_SUBJECT || "mailto:noreply@meceasy.com.br";
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;

    if (!publicKey || !privateKey) {
        pushConfigurado = false;
        return false;
    }

    try {
        webpush.setVapidDetails(subject, publicKey, privateKey);
        pushConfigurado = true;
        return true;
    } catch (error) {
        pushConfigurado = false;
        console.error("[PUSH] Chaves VAPID inválidas:", error.message);
        return false;
    }
}

function obterChavePublicaVapid() {
    return pushConfigurado ? process.env.VAPID_PUBLIC_KEY : null;
}

function validarAssinatura(subscription) {
    return Boolean(
        subscription &&
        typeof subscription.endpoint === "string" &&
        subscription.endpoint.startsWith("https://") &&
        subscription.keys &&
        typeof subscription.keys.p256dh === "string" &&
        typeof subscription.keys.auth === "string"
    );
}

async function salvarAssinatura(clienteId, subscription, userAgent = null) {
    if (!validarAssinatura(subscription)) {
        const error = new Error("Assinatura de notificação inválida.");
        error.status = 400;
        throw error;
    }

    const [registro] = await ClientePushSubscription.findOrCreate({
        where: { endpoint: subscription.endpoint },
        defaults: {
            cliente_id: clienteId,
            endpoint: subscription.endpoint,
            p256dh: subscription.keys.p256dh,
            auth: subscription.keys.auth,
            user_agent: userAgent,
        },
    });

    if (
        registro.cliente_id !== clienteId ||
        registro.p256dh !== subscription.keys.p256dh ||
        registro.auth !== subscription.keys.auth ||
        registro.user_agent !== userAgent
    ) {
        await registro.update({
            cliente_id: clienteId,
            p256dh: subscription.keys.p256dh,
            auth: subscription.keys.auth,
            user_agent: userAgent,
        });
    }

    return registro;
}

async function removerAssinatura(clienteId, endpoint) {
    if (!endpoint) return;

    await ClientePushSubscription.destroy({
        where: {
            cliente_id: clienteId,
            endpoint,
        },
    });
}

async function enviarPushParaCliente(clienteId, payload) {
    if (!pushConfigurado) {
        return { enviado: false, motivo: "VAPID não configurado." };
    }

    const assinaturas = await ClientePushSubscription.findAll({
        where: { cliente_id: clienteId },
    });

    if (!assinaturas.length) {
        return { enviado: false, motivo: "Cliente sem assinatura de push." };
    }

    const dados = JSON.stringify(payload);
    let enviadas = 0;

    for (const assinatura of assinaturas) {
        const subscription = {
            endpoint: assinatura.endpoint,
            keys: {
                p256dh: assinatura.p256dh,
                auth: assinatura.auth,
            },
        };

        try {
            await webpush.sendNotification(subscription, dados, {
                TTL: 60,
                urgency: "high",
            });
            enviadas += 1;
        } catch (error) {
            const statusCode = Number(error.statusCode || 0);

            if (statusCode === 404 || statusCode === 410) {
                await assinatura.destroy();
            } else {
                console.error(
                    `[PUSH] Falha ao enviar para cliente ${clienteId}:`,
                    error.message
                );
            }
        }
    }

    return { enviado: enviadas > 0, quantidade: enviadas };
}

function montarMensagemStatusOS(ordem) {
    const id = ordem.id;

    switch (ordem.status) {
        case "PENDENTE":
            return {
                title: "MecEasy - OS aguardando aprovação",
                body: `A OS #${id} está aguardando as próximas etapas do atendimento.`,
            };
        case "ABERTA":
            return {
                title: "MecEasy - OS aberta",
                body: `A OS #${id} foi aberta e está aguardando atendimento.`,
            };
        case "EM_ANDAMENTO":
            return {
                title: "MecEasy - Veículo em manutenção",
                body: `A OS #${id} entrou em andamento. Seu veículo está em manutenção.`,
            };
        case "CONCLUIDA":
            return {
                title: "MecEasy - Serviço concluído",
                body: `O serviço da OS #${id} foi concluído.`,
            };
        case "ENCERRADA":
            return {
                title: "MecEasy - Ordem encerrada",
                body: `A OS #${id} foi encerrada.`,
            };
        case "CANCELADA":
            return {
                title: "MecEasy - Ordem cancelada",
                body: `A OS #${id} foi cancelada${ordem.motivo_cancelamento ? `: ${ordem.motivo_cancelamento}` : "."}`,
            };
        default:
            return {
                title: "MecEasy - Ordem atualizada",
                body: `A OS #${id} teve seu status atualizado para ${ordem.status || "atualizado"}.`,
            };
    }
}

async function enviarNotificacaoStatusOS(ordem) {
    const mensagem = montarMensagemStatusOS(ordem);

    return enviarPushParaCliente(ordem.cliente_id, {
        title: mensagem.title,
        body: mensagem.body,
        tag: `meceasy-os-${ordem.id}`,
        data: {
            tipo: "OS_STATUS",
            ordemId: ordem.id,
            status: ordem.status,
            url: "/cliente/area",
        },
    });
}

async function enviarNotificacaoOrcamento({ ordem, aprovado }) {
    return enviarPushParaCliente(ordem.cliente_id, {
        title: aprovado
            ? "MecEasy - Orçamento aprovado"
            : "MecEasy - Orçamento reprovado",
        body: aprovado
            ? `O orçamento da OS #${ordem.id} foi aprovado e o serviço entrou em andamento.`
            : `O orçamento da OS #${ordem.id} foi reprovado e a ordem de serviço foi cancelada.`,
        tag: `meceasy-os-${ordem.id}`,
        data: {
            tipo: "ORCAMENTO",
            ordemId: ordem.id,
            status: ordem.status,
            statusOrcamento: ordem.status_orcamento,
            url: "/cliente/area",
        },
    });
}

function verificarConfiguracaoPush() {
    const configurado = configurarWebPush();

    if (configurado) {
        console.log("[PUSH] Web Push configurado com VAPID.");
    } else {
        console.warn("[PUSH] VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY não configurados. Notificações do navegador desabilitadas.");
    }

    return configurado;
}

module.exports = {
    verificarConfiguracaoPush,
    obterChavePublicaVapid,
    salvarAssinatura,
    removerAssinatura,
    enviarNotificacaoStatusOS,
    enviarNotificacaoOrcamento,
};
