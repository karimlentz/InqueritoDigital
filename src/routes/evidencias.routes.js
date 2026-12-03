const express = require('express');
<<<<<<< HEAD
const db = require('../database/connection');
const { exigirSessao } = require('../middlewares/auth');
const { validarDadosEvidencia } = require('../utils/evidencias');
=======
const banco = require('../database/connection');
const { exigirSessao: exigirAutenticacao } = require('../middlewares/auth');
const {
  cadastrarEvidencia,
  atualizarEvidencia,
  excluirOuInativarEvidencia
} = require('../services/evidenciaService');
>>>>>>> origin/main

const router = express.Router();


router.get('/api/evidencias', exigirSessao, (req, res) => {
    const { busca, status } = req.query;
    let sql = `
        SELECT e.*,
               (SELECT COUNT(*) FROM InvestigacaoEvidencia ie WHERE ie.CodEvidencia = e.Id) AS TotalVinculos
        FROM Evidencia e
        WHERE 1=1
    `;
    const params = [];
    if (status && ['ATIVO', 'INATIVO'].includes(status)) {
        sql += ' AND e.Status = ?';
        params.push(status);
    }
    if (busca?.trim()) {
        sql += ' AND (e.Protocolo LIKE ? OR e.Tipo LIKE ? OR e.Descricao LIKE ?)';
        const termo = `%${busca.trim()}%`;
        params.push(termo, termo, termo);
    }
    sql += ' ORDER BY e.Id DESC LIMIT 20';
    res.json(db.prepare(sql).all(...params));
});

router.post('/api/evidencias', exigirSessao, (req, res) => {
    const { protocolo, tipo, descricao, localColeta, dataColeta } = req.body;
    if (!protocolo?.trim() || !TIPOS_EVIDENCIA.includes(tipo) || !descricao?.trim() || !localColeta?.trim() || !dataColeta?.trim()) {
        return res.status(400).json({
            codigo: 'IE_CadastroEvidenciaCampoInvalido',
            mensagem: 'Protocolo, tipo válido, descrição, local e data de coleta são obrigatórios.'
        });
    }

    const dup = db.prepare('SELECT Id FROM Evidencia WHERE UPPER(Protocolo) = UPPER(?)').get(protocolo.trim());
    if (dup) {
        return res.status(409).json({
            codigo: 'IE_CadastroEvidenciaDuplicada',
            mensagem: 'Já existe evidência com este protocolo.'
        });
    }

    const info = db.prepare(`
        INSERT INTO Evidencia (Protocolo, Tipo, Descricao, LocalColeta, DataColeta, Status)
        VALUES (?, ?, ?, ?, ?, 'ATIVO')
    `).run(protocolo.trim().toUpperCase(), tipo, descricao.trim(), localColeta.trim(), dataColeta.trim());

    const criada = db.prepare('SELECT * FROM Evidencia WHERE Id = ?').get(info.lastInsertRowid);
    res.status(201).json({ codigo: 'IS_CadastroEvidencia', mensagem: 'Evidência cadastrada com sucesso.', dado: criada });
});

router.put('/api/evidencias/:id', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const { protocolo, tipo, descricao, localColeta, dataColeta } = req.body;
    if (!validarDadosEvidencia({protocolo, tipo, descricao, localColeta, dataColeta})) {
        return res.status(400).json({
            codigo: 'IE_CadastroEvidenciaCampoInvalido',
            mensagem: 'Todos os campos obrigatórios devem ser preenchidos.'
        });
    }

    const dup = db.prepare('SELECT Id FROM Evidencia WHERE UPPER(Protocolo) = UPPER(?) AND Id != ?').get(protocolo.trim(), id);
    if (dup) {
        return res.status(409).json({
            codigo: 'IE_CadastroEvidenciaDuplicada',
            mensagem: 'Já existe evidência com este protocolo.'
        });
    }

    db.prepare(`
        UPDATE Evidencia SET Protocolo = ?, Tipo = ?, Descricao = ?, LocalColeta = ?, DataColeta = ?
        WHERE Id = ?
    `).run(protocolo.trim().toUpperCase(), tipo, descricao.trim(), localColeta.trim(), dataColeta.trim(), id);

    const atualizada = db.prepare('SELECT * FROM Evidencia WHERE Id = ?').get(id);
    res.json({ codigo: 'IS_AlteracaoEvidencia', mensagem: 'Evidência atualizada com sucesso.', dado: atualizada });
});

router.patch('/api/evidencias/:id/inativar', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const vinculos = db.prepare('SELECT COUNT(*) AS c FROM InvestigacaoEvidencia WHERE CodEvidencia = ?').get(id).c;
    if (vinculos === 0) {
        return res.status(400).json({
            codigo: 'IE_EvidenciaSemVinculo',
            mensagem: 'A inativação só é permitida quando há vínculo com investigação.'
        });
    }
    db.prepare("UPDATE Evidencia SET Status = 'INATIVO' WHERE Id = ?").run(id);
    res.json({ codigo: 'IS_InativacaoEvidencia', mensagem: 'Evidência inativada com sucesso.' });
});

router.delete('/api/evidencias/:id', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const vinculos = db.prepare('SELECT COUNT(*) AS c FROM InvestigacaoEvidencia WHERE CodEvidencia = ?').get(id).c;
    if (vinculos > 0) {
        return res.status(400).json({
            codigo: 'IE_EvidenciaVinculada',
            mensagem: 'Evidência vinculada a investigação não pode ser excluída fisicamente.'
        });
    }
    db.prepare('DELETE FROM Evidencia WHERE Id = ?').run(id);
    res.json({ codigo: 'IS_ExclusaoEvidencia', mensagem: 'Evidência excluída permanentemente.' });
});

module.exports = router;
