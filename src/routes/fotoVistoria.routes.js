const express = require("express");
const autenticar = require("../middleware/auth.middleware");
const upload = require("../config/multer");

const {
    listarFotosVistoria,
    listarFotosPorOrdemServico,
    buscarFotoVistoriaPorId,
    criarFotoVistoria,
    atualizarFotoVistoria,
    deletarFotoVistoria,
} = require("../controllers/fotoVistoria.controller");

const router = express.Router();

router.use(autenticar);

router.get("/", listarFotosVistoria);
router.get("/ordem-servico/:ordem_servico_id", listarFotosPorOrdemServico);
router.get("/:id", buscarFotoVistoriaPorId);

router.post("/", upload.single("foto"), criarFotoVistoria);
router.put("/:id", upload.single("foto"), atualizarFotoVistoria);
router.delete("/:id", deletarFotoVistoria);

module.exports = router;