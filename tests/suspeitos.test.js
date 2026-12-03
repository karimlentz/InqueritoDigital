const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const {
  cadastrarSuspeito,
  atualizarSuspeito,
  excluirOuInativarSuspeito
} = require('../src/services/suspeitoService');

const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'config', 'schema.sql'), 'utf8');

describe('Regras de Negócio — CRUD de Suspeito (RF003, RF005, RF006/RF007)', () => {
  let db;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    db.exec(schemaSql);
  });

  afterEach(() => {
    db.close();
  });

  test('RF003: deve cadastrar suspeito válido com status inicial ATIVO e bloquear CPF duplicado', () => {
    const resultado = cadastrarSuspeito(db, {
      nome: 'Carlos Eduardo Silva',
      cpf: '529.982.247-25',
      apelido: 'Cadu'
    });

    expect(resultado.codigo).toBe('IS_CadastroSuspeito');
    expect(resultado.dados.Status).toBe('ATIVO');
    expect(resultado.dados.Cpf).toBe('52998224725');

    expect(() =>
      cadastrarSuspeito(db, {
        nome: 'Outro Nome',
        cpf: '52998224725'
      })
    ).toThrow('Já existe suspeito cadastrado com este CPF.');
  });

  test('RF005: deve atualizar dados do suspeito ignorando o próprio ID na validação de CPF único', () => {
    const criado = cadastrarSuspeito(db, {
      nome: 'Marcos Vinícius',
      cpf: '11144477735'
    }).dados;

    const atualizado = atualizarSuspeito(db, criado.Id, {
      nome: 'Marcos Vinícius Souza',
      cpf: '111.444.777-35',
      telefone: '(35) 99999-0000'
    });

    expect(atualizado.codigo).toBe('IS_AlteracaoSuspeito');
    expect(atualizado.dados.Nome).toBe('Marcos Vinícius Souza');
    expect(atualizado.dados.Status).toBe('ATIVO');
  });

  test('RF006 / RF007: deve excluir fisicamente suspeito sem vínculo e inativar quando vinculado', () => {
    const livre = cadastrarSuspeito(db, {
      nome: 'Suspeito Sem Caso',
      cpf: '52998224725'
    }).dados;

    const resExclusao = excluirOuInativarSuspeito(db, livre.Id);
    expect(resExclusao).toEqual({ acao: 'EXCLUIDO', codigo: 'IS_ExclusaoSuspeito' });
    expect(db.prepare('SELECT Id FROM Suspeito WHERE Id = ?').get(livre.Id)).toBeUndefined();

    const vinculado = cadastrarSuspeito(db, {
      nome: 'Suspeito Vinculado',
      cpf: '11144477735'
    }).dados;

    const inv = db.prepare(`
      INSERT INTO Investigador (Nome, Email, Unidade, SenhaHash)
      VALUES ('Delegado Teste', 'teste@pcmg.gov.br', '1ª DP', '$2b$12$hashficticio000000000000000000000000000000000000000000')
    `).run();

    db.prepare(`
      INSERT INTO Investigacao (NumeroInquerito, Titulo, Status, CodInvestigador, CodSuspeito)
      VALUES ('ISP-2026-0001', 'Caso Teste', 'ABERTA', ?, ?)
    `).run(inv.lastInsertRowid, vinculado.Id);

    const resInativacao = excluirOuInativarSuspeito(db, vinculado.Id);
    expect(resInativacao).toEqual({ acao: 'INATIVADO', codigo: 'IS_InativacaoSuspeito' });

    const aposInativar = db.prepare('SELECT Status FROM Suspeito WHERE Id = ?').get(vinculado.Id);
    expect(aposInativar.Status).toBe('INATIVO');
  });
});