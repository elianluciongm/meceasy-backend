const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");

const authRoutes = require("./routes/auth.routes");
const clienteRoutes = require("./routes/cliente.routes");
const veiculoRoutes = require("./routes/veiculo.routes");
const veiculoClienteRoutes = require("./routes/veiculoCliente.routes");
const usuarioRoutes = require("./routes/usuario.routes");
const pecasRoutes = require("./routes/pecas.routes");
const servicoRoutes = require("./routes/servico.routes");
const ordemServicoRoutes = require("./routes/ordemServico.routes");
const fotoVistoriaRoutes = require("./routes/fotoVistoria.routes");
const clientePortalRoutes = require("./routes/clientePortal.routes");
const pdfRoutes = require("./routes/pdf.routes");
const midiaRoutes = require("./routes/midia.routes");
const logRoutes = require("./routes/log.routes");
const notificacaoOrcamentoRoutes = require("./routes/notificacaoOrcamento.routes");
const orcamentoPublicoRoutes = require("./routes/orcamentoPublico.routes");

const app = express();

app.use(cors());
app.use(
    helmet({
        crossOriginResourcePolicy: false,
    })
);
app.use(compression());
// Não registrar na VPS tokens de foto/PDF nem query strings com credenciais temporárias.
morgan.token("rota-segura", (req) => req.path.startsWith("/pdf/compartilhado/")
    ? "/pdf/compartilhado/[token]"
    : req.path);
app.use(morgan(":method :rota-segura :status :response-time ms"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// O diretório público antigo foi desativado. Links de imagem exigem token assinado.
app.use("/uploads", (req, res) => res.status(404).json({ mensagem: "Utilize a área autenticada do MecEasy para acessar as imagens." }));

app.get("/", (req, res) => {
    return res.json({
        mensagem: "API MecEasy rodando com sucesso!",
    });
});

app.use("/auth", authRoutes);
app.use("/clientes", clienteRoutes);
app.use("/veiculos", veiculoRoutes);
app.use("/veiculo-cliente", veiculoClienteRoutes);
app.use("/usuarios", usuarioRoutes);
app.use("/pecas", pecasRoutes);
app.use("/servicos", servicoRoutes);
app.use("/ordens-servico", ordemServicoRoutes);
app.use("/orcamento-publico", orcamentoPublicoRoutes);
app.use("/fotos-vistoria", fotoVistoriaRoutes);
app.use("/midia", midiaRoutes);
app.use("/portal-cliente", clientePortalRoutes);
app.use("/pdf", pdfRoutes);
app.use("/logs", logRoutes);
app.use("/notificacoes", notificacaoOrcamentoRoutes);

module.exports = app;