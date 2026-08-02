const express = require("express");
const autenticar = require("../middleware/auth.middleware");

const {
    listarVinculos,
    buscarVinculoPorId,
    criarVinculo,
    atualizarVinculo,
    deletarVinculo,
} = require("../controllers/veiculoCliente.controller");

const router = express.Router();

router.use(autenticar);
router.get("/", listarVinculos);
router.get("/:id", buscarVinculoPorId);
router.post("/", criarVinculo);
router.put("/:id", atualizarVinculo);
router.delete("/:id", deletarVinculo);

module.exports = router;