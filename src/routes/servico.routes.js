const express = require("express");
const autenticar = require("../middleware/auth.middleware");
const autorizarPerfis = require("../middleware/perfil.middleware");
const {
    listarServicos,
    buscarServicoPorId,
    criarServico,
    atualizarServico,
    deletarServico,
} = require("../controllers/servico.controller");

const router = express.Router();
router.use(autenticar);

router.get("/", listarServicos);
router.get("/:id", buscarServicoPorId);
router.post("/", autorizarPerfis("ADMINISTRADOR", "GERENTE"), criarServico);
router.put("/:id", autorizarPerfis("ADMINISTRADOR", "GERENTE"), atualizarServico);
router.delete("/:id", autorizarPerfis("ADMINISTRADOR", "GERENTE"), deletarServico);

module.exports = router;
