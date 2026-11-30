const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database/connection');
const { exigirSessao } = require('../middlewares/auth');

const router = express.Router();

// 1. AUTENTICAÇÃO (RF001, RF002)
router.post('/api/auth/login', (req, res) => {
    const { credencial, senha } = req.body;
    if (!credencial || !senha) {
        return res.status(400).json({ codigo: 'IE_LoginCamposObrigatorios', mensagem: 'Informe e-mail e senha' });
    }

    const inv = db.prepare(
        'SELECT * FROM Investigador WHERE LOWER(Email) = LOWER(?) OR LOWER(Matricula) = LOWER(?)'
    ).get(credencial.trim(), credencial.trim());

    if (!inv || !bcrypt.compareSync(senha, inv.SenhaHash)) {
        return res.status(401).json({ codigo: 'IE_LoginSenhaInvalida', mensagem: 'Credenciais inválidas' });
    }

    const usuario = { id: inv.Id, nome: inv.Nome, email: inv.Email, matricula: inv.Matricula, unidade: inv.Unidade };
    req.session.investigador = usuario;
    res.json({ codigo: 'IS_Login', mensagem: 'Login realizado com sucesso', usuario });
});

router.post('/api/auth/register', (req, res) => {
    const { nome, unidade, email, matricula, senha } = req.body;
    if (!nome?.trim() || !unidade?.trim() || !email?.trim() || !senha || senha.length < 6 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return res.status(400).json({
            codigo: 'IE_CadastroInvestigadorCampoInvalido',
            mensagem: 'Nome, e-mail, unidade e senha (mínimo 6 caracteres) são obrigatórios'
        });
    }

    const dupEmail = db.prepare('SELECT Id FROM Investigador WHERE LOWER(Email) = LOWER(?)').get(email.trim());
    if (dupEmail) {
        return res.status(409).json({
            codigo: 'IE_InvestigadorDuplicado',
            mensagem: 'Já existe investigador cadastrado com este e-mail'
        });
    }

    if (matricula?.trim()) {
        const dupMat = db.prepare('SELECT Id FROM Investigador WHERE LOWER(Matricula) = LOWER(?)').get(matricula.trim());
        if (dupMat) {
            return res.status(409).json({
                codigo: 'IE_InvestigadorDuplicado',
                mensagem: 'Já existe investigador cadastrado com esta matrícula'
            });
        }
    }

    const hash = bcrypt.hashSync(senha, 12);
    const tx = db.transaction(() => {
        const info = db.prepare(
            'INSERT INTO Investigador (Nome, Email, Matricula, Unidade, SenhaHash) VALUES (?, ?, ?, ?, ?)'
        ).run(nome.trim(), email.trim(), matricula?.trim() || null, unidade.trim(), hash);
        db.prepare('INSERT INTO Mural (CodInvestigador) VALUES (?)').run(info.lastInsertRowid);
        return info.lastInsertRowid;
    });

    const id = tx();
    res.status(201).json({
        codigo: 'IS_CadastroInvestigador',
        mensagem: 'Investigador cadastrado com sucesso. Faça seu login.',
        id
    });
});

router.get('/api/auth/me', exigirSessao, (req, res) => {
    const investigadores = db.prepare('SELECT Id, Nome, Email, Matricula, Unidade FROM Investigador ORDER BY Nome').all();
    res.json({ usuario: req.session.investigador, investigadores });
});

router.post('/api/auth/logout', (req, res) => {
    req.session.destroy(() => res.json({ codigo: 'IS_Logout', mensagem: 'Sessão encerrada.' }));
});

module.exports = router;
