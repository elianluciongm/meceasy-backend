const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");
const path = require("path");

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
const logRoutes = require("./routes/log.routes");

const app = express();

app.use(cors());
app.use(
    helmet({
        crossOriginResourcePolicy: false,
    })
);
app.use(compression());
app.use(morgan("dev"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/uploads", express.static(path.resolve(__dirname, "uploads")));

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
app.use("/fotos-vistoria", fotoVistoriaRoutes);
app.use("/portal-cliente", clientePortalRoutes);
app.use("/pdf", pdfRoutes);
app.use("/logs", logRoutes);

module.exports = app;