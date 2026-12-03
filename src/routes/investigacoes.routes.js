const express = require('express');
<<<<<<< HEAD
const db = require('../database/connection');
const { exigirSessao } = require('../middlewares/auth');
=======
const banco = require('../database/connection');
const { exigirSessao: exigirAutenticacao } = require('../middlewares/auth');
const { STATUS_INVESTIGACAO } = require('../utils/constantes');
const {
  registrarInvestigacao,
  atualizarInvestigacao,
  encerrarInvestigacao,
  excluirInvestigacao
} = require('../services/investigacaoService');
>>>>>>> origin/main

const router = express.Router();

// 4. INVESTIGAÇÕES & HISTÓRICO (RF013 – RF019)
function montarDossie(id) {
    const inv = db.prepare(`
        SELECT i.*,
               r.Nome AS ResponsavelNome, r.Unidade AS ResponsavelUnidade,
               s.Nome AS SuspeitoNome, s.Cpf AS SuspeitoCpf, s.Apelido AS SuspeitoApelido, s.Status AS SuspeitoStatus
        FROM Investigacao i
        JOIN Investigador r ON r.Id = i.CodInvestigador
        LEFT JOIN Suspeito s ON s.Id = i.CodSuspeito
        WHERE i.Id = ?
    `).get(id);
    if (!inv) return null;

    inv.evidencias = db.prepare(`
        SELECT e.*
        FROM Evidencia e
        JOIN InvestigacaoEvidencia ie ON ie.CodEvidencia = e.Id
        WHERE ie.CodInvestigacao = ?
    `).all(id);

    inv.historico = db.prepare(`
        SELECT h.*, r.Nome AS InvestigadorNome, r.Unidade
        FROM HistoricoResponsavel h
        JOIN Investigador r ON r.Id = h.CodInvestigador
        WHERE h.CodInvestigacao = ?
        ORDER BY h.Id ASC
    `).all(id);

    return inv;
}

router.get('/api/investigacoes', exigirSessao, (req, res) => {
    const rows = db.prepare('SELECT Id FROM Investigacao ORDER BY Id ASC').all();
    res.json(rows.map(r => montarDossie(r.Id)));
});

router.get('/api/investigacoes/:id', exigirSessao, (req, res) => {
    const dossie = montarDossie(Number(req.params.id));
    if (!dossie) return res.status(404).json({ codigo: 'IE_InvestigacaoNaoEncontrada', mensagem: 'Investigação não encontrada.' });
    res.json(dossie);
});

router.post('/api/investigacoes', exigirSessao, (req, res) => {
    const { numeroInquerito, titulo, codInvestigador, codSuspeito, evidenciasIds = [], caixa = 1 } = req.body;
    const respId = Number(codInvestigador || req.session.investigador.id);

    if (!numeroInquerito?.trim() || !titulo?.trim() || !respId) {
        return res.status(400).json({
            codigo: 'IE_CamposObrigatorios',
            mensagem: 'Número do inquérito, título e investigador responsável são obrigatórios.'
        });
    }

    const dup = db.prepare('SELECT Id FROM Investigacao WHERE UPPER(NumeroInquerito) = UPPER(?)').get(numeroInquerito.trim());
    if (dup) {
        return res.status(409).json({
            codigo: 'IE_InvestigacaoDuplicada',
            mensagem: 'Já existe investigação com este número de inquérito.'
        });
    }

    if (codSuspeito) {
        const susp = db.prepare('SELECT Status FROM Suspeito WHERE Id = ?').get(Number(codSuspeito));
        if (!susp || susp.Status !== 'ATIVO') {
            return res.status(400).json({ codigo: 'IE_SuspeitoInativo', mensagem: 'Apenas suspeitos ATIVOS podem ser vinculados.' });
        }
    }

    for (const evId of evidenciasIds) {
        const ev = db.prepare('SELECT Protocolo, Status FROM Evidencia WHERE Id = ?').get(Number(evId));
        if (!ev || ev.Status !== 'ATIVO') {
            return res.status(400).json({ codigo: 'IE_EvidenciaInativa', mensagem: 'Apenas evidências ATIVAS podem ser vinculadas.' });
        }
        const conflito = db.prepare(`
            SELECT i.NumeroInquerito FROM InvestigacaoEvidencia ie
            JOIN Investigacao i ON i.Id = ie.CodInvestigacao
            WHERE ie.CodEvidencia = ? AND i.Status = 'ABERTA'
        `).get(Number(evId));
        if (conflito) {
            return res.status(409).json({
                codigo: 'IE_EvidenciaVinculada',
                mensagem: `Evidência ${ev.Protocolo} já está vinculada ao caso aberto ${conflito.NumeroInquerito}.`
            });
        }
    }

    const tx = db.transaction(() => {
        const resInv = db.prepare(`
            INSERT INTO Investigacao (NumeroInquerito, Titulo, Status, CodInvestigador, CodSuspeito, Caixa)
            VALUES (?, ?, 'ABERTA', ?, ?, ?)
        `).run(numeroInquerito.trim().toUpperCase(), titulo.trim(), respId, codSuspeito ? Number(codSuspeito) : null, Number(caixa) === 2 ? 2 : 1);

        const invId = resInv.lastInsertRowid;
        const insEv = db.prepare('INSERT INTO InvestigacaoEvidencia (CodInvestigacao, CodEvidencia) VALUES (?, ?)');
        for (const evId of evidenciasIds) insEv.run(invId, Number(evId));

        db.prepare('INSERT INTO HistoricoResponsavel (CodInvestigacao, CodInvestigador) VALUES (?, ?)').run(invId, respId);
        return invId;
    });

    const novoId = tx();
    res.status(201).json({
        codigo: 'IS_RegistroInvestigacao',
        mensagem: 'Investigação registrada com sucesso.',
        dado: montarDossie(novoId)
    });
});

