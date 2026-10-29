const express = require("express");

const { login, renovar } = require("../controllers/auth.controller");
const autenticar = require("../middleware/auth.middleware");

const router = express.Router();

router.post("/login", login);
router.post("/renovar", autenticar, renovar);

module.exports = router;