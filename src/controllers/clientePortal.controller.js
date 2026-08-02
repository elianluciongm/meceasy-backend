const jwt = require("jsonwebtoken");

const {
    Cliente,
    Veiculo,
    VeiculoCliente,
    OrdemServico,
    FotoVistoria,
} = require("../models");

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
    try {
        const cliente = req.cliente;
        const { id } = req.params;
        const { status_orcamento, observacao_cliente } = req.body;

        if (!["APROVADO", "REPROVADO"].includes(status_orcamento)) {
            return res.status(400).json({
                mensagem: "Status do orçamento inválido.",
            });
        }

        const ordem = await OrdemServico.findOne({
            where: {
                id,
                cliente_id: cliente.id,
            },
        });

        if (!ordem) {
            return res.status(404).json({
                mensagem: "Ordem de serviço não encontrada para este cliente.",
            });
        }

        if (ordem.status_orcamento !== "PENDENTE") {
            return res.status(400).json({
                mensagem: "Este orçamento já foi respondido.",
            });
        }

        const novoStatusOS =
            status_orcamento === "APROVADO" ? "EM_ANDAMENTO" : "CANCELADA";

        await ordem.update({
            status_orcamento,
            observacao_cliente: observacao_cliente || null,
            data_resposta_orcamento: new Date(),
            status: novoStatusOS,
        });

        return res.status(200).json({
            mensagem:
                status_orcamento === "APROVADO"
                    ? "Orçamento aprovado com sucesso."
                    : "Orçamento reprovado com sucesso.",
            ordem,
        });
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao responder orçamento.",
            erro: error.message,
        });
    }
}

module.exports = {
    loginClienteCpf,
    minhaAreaCliente,
    responderOrcamento,
};