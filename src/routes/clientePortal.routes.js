const express = require("express");

const autenticarCliente = require("../middleware/clienteAuth.middleware");

const {
    loginClienteCpf,
    verificarCodigoCliente,
    atualizarSessaoCliente,
    sairCliente,
    minhaAreaCliente,
    responderOrcamento,
    obterChavePublicaPush,
    cadastrarAssinaturaPush,
    removerAssinaturaPush,
} = require("../controllers/clientePortal.controller");

const router = express.Router();

router.post("/login", loginClienteCpf);
router.post("/verificar-codigo", verificarCodigoCliente);

router.get("/minha-area", autenticarCliente, minhaAreaCliente);
router.post("/sessao/atualizar", autenticarCliente, atualizarSessaoCliente);
router.delete("/sessao", autenticarCliente, sairCliente);

router.get("/push/vapid-public-key", autenticarCliente, obterChavePublicaPush);
router.post("/push/subscribe", autenticarCliente, cadastrarAssinaturaPush);
router.delete("/push/subscribe", autenticarCliente, removerAssinaturaPush);

router.patch(
    "/ordens/:id/orcamento",
    autenticarCliente,
    responderOrcamento
);

module.exports = router;