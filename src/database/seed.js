const bcrypt = require('bcryptjs');
const db = require('./connection');

function semearBanco() {
    const count = db.prepare('SELECT COUNT(*) AS total FROM Investigador').get().total;
    if (count === 0) {
        const hash = bcrypt.hashSync('123456', 12);
        const insertInv = db.prepare(
            'INSERT INTO Investigador (Nome, Email, Matricula, Unidade, SenhaHash) VALUES (?, ?, ?, ?, ?)'
        );
        const insertMural = db.prepare('INSERT INTO Mural (CodInvestigador) VALUES (?)');

        const tx = db.transaction(() => {
            const seed = [
                ['Karim Soares Lentz', 'karim@pcmg.gov.br', 'MAT-1001', '1ª DP — Campus'],
                ['Júlio César Requena Fraga', 'julio@pcmg.gov.br', 'MAT-1002', '2ª DP — Campus'],
                ['Rafaella Tavares Moreira', 'rafaella@pcmg.gov.br', 'MAT-1003', '3ª DP — Campus']
            ];
            for (const [nome, email, mat, unidade] of seed) {
                const res = insertInv.run(nome, email, mat, unidade, hash);
                insertMural.run(res.lastInsertRowid);
            }
        });
        tx();
    }
}

module.exports = semearBanco;
