const express = require("express");

const autenticar = require("../middleware/auth.middleware");

const {
    listarVeiculos,
    buscarVeiculoPorId,
    criarVeiculo,
    atualizarVeiculo,
    deletarVeiculo,
} = require("../controllers/veiculo.controller");

const router = express.Router();

router.use(autenticar);

router.get("/", listarVeiculos);
router.get("/:id", buscarVeiculoPorId);
router.post("/", criarVeiculo);
router.put("/:id", atualizarVeiculo);
router.delete("/:id", deletarVeiculo);

module.exports = router;