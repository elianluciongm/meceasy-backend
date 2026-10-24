const { Op } = require('sequelize');
const { LogOS, OrdemServico, Cliente, Veiculo, sequelize } = require('../models');

// Notificações internas vindas do histórico real: sem tabela extra e sem depender de push/VAPID.
// A aprovação manual nunca deve aparecer como se fosse uma resposta do cliente.
function selecionarAprovacoesCliente(logs, limite = 30) {
    const vistos = new Set();
    const notificacoes = [];
    for (const log of logs) {
        const ordem = log.ordem_servico;
        if (!ordem || vistos.has(ordem.id)) continue;
        vistos.add(ordem.id);
        // A aprovação mais recente da OS precisa ter sido feita pelo cliente.
        if (!String(log.acao || '').startsWith('ORÇAMENTO APROVADO PELO CLIENTE')) continue;
        notificacoes.push({
            id: `os-aprovacao-${log.id}`,
            ordem_servico_id: ordem.id,
            cliente: ordem.cliente?.nome || 'Cliente',
            veiculo: ordem.veiculo?.modelo || '',
            placa: ordem.veiculo?.placa || '',
            valor_total: ordem.valor_total,
            data: log.get ? (log.get('data_local') || log.data) : (log.data_local || log.data),
        });
        if (notificacoes.length >= limite) break;
    }
    return notificacoes;
}

async function listarNotificacoesOrcamento(req, res) {
    try {
        const logs = await LogOS.findAll({
            attributes: { include: [[
                sequelize.fn('to_char', sequelize.col('LogOS.data'), 'YYYY-MM-DD"T"HH24:MI:SS.MS'),
                'data_local',
            ]] },
            where: { acao: { [Op.like]: 'ORÇAMENTO APROVADO%' } },
            include: [{
                model: OrdemServico,
                as: 'ordem_servico',
                required: true,
                attributes: ['id', 'status', 'status_orcamento', 'valor_total'],
                where: {
                    status: { [Op.notIn]: ['ENCERRADA', 'CANCELADA'] },
                    status_orcamento: 'APROVADO',
                },
                include: [
                    { model: Cliente, as: 'cliente', attributes: ['nome'], required: false },
                    { model: Veiculo, as: 'veiculo', attributes: ['modelo', 'placa'], required: false },
                ],
            }],
            order: [['data', 'DESC'], ['id', 'DESC']],
            limit: 300,
        });
        res.json(selecionarAprovacoesCliente(logs));
    } catch (error) {
        console.error('[NOTIFICACOES] Erro ao listar aprovações:', error.message);
        res.status(500).json({ mensagem: 'Não foi possível carregar as notificações de orçamento.' });
    }
}

module.exports = { selecionarAprovacoesCliente, listarNotificacoesOrcamento };
