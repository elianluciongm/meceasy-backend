const jwt = require("jsonwebtoken");

const {
    sequelize,
    Cliente,
    Veiculo,
    VeiculoCliente,
    OrdemServico,
    FotoVistoria,
    Pecas,
    Servico,
    PecaOS,
    ServicoOS,
} = require("../models");
const { registrarLogOS, liberarEstoqueDaOrdem } = require("../services/ordemServico.service");

function limparDocumento(documento) {
    if (!documento) return "";
    return String(documento).replace(/\D/g, "");
}

async function loginClienteCpf(req, res) {
    try {
        const { cpf_cnpj } = req.body;

        if (!cpf_cnpj) {
            return res.status(400).json({
                mensagem: "CPF/CNPJ é obrigatório.",
            });
        }

        const documentoDigitado = limparDocumento(cpf_cnpj);

        const clientes = await Cliente.findAll();

        const cliente = clientes.find((item) => {
            return limparDocumento(item.cpf_cnpj) === documentoDigitado;
        });

        if (!cliente) {
            return res.status(404).json({
                mensagem: "Cliente não encontrado com este CPF/CNPJ.",
            });
        }

        const token = jwt.sign(
            {
                id: cliente.id,
                tipo: "CLIENTE",
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d",
            }
        );

        return res.status(200).json({
            mensagem: "Login do cliente realizado com sucesso.",
            token,
            cliente: {
                id: cliente.id,
                nome: cliente.nome,
                cpf_cnpj: cliente.cpf_cnpj,
                email: cliente.email,
                telefone: cliente.telefone,
            },
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao realizar login do cliente.",
            erro: error.message,
        });
    }
}

async function minhaAreaCliente(req, res) {
    try {
        const cliente = req.cliente;

        const vinculos = await VeiculoCliente.findAll({
            where: {
                cliente_id: cliente.id,
            },
            include: [
                {
                    model: Veiculo,
                    as: "veiculo",
                },
            ],
            order: [["id", "DESC"]],
        });

        const veiculos = vinculos
            .map((vinculo) => vinculo.veiculo)
            .filter((veiculo) => veiculo);

        const ordens = await OrdemServico.findAll({
            where: {
                cliente_id: cliente.id,
            },
            include: [
                {
                    model: Cliente,
                    as: "cliente",
                },
                {
                    model: Veiculo,
                    as: "veiculo",
                },
                {
                    model: FotoVistoria,
                    as: "fotos_vistoria",
                },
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
            ],
            order: [["id", "DESC"]],
        });

        return res.status(200).json({
            cliente,
            veiculos,
            ordens,
        });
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
        const { status_orcamento, observacao_cliente } = req.body;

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

        if (!["PENDENTE", "ABERTA"].includes(ordem.status)) {
            await transaction.rollback();
            return res.status(400).json({ mensagem: "Esta ordem de serviço não está mais aguardando aprovação de orçamento." });
        }

        const aprovado = status_orcamento === "APROVADO";
        const observacao = String(observacao_cliente || "").trim() || null;

        await ordem.update(
            {
                status_orcamento,
                observacao_cliente: observacao,
                data_resposta_orcamento: new Date(),
                status: aprovado ? "EM_ANDAMENTO" : "CANCELADA",
                motivo_cancelamento: aprovado
                    ? null
                    : `Orçamento reprovado pelo cliente${observacao ? `: ${observacao}` : "."}`,
            },
            { transaction }
        );

        if (!aprovado) {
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
                : `ORÇAMENTO REPROVADO PELO CLIENTE${observacao ? `: ${observacao}` : "."}`,
            transaction,
        });

        await transaction.commit();

        return res.status(200).json({
            mensagem: aprovado
                ? "Orçamento aprovado com sucesso."
                : "Orçamento reprovado com sucesso.",
            ordem,
        });
    } catch (error) {
        await transaction.rollback();
        return res.status(500).json({ mensagem: "Erro ao responder orçamento.", erro: error.message });
    }
}

module.exports = {
    loginClienteCpf,
    minhaAreaCliente,
    responderOrcamento,
};