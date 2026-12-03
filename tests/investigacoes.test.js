const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const {
  registrarInvestigacao,
  atualizarInvestigacao,
  excluirInvestigacao
} = require('../src/services/investigacaoService');

const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'config', 'schema.sql'), 'utf8');

describe('Regras de Negócio — CRUD Complexo de Investigação (RF013, RF015, RF018, RNF003)', () => {
  let db;
  let idInvestigador1;
  let idInvestigador2;
  let idSuspeitoAtivo;
  let idEvidencia1;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    db.exec(schemaSql);

    idInvestigador1 = Number(
      db.prepare(`
        INSERT INTO Investigador (Nome, Email, Unidade, SenhaHash)
        VALUES ('Karim Lentz', 'karim@pcmg.gov.br', 'DHPP', '$2b$12$hashficticio111111111111111111111111111111111111111111')
      `).run().lastInsertRowid
    );

    idInvestigador2 = Number(
      db.prepare(`
        INSERT INTO Investigador (Nome, Email, Unidade, SenhaHash)
        VALUES ('Julio Fraga', 'julio@pcmg.gov.br', 'DHPP', '$2b$12$hashficticio222222222222222222222222222222222222222222')
      `).run().lastInsertRowid
    );

    idSuspeitoAtivo = Number(
      db.prepare(`
        INSERT INTO Suspeito (Nome, Cpf, Status)
        VALUES ('Suspeito Alvo', '52998224725', 'ATIVO')
      `).run().lastInsertRowid
    );

    idEvidencia1 = Number(
      db.prepare(`
        INSERT INTO Evidencia (Protocolo, Tipo, Descricao, LocalColeta, DataColeta, Status)
        VALUES ('PER-2026-001', 'Documentos', 'Notebook apreendido', 'Sala 2', '2026-10-10', 'ATIVO')
      `).run().lastInsertRowid
    );
  });

  afterEach(() => {
    db.close();
  });

  test('RF013 / RNF003: deve registrar investigação com histórico inicial e bloquear evidência já vinculada', () => {
    const caso1 = registrarInvestigacao(db, {
      numeroInquerito: 'ISP-2026-0101',
      titulo: 'Operação Alpha',
      codInvestigador: idInvestigador1,
      codSuspeito: idSuspeitoAtivo,
      idsEvidencias: [idEvidencia1]
    });

    expect(caso1.codigo).toBe('IS_RegistroInvestigacao');
    expect(caso1.dados.Status).toBe('ABERTA');

    const historico = db
      .prepare('SELECT * FROM HistoricoResponsavel WHERE CodInvestigacao = ?')
      .all(caso1.dados.Id);
    expect(historico).toHaveLength(1);
    expect(historico[0].CodInvestigador).toBe(idInvestigador1);

    // Tentativa de vincular a mesma evidência em outro caso aberto deve disparar rollback
    expect(() =>
      registrarInvestigacao(db, {
        numeroInquerito: 'ISP-2026-0102',
        titulo: 'Operação Beta',
        codInvestigador: idInvestigador2,
        idsEvidencias: [idEvidencia1]
      })
    ).toThrow('Evidência já vinculada a outra investigação aberta.');

    const casoBeta = db
      .prepare('SELECT Id FROM Investigacao WHERE NumeroInquerito = ?')
      .get('ISP-2026-0102');
    expect(casoBeta).toBeUndefined();
  });

  test('RF015: deve atualizar investigação aberta, registrar troca de responsável e bloquear caso encerrado', () => {
    const criada = registrarInvestigacao(db, {
      numeroInquerito: 'ISP-2026-0201',
      titulo: 'Caso Inicial',
      codInvestigador: idInvestigador1,
      codSuspeito: idSuspeitoAtivo,
      idsEvidencias: [idEvidencia1]
    }).dados;

    const atualizada = atualizarInvestigacao(db, criada.Id, {
      titulo: 'Caso Atualizado',
      codInvestigador: idInvestigador2,
      codSuspeito: null,
      idsEvidencias: []
    });

    expect(atualizada.codigo).toBe('IS_AtualizacaoInvestigacao');
    expect(atualizada.dados.Titulo).toBe('Caso Atualizado');
    expect(atualizada.dados.CodSuspeito).toBeNull();

    const historicos = db
      .prepare('SELECT * FROM HistoricoResponsavel WHERE CodInvestigacao = ? ORDER BY Id ASC')
      .all(criada.Id);
    expect(historicos).toHaveLength(2);
    expect(historicos[0].DataFim).not.toBeNull();
    expect(historicos[1].CodInvestigador).toBe(idInvestigador2);
    expect(historicos[1].DataFim).toBeNull();

    // Encerrar caso e validar bloqueio de edição
    db.prepare(`
      UPDATE Investigacao
      SET Status = 'CONCLUIDA', Justificativa = 'Relatório final enviado ao MP.', DataFechamento = CURRENT_TIMESTAMP
      WHERE Id = ?
    `).run(criada.Id);

    expect(() =>
      atualizarInvestigacao(db, criada.Id, { titulo: 'Tentativa Inválida' })
    ).toThrow('Investigações encerradas não podem ser editadas.');
  });

  test('RF018: deve excluir fisicamente investigação e vínculos preservando investigador, suspeito e evidência', () => {
    const criada = registrarInvestigacao(db, {
      numeroInquerito: 'ISP-2026-0301',
      titulo: 'Caso para Exclusão',
      codInvestigador: idInvestigador1,
      codSuspeito: idSuspeitoAtivo,
      idsEvidencias: [idEvidencia1]
    }).dados;

    const res = excluirInvestigacao(db, criada.Id);
    expect(res.codigo).toBe('IS_ExclusaoInvestigacao');

    expect(db.prepare('SELECT Id FROM Investigacao WHERE Id = ?').get(criada.Id)).toBeUndefined();
    expect(
      db.prepare('SELECT * FROM InvestigacaoEvidencia WHERE CodInvestigacao = ?').all(criada.Id)
    ).toHaveLength(0);
    expect(
      db.prepare('SELECT * FROM HistoricoResponsavel WHERE CodInvestigacao = ?').all(criada.Id)
    ).toHaveLength(0);

    // Entidades independentes devem permanecer intactas
    expect(db.prepare('SELECT Id FROM Investigador WHERE Id = ?').get(idInvestigador1)).toBeDefined();
    expect(db.prepare('SELECT Id FROM Suspeito WHERE Id = ?').get(idSuspeitoAtivo)).toBeDefined();
    expect(db.prepare('SELECT Id FROM Evidencia WHERE Id = ?').get(idEvidencia1)).toBeDefined();
  });
});