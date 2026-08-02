const express = require("express");

const {
    gerarPdfOrdemServico,
} = require("../controllers/pdf.controller");

const router = express.Router();

router.get("/ordem-servico/:id", gerarPdfOrdemServico);

module.exports = router;