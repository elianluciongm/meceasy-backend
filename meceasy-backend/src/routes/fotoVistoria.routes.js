const express = require("express");
const autenticar = require("../middleware/auth.middleware");
const autorizarPerfis = require("../middleware/perfil.middleware");
const upload = require("../config/multer");
const controller = require("../controllers/fotoVistoria.controller");

const router = express.Router();
router.use(autenticar);
router.use(autorizarPerfis("ADMINISTRADOR", "GERENTE", "MECANICO"));
router.get("/", controller.listarFotosVistoria);
router.get("/ordem-servico/:ordem_servico_id", controller.listarFotosPorOrdemServico);
router.get("/:id", controller.buscarFotoVistoriaPorId);
router.post("/", (req, res, next) => {
    upload.single("foto")(req, res, (error) => {
        if (!error) return next();
        const excedeu = error.code === "LIMIT_FILE_SIZE";
        return res.status(excedeu || error.status ? 400 : 500).json({
            mensagem: excedeu ? "Imagem maior que 15 MB." : error.message,
        });
    });
}, controller.criarFotoVistoria);
module.exports = router;
