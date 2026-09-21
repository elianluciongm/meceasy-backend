const express = require("express");
const autenticar = require("../middleware/auth.middleware");
const autorizarPerfis = require("../middleware/perfil.middleware");
const {
    listarClientes,
    buscarClientePorId,
    criarCliente,
    atualizarCliente,
    deletarCliente,
} = require("../controllers/cliente.controller");

const router = express.Router();
router.use(autenticar);
router.use(autorizarPerfis("ADMINISTRADOR", "GERENTE", "MECANICO"));

router.get("/", listarClientes);
router.get("/:id", buscarClientePorId);
router.post("/", criarCliente);
router.put("/:id", atualizarCliente);
router.delete("/:id", autorizarPerfis("ADMINISTRADOR", "GERENTE"), deletarCliente);

module.exports = router;
