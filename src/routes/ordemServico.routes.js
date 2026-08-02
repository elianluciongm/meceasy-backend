const express = require("express");
const autenticar = require("../middleware/auth.middleware");

const {
    listarOrdensServico,
    buscarOrdemServicoPorId,
    criarOrdemServico,
    atualizarOrdemServico,
    deletarOrdemServico,
} = require("../controllers/ordemServico.controller");

const router = express.Router();

router.use(autenticar);
router.get("/", listarOrdensServico);
router.get("/:id", buscarOrdemServicoPorId);
router.post("/", criarOrdemServico);
router.put("/:id", atualizarOrdemServico);
router.delete("/:id", deletarOrdemServico);

module.exports = router;