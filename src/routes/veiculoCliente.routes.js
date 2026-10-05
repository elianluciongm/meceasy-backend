const express = require("express");
const autenticar = require("../middleware/auth.middleware");
const autorizarPerfis = require("../middleware/perfil.middleware");
const {
    listarVinculos,
    buscarVinculoPorId,
    criarVinculo,
    atualizarVinculo,
    deletarVinculo,
    transferirVinculo,
} = require("../controllers/veiculoCliente.controller");

const router = express.Router();
router.use(autenticar);
router.use(autorizarPerfis("ADMINISTRADOR", "GERENTE", "MECANICO"));

router.get("/", listarVinculos);
router.get("/:id", buscarVinculoPorId);
router.post("/", criarVinculo);
router.put("/transferir/:veiculoId", transferirVinculo);
router.put("/:id", atualizarVinculo);
router.delete("/:id", autorizarPerfis("ADMINISTRADOR", "GERENTE"), deletarVinculo);

module.exports = router;
