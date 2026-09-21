const express = require("express");
const autenticar = require("../middleware/auth.middleware");
const autorizarPerfis = require("../middleware/perfil.middleware");
const upload = require("../config/multer");
const {
    listarFotosVistoria,
    listarFotosPorOrdemServico,
    buscarFotoVistoriaPorId,
    criarFotoVistoria,
} = require("../controllers/fotoVistoria.controller");

const router = express.Router();
router.use(autenticar);
router.use(autorizarPerfis("ADMINISTRADOR", "GERENTE", "MECANICO"));

router.get("/", listarFotosVistoria);
router.get("/ordem-servico/:ordem_servico_id", listarFotosPorOrdemServico);
router.get("/:id", buscarFotoVistoriaPorId);
router.post("/", upload.single("foto"), criarFotoVistoria);

module.exports = router;
