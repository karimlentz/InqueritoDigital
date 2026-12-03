const STATUS_CADASTRO = Object.freeze({
  ATIVO: 'ATIVO',
  INATIVO: 'INATIVO'
});

/**
 * Remove caracteres não numéricos de um CPF.
 * @param {string} cpf - CPF informado.
 * @returns {string} Apenas os dígitos do CPF.
 */
function limparCpf(cpf) {
  return String(cpf || '').replace(/\D/g, '');
}

/**
 * Valida quantidade de dígitos e dígitos verificadores de um CPF.
 * @param {string} cpfBruto - CPF com ou sem pontuação.
 * @returns {boolean} Verdadeiro se o CPF for matematicamente válido.
 */
function validarCpf(cpfBruto) {
  const cpf = limparCpf(cpfBruto);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) {
    return false;
  }

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += Number(cpf.charAt(i)) * (10 - i);
  }
  let digito1 = (soma * 10) % 11;
  if (digito1 === 10) digito1 = 0;
  if (digito1 !== Number(cpf.charAt(9))) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += Number(cpf.charAt(i)) * (11 - i);
  }
  let digito2 = (soma * 10) % 11;
  if (digito2 === 10) digito2 = 0;

  return digito2 === Number(cpf.charAt(10));
}

/**
 * Cadastra um novo suspeito aplicando validações de obrigatoriedade, CPF e unicidade (RF003).
 * @param {object} db - Instância ativa do banco SQLite (better-sqlite3).
 * @param {object} dados - Dados do suspeito (nome, cpf, apelido, telefone, descricao).
 * @returns {object} Resultado padronizado com código IS_CadastroSuspeito e dados inseridos.
 */
function cadastrarSuspeito(db, dados) {
  const cpfLimpo = limparCpf(dados?.cpf);
  if (!dados?.nome || !dados.nome.trim() || !validarCpf(cpfLimpo)) {
    const erro = new Error('Informe um nome completo e um CPF válido.');
    erro.codigo = 'IE_CadastroSuspeitoCampoInvalido';
    throw erro;
  }

  const existente = db.prepare('SELECT Id FROM Suspeito WHERE Cpf = ?').get(cpfLimpo);
  if (existente) {
    const erro = new Error('Já existe suspeito cadastrado com este CPF.');
    erro.codigo = 'IE_CadastroSuspeitoDuplicado';
    throw erro;
  }

  const info = db.prepare(`
    INSERT INTO Suspeito (Nome, Cpf, Apelido, Telefone, Descricao, Status)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    dados.nome.trim(),
    cpfLimpo,
    dados.apelido?.trim() || null,
    dados.telefone?.trim() || null,
    dados.descricao?.trim() || null,
    STATUS_CADASTRO.ATIVO
  );

  const criado = db.prepare('SELECT * FROM Suspeito WHERE Id = ?').get(info.lastInsertRowid);
  return { codigo: 'IS_CadastroSuspeito', dados: criado };
}

/**
 * Atualiza os dados cadastrais de um suspeito preservando Status e vínculos (RF005).
 * @param {object} db - Instância ativa do banco SQLite.
 * @param {number} id - Identificador do suspeito.
 * @param {object} dados - Novos dados cadastrais.
 * @returns {object} Resultado padronizado com código IS_AlteracaoSuspeito e dados atualizados.
 */
function atualizarSuspeito(db, id, dados) {
  const atual = db.prepare('SELECT * FROM Suspeito WHERE Id = ?').get(id);
  if (!atual) {
    const erro = new Error('Suspeito não encontrado.');
    erro.codigo = 'IE_SuspeitoNaoEncontrado';
    throw erro;
  }

  const cpfLimpo = limparCpf(dados?.cpf);
  if (!dados?.nome || !dados.nome.trim() || !validarCpf(cpfLimpo)) {
    const erro = new Error('Informe um nome completo e um CPF válido.');
    erro.codigo = 'IE_CadastroSuspeitoCampoInvalido';
    throw erro;
  }

  const duplicado = db
    .prepare('SELECT Id FROM Suspeito WHERE Cpf = ? AND Id <> ?')
    .get(cpfLimpo, id);
  if (duplicado) {
    const erro = new Error('Já existe suspeito cadastrado com este CPF.');
    erro.codigo = 'IE_AlteracaoSuspeitoDuplicado';
    throw erro;
  }

  db.prepare(`
    UPDATE Suspeito
    SET Nome = ?, Cpf = ?, Apelido = ?, Telefone = ?, Descricao = ?
    WHERE Id = ?
  `).run(
    dados.nome.trim(),
    cpfLimpo,
    dados.apelido?.trim() || null,
    dados.telefone?.trim() || null,
    dados.descricao?.trim() || null,
    id
  );

  const atualizado = db.prepare('SELECT * FROM Suspeito WHERE Id = ?').get(id);
  return { codigo: 'IS_AlteracaoSuspeito', dados: atualizado };
}

/**
 * Exclui fisicamente um suspeito sem vínculos (RF006) ou inativa quando vinculado (RF007).
 * @param {object} db - Instância ativa do banco SQLite.
 * @param {number} id - Identificador do suspeito.
 * @returns {object} Resultado indicando EXCLUSAO ou INATIVACAO.
 */
function excluirOuInativarSuspeito(db, id) {
  const atual = db.prepare('SELECT * FROM Suspeito WHERE Id = ?').get(id);
  if (!atual) {
    const erro = new Error('Suspeito não encontrado.');
    erro.codigo = 'IE_SuspeitoNaoEncontrado';
    throw erro;
  }

  const vinculo = db
    .prepare('SELECT COUNT(*) AS total FROM Investigacao WHERE CodSuspeito = ?')
    .get(id);

  if (vinculo.total > 0) {
    db.prepare('UPDATE Suspeito SET Status = ? WHERE Id = ?').run(STATUS_CADASTRO.INATIVO, id);
    return { acao: 'INATIVADO', codigo: 'IS_InativacaoSuspeito' };
  }

  db.prepare('DELETE FROM Suspeito WHERE Id = ?').run(id);
  return { acao: 'EXCLUIDO', codigo: 'IS_ExclusaoSuspeito' };
}

module.exports = {
  STATUS_CADASTRO,
  cadastrarSuspeito,
  atualizarSuspeito,
  excluirOuInativarSuspeito
};