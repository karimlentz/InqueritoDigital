const express = require('express');
const { limparDigitos, validarCPF } = require('../utils/cpf');
const db = require('../database/connection');
const { exigirSessao } = require('../middlewares/auth');

const router = express.Router();

// 2. SUSPEITOS (RF003 – RF007)
router.get('/api/suspeitos', exigirSessao, (req, res) => {
    const { busca, status } = req.query;
    let sql = `
        SELECT s.*,
               (SELECT COUNT(*) FROM Investigacao i WHERE i.CodSuspeito = s.Id) AS TotalVinculos
        FROM Suspeito s
        WHERE 1=1
    `;
    const params = [];
    if (status && ['ATIVO', 'INATIVO'].includes(status)) {
        sql += ' AND s.Status = ?';
        params.push(status);
    }
    if (busca?.trim()) {
        sql += ' AND (s.Nome LIKE ? OR s.Cpf LIKE ? OR s.Apelido LIKE ?)';
        const termo = `%${busca.trim()}%`;
        params.push(termo, `%${limparDigitos(busca)}%`, termo);
    }
    sql += ' ORDER BY s.Id DESC LIMIT 20';
    res.json(db.prepare(sql).all(...params));
});

router.post('/api/suspeitos', exigirSessao, (req, res) => {
    const { nome, cpf, apelido, telefone, descricao } = req.body;
    const cpfLimpo = limparDigitos(cpf);

    if (!nome?.trim() || !validarCPF(cpfLimpo)) {
        return res.status(400).json({
            codigo: 'IE_CadastroSuspeitoCampoInvalido',
            mensagem: 'Nome completo e CPF válido (11 dígitos) são obrigatórios.'
        });
    }

    const dup = db.prepare('SELECT Id FROM Suspeito WHERE Cpf = ?').get(cpfLimpo);
    if (dup) {
        return res.status(409).json({
            codigo: 'IE_CadastroSuspeitoDuplicado',
            mensagem: 'Já existe suspeito cadastrado com este CPF.'
        });
    }

    const info = db.prepare(`
        INSERT INTO Suspeito (Nome, Cpf, Apelido, Telefone, Descricao, Status)
        VALUES (?, ?, ?, ?, ?, 'ATIVO')
    `).run(nome.trim(), cpfLimpo, apelido?.trim() || null, telefone?.trim() || null, descricao?.trim() || null);

    const criado = db.prepare('SELECT * FROM Suspeito WHERE Id = ?').get(info.lastInsertRowid);
    res.status(201).json({ codigo: 'IS_CadastroSuspeito', mensagem: 'Suspeito cadastrado com sucesso.', dado: criado });
});

router.put('/api/suspeitos/:id', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const { nome, cpf, apelido, telefone, descricao } = req.body;
    const cpfLimpo = limparDigitos(cpf);

    if (!nome?.trim() || !validarCPF(cpfLimpo)) {
        return res.status(400).json({
            codigo: 'IE_CadastroSuspeitoCampoInvalido',
            mensagem: 'Nome completo e CPF válido (11 dígitos) são obrigatórios.'
        });
    }

    const dup = db.prepare('SELECT Id FROM Suspeito WHERE Cpf = ? AND Id != ?').get(cpfLimpo, id);
    if (dup) {
        return res.status(409).json({
            codigo: 'IE_AlteracaoSuspeitoDuplicado',
            mensagem: 'Já existe suspeito cadastrado com este CPF.'
        });
    }

    db.prepare(`
        UPDATE Suspeito SET Nome = ?, Cpf = ?, Apelido = ?, Telefone = ?, Descricao = ?
        WHERE Id = ?
    `).run(nome.trim(), cpfLimpo, apelido?.trim() || null, telefone?.trim() || null, descricao?.trim() || null, id);

    const atualizado = db.prepare('SELECT * FROM Suspeito WHERE Id = ?').get(id);
    res.json({ codigo: 'IS_AlteracaoSuspeito', mensagem: 'Suspeito atualizado com sucesso.', dado: atualizado });
});

router.patch('/api/suspeitos/:id/inativar', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const vinculos = db.prepare('SELECT COUNT(*) AS c FROM Investigacao WHERE CodSuspeito = ?').get(id).c;
    if (vinculos === 0) {
        return res.status(400).json({
            codigo: 'IE_SuspeitoSemVinculo',
            mensagem: 'A inativação só é permitida quando há vínculo com investigação. Use Excluir.'
        });
    }
    db.prepare("UPDATE Suspeito SET Status = 'INATIVO' WHERE Id = ?").run(id);
    res.json({ codigo: 'IS_InativacaoSuspeito', mensagem: 'Suspeito inativado com sucesso.' });
});

router.delete('/api/suspeitos/:id', exigirSessao, (req, res) => {
    const id = Number(req.params.id);
    const vinculos = db.prepare('SELECT COUNT(*) AS c FROM Investigacao WHERE CodSuspeito = ?').get(id).c;
    if (vinculos > 0) {
        return res.status(400).json({
            codigo: 'IE_SuspeitoVinculado',
            mensagem: 'Cadastro associado a investigação não pode ser excluído. Utilize Inativar.'
        });
    }
    db.prepare('DELETE FROM Suspeito WHERE Id = ?').run(id);
    res.json({ codigo: 'IS_ExclusaoSuspeito', mensagem: 'Suspeito excluído permanentemente.' });
});

module.exports = router;