router.put('/api/investigacoes/:id', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const atual = db.prepare('SELECT * FROM Investigacao WHERE Id = ?').get(id);
    if (!atual) return res.status(404).json({ codigo: 'IE_InvestigacaoNaoEncontrada', mensagem: 'Investigação não encontrada.' });
    if (atual.Status !== 'ABERTA') {
        return res.status(400).json({ codigo: 'IE_InvestigacaoEncerrada', mensagem: 'Investigações concluídas ou canceladas não podem ser alteradas.' });
    }

    const { titulo, codInvestigador, codSuspeito, evidenciasIds = [], caixa = 1 } = req.body;
    const novoRespId = Number(codInvestigador || atual.CodInvestigador);

    if (!titulo?.trim() || !novoRespId) {
        return res.status(400).json({ codigo: 'IE_CamposObrigatorios', mensagem: 'Título e responsável são obrigatórios.' });
    }

    for (const evId of evidenciasIds) {
        const conflito = db.prepare(`
            SELECT i.NumeroInquerito, e.Protocolo FROM InvestigacaoEvidencia ie
            JOIN Investigacao i ON i.Id = ie.CodInvestigacao
            JOIN Evidencia e ON e.Id = ie.CodEvidencia
            WHERE ie.CodEvidencia = ? AND i.Status = 'ABERTA' AND i.Id != ?
        `).get(Number(evId), id);
        if (conflito) {
            return res.status(409).json({
                codigo: 'IE_EvidenciaVinculada',
                mensagem: `Evidência ${conflito.Protocolo} já está vinculada ao caso aberto ${conflito.NumeroInquerito}.`
            });
        }
    }

    const tx = db.transaction(() => {
        db.prepare(`
            UPDATE Investigacao SET Titulo = ?, CodInvestigador = ?, CodSuspeito = ?, Caixa = ?
            WHERE Id = ?
        `).run(titulo.trim(), novoRespId, codSuspeito ? Number(codSuspeito) : null, Number(caixa) === 2 ? 2 : 1, id);

        if (novoRespId !== atual.CodInvestigador) {
            db.prepare('UPDATE HistoricoResponsavel SET DataFim = CURRENT_TIMESTAMP WHERE CodInvestigacao = ? AND DataFim IS NULL').run(id);
            db.prepare('INSERT INTO HistoricoResponsavel (CodInvestigacao, CodInvestigador) VALUES (?, ?)').run(id, novoRespId);
        }

        db.prepare('DELETE FROM InvestigacaoEvidencia WHERE CodInvestigacao = ?').run(id);
        const insEv = db.prepare('INSERT INTO InvestigacaoEvidencia (CodInvestigacao, CodEvidencia) VALUES (?, ?)');
        for (const evId of evidenciasIds) insEv.run(id, Number(evId));
    });

    tx();
    res.json({ codigo: 'IS_AtualizacaoInvestigacao', mensagem: 'Caso atualizado com sucesso.', dado: montarDossie(id) });
});

router.patch('/api/investigacoes/:id/cancelar', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const { justificativa } = req.body;
    if (!justificativa?.trim()) {
        return res.status(400).json({ codigo: 'IE_CancelamentoInvestigacaoJustificativa', mensagem: 'Justificativa é obrigatória para cancelar.' });
    }
    db.prepare(`
        UPDATE Investigacao SET Status = 'CANCELADA', Justificativa = ?, DataFechamento = CURRENT_TIMESTAMP
        WHERE Id = ? AND Status = 'ABERTA'
    `).run(justificativa.trim(), id);
    res.json({ codigo: 'IS_CancelamentoInvestigacao', mensagem: 'Investigação cancelada com sucesso.', dado: montarDossie(id) });
});

router.patch('/api/investigacoes/:id/concluir', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const { justificativa } = req.body;
    if (!justificativa?.trim()) {
        return res.status(400).json({ codigo: 'IE_ConclusaoInvestigacaoJustificativa', mensagem: 'Justificativa é obrigatória para concluir.' });
    }
    db.prepare(`
        UPDATE Investigacao SET Status = 'CONCLUIDA', Justificativa = ?, DataFechamento = CURRENT_TIMESTAMP
        WHERE Id = ? AND Status = 'ABERTA'
    `).run(justificativa.trim(), id);
    res.json({ codigo: 'IS_ConclusaoInvestigacao', mensagem: 'Investigação concluída com sucesso.', dado: montarDossie(id) });
});

router.delete('/api/investigacoes/:id', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const existe = db.prepare('SELECT Id FROM Investigacao WHERE Id = ?').get(id);
    if (!existe) return res.status(404).json({ codigo: 'IE_InvestigacaoNaoEncontrada', mensagem: 'Investigação não encontrada.' });

    const tx = db.transaction(() => {
        db.prepare('DELETE FROM InvestigacaoEvidencia WHERE CodInvestigacao = ?').run(id);
        db.prepare('DELETE FROM HistoricoResponsavel WHERE CodInvestigacao = ?').run(id);
        db.prepare('DELETE FROM Investigacao WHERE Id = ?').run(id);
    });
    tx();
    res.json({ codigo: 'IS_ExclusaoInvestigacao', mensagem: 'Investigação excluída com sucesso.' });
});

module.exports = router;
