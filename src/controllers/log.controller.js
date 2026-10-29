const { LogOS, LogPeca, Usuario, OrdemServico, Pecas, sequelize } = require("../models");
const { mostrarQuantidade } = require("../services/quantidades");
const horarioLocalSql = (modelo) => [
    sequelize.fn("to_char", sequelize.col(`${modelo}.data`), 'YYYY-MM-DD"T"HH24:MI:SS.MS'),
    "data_local",
];

async function listarLogs(req, res) {
    try {
        const [logsOS, logsPeca] = await Promise.all([
            LogOS.findAll({
                attributes: { include: [horarioLocalSql("LogOS")] },
                include: [
                    { model: Usuario, as: "usuario", attributes: ["id", "nome", "perfil"] },
                    { model: OrdemServico, as: "ordem_servico", attributes: ["id", "status"] },
                ],
                order: [["data", "DESC"], ["id", "DESC"]],
            }),
            LogPeca.findAll({
                attributes: { include: [horarioLocalSql("LogPeca")] },
                include: [
                    { model: Usuario, as: "usuario", attributes: ["id", "nome", "perfil"] },
                    { model: OrdemServico, as: "ordem_servico", attributes: ["id", "status"] },
                    { model: Pecas, as: "peca", attributes: ["id", "nome", "deleted_at"], paranoid: false },
                ],
                order: [["data", "DESC"], ["id", "DESC"]],
            }),
        ]);

        const unificados = [
            ...logsOS.map((log) => ({
                id: `os-${log.id}`,
                categoria: "ORDEM_SERVICO",
                data: log.data,
                data_local: log.get("data_local"),
                acao: log.acao,
                usuario: log.usuario,
                ordem_servico_id: log.ordem_servico_id,
                peca_id: null,
                peca: null,
            })),
            ...logsPeca.map((log) => ({
                id: `peca-${log.id}`,
                categoria: "ESTOQUE",
                data: log.data,
                data_local: log.get("data_local"),
                acao: `${log.tipo === "ENTRADA" ? "ENTRADA" : "SAÍDA"} DE ESTOQUE: ${log.peca?.nome || `Peça #${log.peca_id}`} - ${mostrarQuantidade(log.quantidade)} un.${log.peca?.deleted_at ? " (peça removida do cadastro)" : ""}`,
                usuario: log.usuario,
                ordem_servico_id: log.ordem_servico_id,
                peca_id: log.peca_id,
                peca: log.peca,
            })),
        ].sort((a, b) => new Date(b.data) - new Date(a.data));

        return res.status(200).json(unificados);
    } catch (error) {
        return res.status(500).json({ mensagem: "Erro ao listar logs do sistema.", erro: error.message });
    }
}

module.exports = { listarLogs };
