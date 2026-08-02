const express = require("express");
const autenticar = require("../middleware/auth.middleware");

const {
    listarPecas,
    buscarPecaPorId,
    criarPeca,
    atualizarPeca,
    deletarPeca,
} = require("../controllers/pecas.controller");

const router = express.Router();

router.use(autenticar);
router.get("/", listarPecas);
router.get("/:id", buscarPecaPorId);
router.post("/", criarPeca);
router.put("/:id", atualizarPeca);
router.delete("/:id", deletarPeca);

module.exports = router;