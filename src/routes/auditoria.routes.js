const express = require('express');
const db = require('../database/connection');
const { exigirSessao } = require('../middlewares/auth');

const router = express.Router();

// 6. ROTA DE AUDITORIA DO BANCO (EVIDÊNCIA / PRINT)
router.get('/api/auditoria', exigirSessao, (req, res) => {
    res.json({
        timestamp: new Date().toLocaleString('pt-BR'),
        sessaoAtiva: req.session.investigador,
        bancoDados: 'data/inquerito.db (SQLite)',
        tabelas: {
            Investigador: db.prepare('SELECT Id, Nome, Email, Matricula, Unidade FROM Investigador').all(),
            Suspeito: db.prepare('SELECT * FROM Suspeito').all(),
            Evidencia: db.prepare('SELECT * FROM Evidencia').all(),
            Investigacao: db.prepare('SELECT * FROM Investigacao').all(),
            InvestigacaoEvidencia: db.prepare('SELECT * FROM InvestigacaoEvidencia').all(),
            HistoricoResponsavel: db.prepare('SELECT * FROM HistoricoResponsavel').all(),
            ItemMural: db.prepare('SELECT CodItemMural, CodMural, TipoItem, Conteudo, CodSuspeito, CodEvidencia, PosicaoX, PosicaoY FROM ItemMural').all()
        }
    });
});

module.exports = router;
