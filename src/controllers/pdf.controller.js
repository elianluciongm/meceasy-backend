const PDFDocument = require("pdfkit");

const {
    Cliente,
    Veiculo,
    OrdemServico,
} = require("../models");

function formatarValor(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function formatarData(data) {
    if (!data) return "-";

    return new Date(data).toLocaleDateString("pt-BR");
}

function traduzirStatus(status) {
    switch (status) {
        case "ABERTA":
            return "Aberta";
        case "EM_ANDAMENTO":
            return "Em andamento";
        case "CONCLUIDA":
            return "Concluída";
        case "CANCELADA":
            return "Cancelada";
        default:
            return status || "-";
    }
}

function traduzirStatusOrcamento(status) {
    switch (status) {
        case "PENDENTE":
            return "Pendente";
        case "APROVADO":
            return "Aprovado";
        case "REPROVADO":
            return "Reprovado";
        default:
            return "Pendente";
    }
}

function limparTexto(texto) {
    if (!texto) return "-";
    return String(texto);
}

function desenharTituloSecao(doc, titulo, y) {
    doc
        .fontSize(13)
        .fillColor("#0454a4")
        .font("Helvetica-Bold")
        .text(titulo, 50, y);

    doc
        .moveTo(50, y + 20)
        .lineTo(545, y + 20)
        .strokeColor("#e5e7eb")
        .lineWidth(1)
        .stroke();

    return y + 34;
}

function desenharLinhaInfo(doc, label, valor, x, y, largura = 240) {
    doc
        .fontSize(9)
        .fillColor("#6b7280")
        .font("Helvetica-Bold")
        .text(label, x, y, {
            width: largura,
        });

    doc
        .fontSize(11)
        .fillColor("#111827")
        .font("Helvetica")
        .text(valor || "-", x, y + 13, {
            width: largura,
        });

    return y + 34;
}

function desenharTextoGrande(doc, label, valor, x, y, largura = 495) {
    doc
        .fontSize(9)
        .fillColor("#6b7280")
        .font("Helvetica-Bold")
        .text(label, x, y);

    const textoY = y + 15;

    doc
        .fontSize(11)
        .fillColor("#111827")
        .font("Helvetica")
        .text(limparTexto(valor), x, textoY, {
            width: largura,
            align: "left",
            lineGap: 4,
        });

    return doc.y + 18;
}

function desenharBadge(doc, texto, x, y, corFundo, corTexto) {
    const largura = doc.widthOfString(texto) + 22;

    doc
        .roundedRect(x, y, largura, 22, 11)
        .fillColor(corFundo)
        .fill();

    doc
        .fontSize(9)
        .font("Helvetica-Bold")
        .fillColor(corTexto)
        .text(texto, x + 11, y + 7);

    return x + largura + 8;
}

function corStatusOS(status) {
    switch (status) {
        case "ABERTA":
            return {
                fundo: "#dbeafe",
                texto: "#1e40af",
            };
        case "EM_ANDAMENTO":
            return {
                fundo: "#fef3c7",
                texto: "#92400e",
            };
        case "CONCLUIDA":
            return {
                fundo: "#dcfce7",
                texto: "#166534",
            };
        case "CANCELADA":
            return {
                fundo: "#fee2e2",
                texto: "#991b1b",
            };
        default:
            return {
                fundo: "#f3f4f6",
                texto: "#374151",
            };
    }
}

function corStatusOrcamento(status) {
    switch (status) {
        case "APROVADO":
            return {
                fundo: "#dcfce7",
                texto: "#166534",
            };
        case "REPROVADO":
            return {
                fundo: "#fee2e2",
                texto: "#991b1b",
            };
        case "PENDENTE":
        default:
            return {
                fundo: "#fef3c7",
                texto: "#92400e",
            };
    }
}

async function buscarOrdemComDados(id) {
    const ordem = await OrdemServico.findByPk(id);

    if (!ordem) return null;

    const ordemJson = ordem.toJSON();

    const cliente = await Cliente.findByPk(ordemJson.cliente_id);
    const veiculo = await Veiculo.findByPk(ordemJson.veiculo_id);

    return {
        ...ordemJson,
        cliente: cliente ? cliente.toJSON() : null,
        veiculo: veiculo ? veiculo.toJSON() : null,
    };
}

async function gerarPdfOrdemServico(req, res) {
    try {
        const { id } = req.params;

        const ordem = await buscarOrdemComDados(id);

        if (!ordem) {
            return res.status(404).json({
                mensagem: "Ordem de serviço não encontrada.",
            });
        }

        const cliente = ordem.cliente;
        const veiculo = ordem.veiculo;

        const doc = new PDFDocument({
            size: "A4",
            margin: 50,
            bufferPages: true,
        });

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `inline; filename=ordem-servico-${ordem.id}.pdf`
        );

        doc.pipe(res);

        // Cabeçalho azul
        doc.rect(0, 0, 595.28, 105).fill("#0454a4");

        doc
            .font("Helvetica-Bold")
            .fontSize(26)
            .fillColor("#ffffff")
            .text("MecEasy", 50, 30);

        doc
            .font("Helvetica")
            .fontSize(11)
            .fillColor("#dbeafe")
            .text("Sistema de Gestão de Oficina Mecânica", 50, 62);

        doc
            .font("Helvetica-Bold")
            .fontSize(18)
            .fillColor("#ffffff")
            .text(`OS #${ordem.id}`, 430, 34, {
                width: 110,
                align: "right",
            });

        doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor("#dbeafe")
            .text(`Emitido em ${formatarData(new Date())}`, 390, 62, {
                width: 150,
                align: "right",
            });

        let y = 135;

        // Resumo
        doc
            .font("Helvetica-Bold")
            .fontSize(18)
            .fillColor("#111827")
            .text("Ordem de Serviço", 50, y);

        y += 34;

        const statusOS = corStatusOS(ordem.status);
        const statusOrcamento = corStatusOrcamento(
            ordem.status_orcamento || "PENDENTE"
        );

        let badgeX = 50;

        badgeX = desenharBadge(
            doc,
            `Status: ${traduzirStatus(ordem.status)}`,
            badgeX,
            y,
            statusOS.fundo,
            statusOS.texto
        );

        desenharBadge(
            doc,
            `Orçamento: ${traduzirStatusOrcamento(
                ordem.status_orcamento || "PENDENTE"
            )}`,
            badgeX,
            y,
            statusOrcamento.fundo,
            statusOrcamento.texto
        );

        y += 48;

        // Dados principais
        y = desenharTituloSecao(doc, "Dados principais", y);

        desenharLinhaInfo(doc, "Número da OS", String(ordem.id), 50, y);
        desenharLinhaInfo(
            doc,
            "Valor total",
            formatarValor(ordem.valor_total),
            305,
            y
        );

        y += 42;

        desenharLinhaInfo(
            doc,
            "Data de criação",
            formatarData(ordem.data_criacao || ordem.created_at),
            50,
            y
        );

        desenharLinhaInfo(
            doc,
            "Data de conclusão",
            formatarData(ordem.data_conclusao),
            305,
            y
        );

        y += 58;

        // Cliente
        y = desenharTituloSecao(doc, "Dados do cliente", y);

        desenharLinhaInfo(doc, "Nome", cliente?.nome || "-", 50, y);
        desenharLinhaInfo(doc, "CPF/CNPJ", cliente?.cpf_cnpj || "-", 305, y);

        y += 42;

        desenharLinhaInfo(doc, "Telefone", cliente?.telefone || "-", 50, y);
        desenharLinhaInfo(doc, "E-mail", cliente?.email || "-", 305, y);

        y += 58;

        // Veículo
        y = desenharTituloSecao(doc, "Dados do veículo", y);

        desenharLinhaInfo(doc, "Placa", veiculo?.placa || "-", 50, y);
        desenharLinhaInfo(doc, "Modelo", veiculo?.modelo || "-", 305, y);

        y += 42;

        y = desenharTextoGrande(
            doc,
            "Observações do veículo",
            veiculo?.observacoes || "-",
            50,
            y
        );

        // Verifica espaço
        if (y > 650) {
            doc.addPage();
            y = 60;
        }

        // Serviço
        y = desenharTituloSecao(doc, "Informações do serviço", y);

        y = desenharTextoGrande(
            doc,
            "Solicitação do cliente",
            ordem.solicitado,
            50,
            y
        );

        y = desenharTextoGrande(
            doc,
            "Observações da oficina",
            ordem.observacoes,
            50,
            y
        );

        y = desenharTextoGrande(
            doc,
            "Conclusão do serviço",
            ordem.conclusao,
            50,
            y
        );

        if (y > 650) {
            doc.addPage();
            y = 60;
        }

        // Orçamento
        y = desenharTituloSecao(doc, "Resposta do orçamento", y);

        desenharLinhaInfo(
            doc,
            "Status do orçamento",
            traduzirStatusOrcamento(ordem.status_orcamento || "PENDENTE"),
            50,
            y
        );

        desenharLinhaInfo(
            doc,
            "Data da resposta",
            formatarData(ordem.data_resposta_orcamento),
            305,
            y
        );

        y += 42;

        y = desenharTextoGrande(
            doc,
            "Observação do cliente",
            ordem.observacao_cliente || "-",
            50,
            y
        );

        // Rodapé
        const range = doc.bufferedPageRange();

        for (let i = range.start; i < range.start + range.count; i++) {
            doc.switchToPage(i);

            doc
                .moveTo(50, 790)
                .lineTo(545, 790)
                .strokeColor("#e5e7eb")
                .lineWidth(1)
                .stroke();

            doc
                .fontSize(8)
                .fillColor("#6b7280")
                .font("Helvetica")
                .text(
                    "Documento gerado automaticamente pelo MecEasy.",
                    50,
                    802,
                    {
                        width: 300,
                    }
                );

            doc
                .fontSize(8)
                .fillColor("#6b7280")
                .text(`Página ${i + 1} de ${range.count}`, 455, 802, {
                    width: 90,
                    align: "right",
                });
        }

        doc.end();
    } catch (error) {
        return res.status(500).json({
            mensagem: "Erro ao gerar PDF da ordem de serviço.",
            erro: error.message,
        });
    }
}

module.exports = {
    gerarPdfOrdemServico,
};