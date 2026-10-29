const PDFDocument = require("pdfkit");
const { mostrarQuantidade } = require("../services/quantidades");
const {
    OrdemServico,
    sequelize,
    Cliente,
    Veiculo,
    Pecas,
    Servico,
    PecaOS,
    ServicoOS,
    LogOS,
    Usuario,
} = require("../models");

function formatarValor(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarData(data) {
    if (!data) return "-";
    const valor = new Date(data);
    return Number.isNaN(valor.getTime()) ? "-" : valor.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

function formatarDataHora(data) {
    if (!data) return "-";
    const valor = new Date(data);
    return Number.isNaN(valor.getTime()) ? "-" : valor.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

function formatarHorarioCivilBanco(valor) {
    // Dados de log são gravados como hora local (timestamp without time zone).
    const partes = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(valor || ""));
    if (!partes) return "-";
    return `${partes[3]}/${partes[2]}/${partes[1]} ${partes[4]}:${partes[5]}`;
}

function traduzirStatus(status) {
    const mapa = {
        PENDENTE: "Pendente",
        ABERTA: "Aberta",
        EM_ANDAMENTO: "Em andamento",
        CONCLUIDA: "Concluída",
        ENCERRADA: "Encerrada",
        CANCELADA: "Cancelada",
    };
    return mapa[status] || status || "-";
}

function traduzirStatusOrcamento(status) {
    const mapa = { PENDENTE: "Pendente", APROVADO: "Aprovado", REPROVADO: "Reprovado" };
    return mapa[status] || "Pendente";
}

function garantirEspaco(doc, y, necessario = 90) {
    // Reserva área fixa para rodapé. Nunca imprimir itens sob número da página.
    if (y + necessario > 730) {
        doc.addPage();
        return 55;
    }
    return y;
}

function tituloSecao(doc, titulo, y) {
    y = garantirEspaco(doc, y, 50);
    doc.roundedRect(50, y + 2, 4, 15, 2).fill("#0870c7");
    doc.font("Helvetica-Bold").fontSize(12.5).fillColor("#143c68").text(titulo, 62, y);
    doc.moveTo(50, y + 22).lineTo(545, y + 22).strokeColor("#e3eaf2").lineWidth(0.8).stroke();
    return y + 35;
}

function linhaInfo(doc, label, valor, x, y, largura = 235) {
    doc.font("Helvetica-Bold").fontSize(8).fillColor("#5b6b7e").text(label.toUpperCase(), x, y, { width: largura });
    doc.font("Helvetica").fontSize(10).fillColor("#172b45").text(String(valor ?? "-"), x, y + 12, {
        width: largura, height: 24, ellipsis: true,
    });
}

function textoGrande(doc, label, valor, y) {
    y = garantirEspaco(doc, y, 60);
    doc.font("Helvetica-Bold").fontSize(8).fillColor("#5b6b7e").text(label.toUpperCase(), 50, y);
    doc.font("Helvetica").fontSize(10).fillColor("#172b45").text(String(valor || "-"), 50, y + 14, {
        width: 495,
        lineGap: 3,
    });
    return doc.y + 14;
}

function cabecalhoTabela(doc, colunas, y) {
    doc.rect(50, y, 495, 22).fill("#eef4fb");
    colunas.forEach((coluna) => {
        doc.font("Helvetica-Bold").fontSize(8).fillColor("#374151").text(coluna.titulo, coluna.x, y + 7, {
            width: coluna.largura,
            align: coluna.align || "left",
        });
    });
    return y + 26;
}

function linhaTabela(doc, valores, colunas, y) {
    // A altura acompanha descrições longas; evita sobrepor a linha seguinte.
    const alturas = valores.map((valor, indice) => {
        doc.font("Helvetica").fontSize(9);
        // heightOfString está disponível no PDFKit; aproximação apenas para geradores simulados em testes.
        return typeof doc.heightOfString === "function"
            ? doc.heightOfString(String(valor ?? "-"), { width: colunas[indice].largura, align: colunas[indice].align || "left" })
            : Math.max(11, Math.ceil(String(valor ?? "-").length / Math.max(1, Math.floor(colunas[indice].largura / 5))) * 11);
    });
    const altura = Math.max(26, ...alturas.map(alturaTexto => alturaTexto + 12));
    y = garantirEspaco(doc, y, altura + 4);
    valores.forEach((valor, indice) => {
        const coluna = colunas[indice];
        doc.font("Helvetica").fontSize(9).fillColor("#172b45").text(String(valor ?? "-"), coluna.x, y + 5, {
            width: coluna.largura, align: coluna.align || "left",
        });
    });
    doc.moveTo(50, y + altura).lineTo(545, y + altura).strokeColor("#e6edf5").lineWidth(0.5).stroke();
    return y + altura + 3;
}

async function buscarOrdemComDados(id) {
    return OrdemServico.findByPk(id, {
        include: [
            { model: Cliente, as: "cliente" },
            { model: Veiculo, as: "veiculo" },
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
                ...(typeof sequelize?.fn === "function" && typeof sequelize?.col === "function"
                    ? { attributes: { include: [[sequelize.fn("to_char", sequelize.col("logs.data"), 'YYYY-MM-DD"T"HH24:MI:SS.MS'), "data_local"]] } }
                    : {}),
                include: [{ model: Usuario, as: "usuario", attributes: ["id", "nome"] }],
            },
        ],
    });
}

const fsp = require("node:fs/promises");
const { salvarAtomicamente, caminhoPdf } = require("../services/arquivo.service");
const { urlPdfCompartilhado, verificarPdf } = require("../services/acessoArquivos.service");

function versaoDaOS(ordem) {
    const ms = new Date(ordem.updated_at || ordem.updatedAt || ordem.data_criacao || ordem.created_at).getTime();
    if (!Number.isSafeInteger(ms) || ms <= 0) throw new Error("Data de atualização da OS inválida.");
    return String(ms);
}

function escreverConteudoPdf(doc, ordem) {
        // Cabeçalho limpo: ordem, etapa e data de emissão identificáveis à primeira vista.
        doc.rect(0, 0, 595.28, 112).fill("#103b66");
        doc.rect(0, 105, 595.28, 7).fill("#1688d6");
        doc.font("Helvetica-Bold").fontSize(25).fillColor("#ffffff").text("MecEasy", 50, 22);
        doc.font("Helvetica").fontSize(9.5).fillColor("#c6e1fa").text("ORDEM DE SERVIÇO  |  DOCUMENTO DO ATENDIMENTO", 50, 60);
        doc.font("Helvetica-Bold").fontSize(21).fillColor("#ffffff").text(`OS #${ordem.id}`, 395, 26, { width: 150, align: "right" });
        doc.font("Helvetica").fontSize(9).fillColor("#c6e1fa").text(`Emitido em ${formatarData(new Date())}`, 383, 65, { width: 162, align: "right" });

        let y = 130;
        y = tituloSecao(doc, "Situação do atendimento", y);
        linhaInfo(doc, "Status da OS", traduzirStatus(ordem.status), 50, y);
        linhaInfo(doc, "Status do orçamento", traduzirStatusOrcamento(ordem.status_orcamento), 305, y);
        y += 38;
        linhaInfo(doc, "Data de início", formatarDataHora(ordem.data_criacao || ordem.created_at), 50, y);
        linhaInfo(doc, "Data de conclusão", formatarDataHora(ordem.data_conclusao), 305, y);
        y += 52;

        y = tituloSecao(doc, "Cliente e veículo", y);
        linhaInfo(doc, "Cliente", ordem.cliente?.nome || "-", 50, y);
        linhaInfo(doc, "CPF/CNPJ", ordem.cliente?.cpf_cnpj || "-", 305, y);
        y += 38;
        linhaInfo(doc, "Telefone", ordem.cliente?.telefone || "-", 50, y);
        linhaInfo(doc, "E-mail", ordem.cliente?.email || "-", 305, y);
        y += 38;
        linhaInfo(doc, "Placa", ordem.veiculo?.placa || "-", 50, y);
        linhaInfo(doc, "Modelo", ordem.veiculo?.modelo || "-", 305, y);
        y += 52;

        y = tituloSecao(doc, "Atendimento", y);
        y = textoGrande(doc, "Solicitação do cliente", ordem.solicitado, y);
        // Este mesmo PDF é compartilhável: diagnósticos e notas internos não entram no documento.
        if (["CONCLUIDA", "ENCERRADA"].includes(ordem.status)) {
            y = textoGrande(doc, "Conclusão", ordem.conclusao, y);
        }

        y = tituloSecao(doc, "Peças utilizadas / orçadas", y);
        const colPecas = [
            { titulo: "Peça", x: 50, largura: 230 },
            { titulo: "Qtd.", x: 290, largura: 45, align: "right" },
            { titulo: "Valor unit.", x: 350, largura: 85, align: "right" },
            { titulo: "Subtotal", x: 450, largura: 95, align: "right" },
        ];
        y = cabecalhoTabela(doc, colPecas, y);
        if (!ordem.pecas_os?.length) {
            y = linhaTabela(doc, ["Nenhuma peça adicionada", "", "", ""], colPecas, y);
        } else {
            for (const item of ordem.pecas_os) {
                const subtotal = Number(item.quantidade) * Number(item.valor_unitario);
                y = linhaTabela(
                    doc,
                    [(item.peca?.nome || `Peça #${item.peca_id}`).replace("[Compra direta] ", ""), mostrarQuantidade(item.quantidade), formatarValor(item.valor_unitario), formatarValor(subtotal)],
                    colPecas,
                    y
                );
            }
        }

        y = tituloSecao(doc, "Mão de obra e serviços", y + 12);
        const colServicos = [
            { titulo: "Serviço", x: 50, largura: 360 },
            { titulo: "Valor", x: 430, largura: 115, align: "right" },
        ];
        y = cabecalhoTabela(doc, colServicos, y);
        if (!ordem.servicos_os?.length) {
            y = linhaTabela(doc, ["Nenhum serviço adicionado", ""], colServicos, y);
        } else {
            for (const item of ordem.servicos_os) {
                y = linhaTabela(doc, [(item.servico?.descricao || `Serviço #${item.servico_id}`).replace("[Avulso] ", ""), formatarValor(item.valor_servico)], colServicos, y);
            }
        }

        // Quadro de valores separado, com subtotais para rápida conferência pelo cliente.
        const subtotalPecas = (ordem.pecas_os || []).reduce((total, item) => total + Number(item.quantidade) * Number(item.valor_unitario), 0);
        const subtotalServicos = (ordem.servicos_os || []).reduce((total, item) => total + Number(item.valor_servico), 0);
        y = garantirEspaco(doc, y + 15, 108);
        doc.roundedRect(50, y, 495, 94, 8).fill("#edf5fd");
        doc.font("Helvetica-Bold").fontSize(9).fillColor("#455d78").text("RESUMO DOS VALORES", 65, y + 12);
        doc.font("Helvetica").fontSize(9).fillColor("#425976").text(`Peças: ${formatarValor(subtotalPecas)}   |   Mão de obra: ${formatarValor(subtotalServicos)}`, 65, y + 32, { width: 465 });
        doc.moveTo(65, y + 52).lineTo(530, y + 52).strokeColor("#c8dced").stroke();
        doc.font("Helvetica-Bold").fontSize(10).fillColor("#153c68").text("VALOR TOTAL", 65, y + 67);
        doc.font("Helvetica-Bold").fontSize(18).fillColor("#075aab").text(formatarValor(ordem.valor_total), 310, y + 61, { width: 220, align: "right" });
        y += 114;

        if (ordem.status === "CANCELADA") {
            y = tituloSecao(doc, "Cancelamento", y);
            y = textoGrande(doc, "Motivo do cancelamento", ordem.motivo_cancelamento || "-", y);
        }

        const logManual = (ordem.logs || [])
            .filter((log) => String(log.acao || "").startsWith("ORÇAMENTO APROVADO MANUALMENTE"))
            .sort((a, b) => new Date(b.data) - new Date(a.data))[0];
        y = tituloSecao(doc, "Aprovação do orçamento", y);
        linhaInfo(doc, "Orçamento", traduzirStatusOrcamento(ordem.status_orcamento), 50, y);
        linhaInfo(doc, "Data da resposta", formatarDataHora(ordem.data_resposta_orcamento), 305, y);
        y += 40;
        const respostaViaLink = (ordem.logs || []).some(log => /ORÇAMENTO (APROVADO|REPROVADO).*VIA LINK DE WHATSAPP/.test(String(log.acao || "")));
        if (logManual) {
            y = textoGrande(doc, "Forma de registro", "Aprovação manual registrada pela oficina (sem assinatura digital do cliente).", y);
            y = textoGrande(doc, "Responsável pelo registro", logManual.usuario?.nome || "Usuário da oficina", y);
            y = textoGrande(doc, "Confirmação registrada em", formatarHorarioCivilBanco(logManual.get?.("data_local") || logManual.data_local || "" ) !== "-"
                ? formatarHorarioCivilBanco(logManual.get?.("data_local") || logManual.data_local)
                : formatarDataHora(logManual.data), y);
            // O texto do log pode conter anotações administrativas; não incluí-lo no PDF do cliente.
        } else {
            y = textoGrande(doc, "Forma de resposta", ordem.status_orcamento === "PENDENTE" ? "Aguardando autorização do cliente" : respostaViaLink ? "Resposta do cliente via link de WhatsApp" : "Resposta registrada no portal do cliente", y);
        }
        if (ordem.observacao_cliente) y = textoGrande(doc, "Observação do cliente", ordem.observacao_cliente, y);

        const range = doc.bufferedPageRange();
        for (let i = range.start; i < range.start + range.count; i++) {
            doc.switchToPage(i);
            // PDFKit só permite escrever além da margem inferior se ela for temporariamente liberada.
            const margemAnterior = doc.page?.margins?.bottom;
            if (doc.page?.margins) doc.page.margins.bottom = 0;
            doc.moveTo(50, 772).lineTo(545, 772).strokeColor("#cbd8e5").lineWidth(0.8).stroke();
            doc.font("Helvetica").fontSize(8).fillColor("#60738a").text("MecEasy  |  Documento da ordem de serviço", 50, 779, { width: 340, lineBreak: false });
            doc.text(`Página ${i + 1} de ${range.count}`, 430, 779, { width: 115, align: "right", lineBreak: false });
            if (doc.page?.margins) doc.page.margins.bottom = margemAnterior;
        }

}

function gerarPdfBuffer(ordem) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: "A4", margins: { top: 50, bottom: 100, left: 50, right: 50 }, bufferPages: true, compress: true });
        const blocos = [];
        doc.on("data", (bloco) => blocos.push(bloco));
        doc.on("error", reject);
        doc.on("end", () => resolve(Buffer.concat(blocos)));
        try { escreverConteudoPdf(doc, ordem); doc.end(); } catch (error) { reject(error); }
    });
}

