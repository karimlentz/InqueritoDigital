const { STATUS_CADASTRO } = require('../utils/constantes');
const { validarDadosEvidencia } = require('../utils/validadores');

/**
 * Cria um objeto de erro padronizado com código de interface IE_.
 * @param {string} codigo - Identificador do erro na interface.
 * @param {string} mensagem - Descrição legível do erro.
 * @param {number} statusHttp - Código HTTP associado.
 * @returns {Error} Instância de erro configurada.
 */
function criarErroNegocio(codigo, mensagem, statusHttp = 400) {
  const erro = new Error(mensagem);
  erro.codigo = codigo;
  erro.statusHttp = statusHttp;
  return erro;
}

/**
 * Cadastra uma nova evidência validando campos obrigatórios e unicidade (RF008).
 * @param {object} banco - Instância ativa do SQLite.
 * @param {object} dados - Dados da evidência (protocolo, tipo, descricao, localColeta, dataColeta).
 * @returns {object} Código IS_CadastroEvidencia e registro criado.
 * @throws {Error} Quando houver campo inválido ou protocolo duplicado.
 */
function cadastrarEvidencia(banco, dados) {
  if (!validarDadosEvidencia(dados)) {
    throw criarErroNegocio(
      'IE_CadastroEvidenciaCampoInvalido',
      'Preencha todos os campos obrigatórios da evidência com data válida.'
    );
  }

  const protocoloLimpo = dados.protocolo.trim();
  const duplicada = banco
    .prepare('SELECT Id FROM Evidencia WHERE Protocolo = ?')
    .get(protocoloLimpo);
  if (duplicada) {
    throw criarErroNegocio(
      'IE_CadastroEvidenciaDuplicada',
      'Já existe evidência cadastrada com este protocolo.',
      409
    );
  }

  const resultado = banco
    .prepare(
      `INSERT INTO Evidencia (Protocolo, Tipo, Descricao, LocalColeta, DataColeta, Status)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      protocoloLimpo,
      dados.tipo.trim(),
      dados.descricao.trim(),
      dados.localColeta.trim(),
      dados.dataColeta.trim(),
      STATUS_CADASTRO.ATIVO
    );

  const criada = banco
    .prepare('SELECT * FROM Evidencia WHERE Id = ?')
    .get(resultado.lastInsertRowid);
  return { codigo: 'IS_CadastroEvidencia', dados: criada };
}

/**
 * Atualiza uma evidência existente garantindo existência e unicidade (RF010).
 * @param {object} banco - Instância ativa do SQLite.
 * @param {number} identificador - ID da evidência.
 * @param {object} dados - Novos dados da evidência.
 * @returns {object} Código IS_AlteracaoEvidencia e registro atualizado.
 * @throws {Error} Quando a evidência não existir, tiver campos inválidos ou duplicidade.
 */
function atualizarEvidencia(banco, identificador, dados) {
  const existente = banco.prepare('SELECT Id FROM Evidencia WHERE Id = ?').get(identificador);
  if (!existente) {
    throw criarErroNegocio('IE_EvidenciaNaoEncontrada', 'Evidência não encontrada.', 404);
  }

  if (!validarDadosEvidencia(dados)) {
    throw criarErroNegocio(
      'IE_AlteracaoEvidenciaCampoInvalido',
      'Preencha todos os campos obrigatórios da evidência com data válida.'
    );
  }

  const protocoloLimpo = dados.protocolo.trim();
  const duplicada = banco
    .prepare('SELECT Id FROM Evidencia WHERE Protocolo = ? AND Id <> ?')
    .get(protocoloLimpo, identificador);
  if (duplicada) {
    throw criarErroNegocio(
      'IE_AlteracaoEvidenciaDuplicada',
      'Já existe evidência cadastrada com este protocolo.',
      409
    );
  }

  banco
    .prepare(
      `UPDATE Evidencia
       SET Protocolo = ?, Tipo = ?, Descricao = ?, LocalColeta = ?, DataColeta = ?
       WHERE Id = ?`
    )
    .run(
      protocoloLimpo,
      dados.tipo.trim(),
      dados.descricao.trim(),
      dados.localColeta.trim(),
      dados.dataColeta.trim(),
      identificador
    );

  const atualizada = banco.prepare('SELECT * FROM Evidencia WHERE Id = ?').get(identificador);
  return { codigo: 'IS_AlteracaoEvidencia', dados: atualizada };
}

/**
 * Exclui fisicamente evidência livre ou inativa quando alocada (RF011 / RF012).
 * @param {object} banco - Instância ativa do SQLite.
 * @param {number} identificador - ID da evidência.
 * @returns {object} Resultado da operação de exclusão ou inativação.
 * @throws {Error} Quando a evidência não for encontrada.
 */
function excluirOuInativarEvidencia(banco, identificador) {
  const existente = banco.prepare('SELECT Id FROM Evidencia WHERE Id = ?').get(identificador);
  if (!existente) {
    throw criarErroNegocio('IE_EvidenciaNaoEncontrada', 'Evidência não encontrada.', 404);
  }

  const vinculos = banco
    .prepare('SELECT COUNT(*) AS total FROM InvestigacaoEvidencia WHERE CodEvidencia = ?')
    .get(identificador);

  if (vinculos.total > 0) {
    banco
      .prepare('UPDATE Evidencia SET Status = ? WHERE Id = ?')
      .run(STATUS_CADASTRO.INATIVO, identificador);
    return {
      acao: STATUS_CADASTRO.INATIVO,
      codigo: 'IS_InativacaoEvidencia',
      mensagem: 'Evidência vinculada a investigação foi marcada como INATIVA.'
    };
  }

  banco.prepare('DELETE FROM Evidencia WHERE Id = ?').run(identificador);
  return {
    acao: 'EXCLUIDA',
    codigo: 'IS_ExclusaoEvidencia',
    mensagem: 'Evidência excluída permanentemente.'
  };
}

module.exports = {
  cadastrarEvidencia,
  atualizarEvidencia,
  excluirOuInativarEvidencia
};