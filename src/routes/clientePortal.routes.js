const express = require("express");

const autenticarCliente = require("../middleware/clienteAuth.middleware");

const {
    loginClienteCpf,
    verificarCodigoCliente,
    minhaAreaCliente,
    responderOrcamento,
} = require("../controllers/clientePortal.controller");

const router = express.Router();

router.post("/login", loginClienteCpf);
router.post("/verificar-codigo", verificarCodigoCliente);

router.get("/minha-area", autenticarCliente, minhaAreaCliente);

router.patch(
    "/ordens/:id/orcamento",
    autenticarCliente,
    responderOrcamento
);

module.exports = router;