const express = require('express');
const db = require('../database/connection');
const { exigirSessao } = require('../middlewares/auth');

const router = express.Router();

// 5. MURAL INDIVIDUAL (RF020)
function obterMuralDoUsuario(invId) {
    let mural = db.prepare('SELECT * FROM Mural WHERE CodInvestigador = ?').get(invId);
    if (!mural) {
        const res = db.prepare('INSERT INTO Mural (CodInvestigador) VALUES (?)').run(invId);
        mural = { CodMural: res.lastInsertRowid, CodInvestigador: invId };
    }
    return mural;
}

router.get('/api/mural', exigirSessao, (req, res) => {
    const mural = obterMuralDoUsuario(req.session.investigador.id);
    const itens = db.prepare('SELECT * FROM ItemMural WHERE CodMural = ? ORDER BY OrdemCamada ASC').all(mural.CodMural);
    const conexoes = db.prepare(`
        SELECT c.* FROM ConexaoMural c
        JOIN ItemMural i ON i.CodItemMural = c.CodItemOrigem
        WHERE i.CodMural = ?
    `).all(mural.CodMural);
    const desenhos = db.prepare('SELECT * FROM DesenhoMural WHERE CodMural = ?').all(mural.CodMural);
    res.json({ mural, itens, conexoes, desenhos });
});

router.post('/api/mural/itens', exigirSessao, (req, res) => {
    const mural = obterMuralDoUsuario(req.session.investigador.id);
    const { tipoItem = 'POST_IT', conteudo = '', codSuspeito = null, codEvidencia = null, posicaoX = 300, posicaoY = 200, rotacao = 0 } = req.body;
    const info = db.prepare(`
        INSERT INTO ItemMural (CodMural, TipoItem, Conteudo, CodSuspeito, CodEvidencia, PosicaoX, PosicaoY, Rotacao, OrdemCamada)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 25)
    `).run(mural.CodMural, tipoItem, conteudo, codSuspeito, codEvidencia, posicaoX, posicaoY, rotacao);

    const item = db.prepare('SELECT * FROM ItemMural WHERE CodItemMural = ?').get(info.lastInsertRowid);
    res.status(201).json(item);
});

router.put('/api/mural/itens/:id', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const { conteudo, posicaoX, posicaoY, largura, altura, ordemCamada } = req.body;
    db.prepare(`
        UPDATE ItemMural
        SET Conteudo = COALESCE(?, Conteudo),
            PosicaoX = COALESCE(?, PosicaoX),
            PosicaoY = COALESCE(?, PosicaoY),
            Largura = COALESCE(?, Largura),
            Altura = COALESCE(?, Altura),
            OrdemCamada = COALESCE(?, OrdemCamada)
        WHERE CodItemMural = ?
    `).run(conteudo ?? null, posicaoX ?? null, posicaoY ?? null, largura ?? null, altura ?? null, ordemCamada ?? null, id);
    res.json({ ok: true });
});

router.delete('/api/mural/itens/:id', exigirSessao, (req, res) => {
    db.prepare('DELETE FROM ItemMural WHERE CodItemMural = ?').run(Number(req.params.id));
    res.json({ ok: true });
});

router.post('/api/mural/conexoes', exigirSessao, (req, res) => {
    const { codItemOrigem, codItemDestino } = req.body;
    const info = db.prepare('INSERT INTO ConexaoMural (CodItemOrigem, CodItemDestino) VALUES (?, ?)').run(codItemOrigem, codItemDestino);
    res.status(201).json({ CodConexao: info.lastInsertRowid, CodItemOrigem: codItemOrigem, CodItemDestino: codItemDestino });
});

router.post('/api/mural/desenhos', exigirSessao, (req, res) => {
    const mural = obterMuralDoUsuario(req.session.investigador.id);
    const { coordenadas, cor = '#ef4444', espessura = 4 } = req.body;
    const info = db.prepare('INSERT INTO DesenhoMural (CodMural, Coordenadas, Cor, Espessura) VALUES (?, ?, ?, ?)').run(
        mural.CodMural, JSON.stringify(coordenadas), cor, espessura
    );
    res.status(201).json({ CodDesenho: info.lastInsertRowid });
});

router.delete('/api/mural/limpar', exigirSessao, (req, res) => {
    const mural = obterMuralDoUsuario(req.session.investigador.id);
    db.transaction(() => {
        db.prepare('DELETE FROM DesenhoMural WHERE CodMural = ?').run(mural.CodMural);
        db.prepare(`
            DELETE FROM ConexaoMural WHERE CodItemOrigem IN (
                SELECT CodItemMural FROM ItemMural WHERE CodMural = ?
            )
        `).run(mural.CodMural);
    })();
    res.json({ ok: true });
});

module.exports = router;
