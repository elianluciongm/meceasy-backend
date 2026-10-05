const router = require("express").Router();
const autenticar = require("../middleware/auth.middleware");
const autorizarPerfis = require("../middleware/perfil.middleware");
const {
    gerarPdfOrdemServico, prepararCompartilhamentoPdf, abrirPdfCompartilhado,
} = require("../controllers/pdf.controller");

// O link contém JWT específico para 1 OS e 1 versão do documento, válido por 30 dias.
// Não permitir ID sequencial público: somente token assinado.
router.get("/compartilhado/:token", abrirPdfCompartilhado);
router.use(autenticar);
router.use(autorizarPerfis("ADMINISTRADOR", "GERENTE", "MECANICO"));
router.get("/ordem-servico/:id", gerarPdfOrdemServico);
router.post("/ordem-servico/:id/compartilhar", prepararCompartilhamentoPdf);
module.exports = router;