// Um arquivo por versão da OS; o PDF é texto/vetor, sem rasterizar ou reduzir legibilidade.
async function persistirPdfOrdemServico(id) {
    const ordem = await buscarOrdemComDados(id);
    if (!ordem) { const e = new Error("Ordem de serviço não encontrada."); e.status = 404; throw e; }
    const versao = versaoDaOS(ordem);
    const arquivo = caminhoPdf(ordem.id, versao);
    if (!arquivo) throw new Error("Identificação do documento inválida.");
    await salvarAtomicamente(arquivo, await gerarPdfBuffer(ordem));
    return { ordem, versao, arquivo };
}

async function gerarPdfOrdemServico(req, res) {
    try {
        const ordem = await buscarOrdemComDados(req.params.id);
        if (!ordem) return res.status(404).json({ mensagem: "Ordem de serviço não encontrada." });
        const pdf = await gerarPdfBuffer(ordem);
        res.set({ "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="ordem-servico-${ordem.id}.pdf"`, "Cache-Control": "private, no-store" });
        return res.send(pdf);
    } catch (error) {
        console.error("[PDF] Erro de geração:", error.message);
        return res.status(500).json({ mensagem: "Erro ao gerar PDF da ordem de serviço." });
    }
}

async function prepararCompartilhamentoPdf(req, res) {
    try {
        const { ordem, versao } = await persistirPdfOrdemServico(req.params.id);
        return res.status(200).json({
            mensagem: "Link temporário criado. O envio pelo WhatsApp é confirmado pelo funcionário.",
            url: urlPdfCompartilhado(ordem.id, versao),
            validade: "30 dias",
        });
    } catch (error) {
        // Não registrar links/tokens nem dados do cliente. Os detalhes técnicos ficam no PM2 para diagnóstico.
        console.error("[PDF] Falha ao preparar compartilhamento:", {
            ordemId: req.params.id,
            codigo: error.code || "PDF_SHARE_ERROR",
            detalhe: error.message,
        });
        const problemasStorage = ["EACCES", "EPERM", "EROFS", "ENOSPC", "EDQUOT"];
        const problemaStorage = problemasStorage.includes(error.code);
        const mensagem = error.status
            ? error.message
            : problemaStorage
                ? "Não foi possível armazenar o PDF na VPS. Verifique as permissões e o espaço da pasta privada de documentos."
                : "Erro ao preparar compartilhamento do PDF. Consulte o log do backend (PM2).";
        return res.status(error.status || (problemaStorage ? 503 : 500)).json({ mensagem });
    }
}

async function abrirPdfCompartilhado(req, res) {
    let claims;
    try { claims = verificarPdf(req.params.token); }
    catch { return res.status(403).json({ mensagem: "Link do documento inválido ou expirado. Solicite outro à oficina." }); }
    try {
        const ordem = await OrdemServico.findByPk(claims.ordemId);
        if (!ordem || versaoDaOS(ordem) !== claims.versao) {
            return res.status(410).json({ mensagem: "Este documento foi substituído ou não está mais disponível. Peça um novo link à oficina." });
        }
        // Gera com a política atual de privacidade, inclusive para links criados antes desta versão.
        // Arquivos antigos arquivados na VPS não podem ser servidos diretamente ao cliente.
        const ordemCompleta = await buscarOrdemComDados(claims.ordemId);
        if (!ordemCompleta) return res.status(404).json({ mensagem: "Documento não encontrado." });
        const pdf = await gerarPdfBuffer(ordemCompleta);
        res.set({
            "Content-Type": "application/pdf",
            "Content-Disposition": `inline; filename="ordem-servico-${ordem.id}.pdf"`,
            "Cache-Control": "private, no-store",
            "Referrer-Policy": "no-referrer",
            "X-Robots-Tag": "noindex, nofollow",
        });
        return res.send(pdf);
    } catch (error) {
        if (error.code === "ENOENT") return res.status(404).json({ mensagem: "Documento indisponível. Solicite novo link à oficina." });
        console.error("[PDF] Erro ao abrir documento compartilhado:", error.message);
        return res.status(500).json({ mensagem: "Erro ao abrir documento compartilhado." });
    }
}

module.exports = {
    gerarPdfOrdemServico, prepararCompartilhamentoPdf, abrirPdfCompartilhado,
    persistirPdfOrdemServico, gerarPdfBuffer, versaoDaOS,
};
