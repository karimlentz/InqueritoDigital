const express = require('express');
const banco = require('../database/connection');
const { exigirSessao } = require('../middlewares/auth');
const {
  cadastrarEvidencia,
  atualizarEvidencia,
  excluirOuInativarEvidencia
} = require('../services/evidenciaService');

const router = express.Router();

function responderErro(res, erro) {
    if (erro.codigo) {
        return res.status(erro.statusHttp || 400).json({
            codigo: erro.codigo,
            mensagem: erro.message,
            campos: erro.campos
        });
    }
    console.error('ERRO EVIDENCIA:', erro);
    return res.status(500).json({
        codigo: 'IE_ErroInterno',
        mensagem: 'Erro na operação.'
    });
}

router.get('/api/evidencias', exigirSessao, (req, res) => {
    try {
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
        res.json(banco.prepare(sql).all(...params));
    } catch (erro) {
        responderErro(res, erro);
    }
});

router.post('/api/evidencias', exigirSessao, (req, res) => {
    try {
        const resultado = cadastrarEvidencia(banco, req.body);
        res.status(201).json({
            codigo: resultado.codigo,
            mensagem: 'Evidência cadastrada com sucesso.',
            dado: resultado.dados
        });
    } catch (erro) {
        responderErro(res, erro);
    }
});

router.put('/api/evidencias/:id', exigirSessao, (req, res) => {
    try {
        const id = Number(req.params.id);
        const resultado = atualizarEvidencia(banco, id, req.body);
        res.json({
            codigo: resultado.codigo,
            mensagem: 'Evidência atualizada com sucesso.',
            dado: resultado.dados
        });
    } catch (erro) {
        responderErro(res, erro);
    }
});

router.patch('/api/evidencias/:id/inativar', exigirSessao, (req, res) => {
    try {
        const id = Number(req.params.id);
        const vinculos = banco
            .prepare('SELECT COUNT(*) AS c FROM InvestigacaoEvidencia WHERE CodEvidencia = ?')
            .get(id).c;
        if (vinculos === 0) {
            return res.status(400).json({
                codigo: 'IE_EvidenciaSemVinculo',
                mensagem: 'A inativação só é permitida quando há vínculo com investigação.'
            });
        }
        banco.prepare("UPDATE Evidencia SET Status = 'INATIVO' WHERE Id = ?").run(id);
        res.json({ codigo: 'IS_InativacaoEvidencia', mensagem: 'Evidência inativada com sucesso.' });
    } catch (erro) {
        responderErro(res, erro);
    }
});

router.delete('/api/evidencias/:id', exigirSessao, (req, res) => {
    try {
        const id = Number(req.params.id);
        const vinculos = banco
            .prepare('SELECT COUNT(*) AS c FROM InvestigacaoEvidencia WHERE CodEvidencia = ?')
            .get(id).c;
        if (vinculos > 0) {
            return res.status(400).json({
                codigo: 'IE_EvidenciaVinculada',
                mensagem: 'Evidência vinculada a investigação não pode ser excluída fisicamente.'
            });
        }
        const resultado = excluirOuInativarEvidencia(banco, id);
        res.json({ codigo: resultado.codigo, mensagem: resultado.mensagem });
    } catch (erro) {
        responderErro(res, erro);
    }
});

module.exports = router;