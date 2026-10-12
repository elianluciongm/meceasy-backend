const express = require("express");
const autenticar = require("../middleware/auth.middleware");
const autorizarPerfis = require("../middleware/perfil.middleware");
const {
    listarOrdensServico,
    buscarOrdemServicoPorId,
    criarOrdemServico,
    atualizarOrdemServico,
    aprovarOrcamentoManual,
    deletarOrdemServico,
} = require("../controllers/ordemServico.controller");

const { criarLinkOrcamento } = require("../controllers/orcamentoPublico.controller");

const router = express.Router();
router.use(autenticar);
router.use(autorizarPerfis("ADMINISTRADOR", "GERENTE", "MECANICO"));

router.get("/", listarOrdensServico);
router.get("/:id", buscarOrdemServicoPorId);
router.post("/", criarOrdemServico);
router.put("/:id", atualizarOrdemServico);
router.post("/:id/aprovar-manualmente", aprovarOrcamentoManual);
router.post("/:id/link-orcamento", criarLinkOrcamento);
router.delete("/:id", autorizarPerfis("ADMINISTRADOR", "GERENTE"), deletarOrdemServico);

module.exports = router;
