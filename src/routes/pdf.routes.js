const router = require("express").Router();
const autenticar = require("../middleware/auth.middleware");
const autorizarPerfis = require("../middleware/perfil.middleware");
const {
    gerarPdfOrdemServico,
    prepararCompartilhamentoPdf,
    abrirPdfCompartilhado,
} = require("../controllers/pdf.controller");

// O documento compartilhado é acessível exclusivamente por um token assinado
// para a OS e versão do PDF, com prazo de validade. Não expor a pasta do storage.
router.get("/compartilhado/:token", abrirPdfCompartilhado);

// Declarar os middlewares em CADA rota interna, em vez de usar router.use():
// uma URL incorreta agora devolve 404 (não confunde com rota existente sem login).
const autorizarEquipe = autorizarPerfis("ADMINISTRADOR", "GERENTE", "MECANICO");
router.get("/ordem-servico/:id", autenticar, autorizarEquipe, gerarPdfOrdemServico);
router.post(
    "/ordem-servico/:id/compartilhar",
    autenticar,
    autorizarEquipe,
    prepararCompartilhamentoPdf
);

module.exports = router;
