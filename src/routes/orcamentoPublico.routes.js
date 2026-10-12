const express = require("express");
const { consultarOrcamento, responderOrcamentoPublico } = require("../controllers/orcamentoPublico.controller");
const router = express.Router();
router.use((req, res, next) => {
    res.set({ "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" });
    next();
});
router.post("/consultar", consultarOrcamento);
router.post("/responder", responderOrcamentoPublico);
module.exports = router;
