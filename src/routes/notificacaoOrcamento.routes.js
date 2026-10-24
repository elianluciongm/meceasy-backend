const router = require('express').Router();
const autenticar = require('../middleware/auth.middleware');
const autorizarPerfis = require('../middleware/perfil.middleware');
const { listarNotificacoesOrcamento } = require('../controllers/notificacaoOrcamento.controller');

router.use(autenticar);
router.use(autorizarPerfis('ADMINISTRADOR', 'GERENTE', 'MECANICO'));
router.get('/orcamentos', listarNotificacoesOrcamento);
module.exports = router;
