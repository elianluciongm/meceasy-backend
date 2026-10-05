const router = require("express").Router();
const { abrirFoto } = require("../controllers/midia.controller");
router.get("/vistoria/:id", abrirFoto);
module.exports = router;
