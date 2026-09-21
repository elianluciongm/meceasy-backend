const express = require("express");
const autenticar = require("../middleware/auth.middleware");
const autorizarPerfis = require("../middleware/perfil.middleware");
const {
    listarPecas,
    buscarPecaPorId,
    criarPeca,
    atualizarPeca,
    registrarMovimentacao,
    listarMovimentacoes,
    deletarPeca,
} = require("../controllers/pecas.controller");

const router = express.Router();
router.use(autenticar);

router.get("/", listarPecas);
router.get("/:id/movimentacoes", listarMovimentacoes);
router.post(
    "/:id/movimentacoes",
    autorizarPerfis("ADMINISTRADOR", "GERENTE", "MECANICO"),
    registrarMovimentacao
);
router.get("/:id", buscarPecaPorId);
router.post("/", autorizarPerfis("ADMINISTRADOR", "GERENTE"), criarPeca);
router.put("/:id", autorizarPerfis("ADMINISTRADOR", "GERENTE"), atualizarPeca);
router.delete("/:id", autorizarPerfis("ADMINISTRADOR", "GERENTE"), deletarPeca);

module.exports = router;
