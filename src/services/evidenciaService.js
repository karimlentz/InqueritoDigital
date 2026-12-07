const { STATUS_CADASTRO } = require('../utils/constantes');
const { validarDadosEvidenciaDetalhado } = require('../utils/evidencias');

function criarErroNegocio(codigo, mensagem, statusHttp = 400) {
  const erro = new Error(mensagem);
  erro.codigo = codigo;
  erro.statusHttp = statusHttp;
  return erro;
}

function cadastrarEvidencia(banco, dadosBrutos) {
  const { valido, erros, dados } = validarDadosEvidenciaDetalhado(dadosBrutos);
  if (!valido) {
    const erro = criarErroNegocio(
      'IE_CadastroEvidenciaCampoInvalido',
      `Preencha todos os campos obrigatórios da evidência com data válida. Campos: ${erros.join(', ')}`
    );
    erro.campos = erros;
    throw erro;
  }

  const duplicada = banco
    .prepare('SELECT Id FROM Evidencia WHERE Protocolo = ?')
    .get(dados.protocolo);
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
      dados.protocolo,
      dados.tipo,
      dados.descricao,
      dados.localColeta,
      dados.dataColeta,
      STATUS_CADASTRO.ATIVO
    );

  const criada = banco
    .prepare('SELECT * FROM Evidencia WHERE Id = ?')
    .get(resultado.lastInsertRowid);
  return { codigo: 'IS_CadastroEvidencia', dados: criada };
}

function atualizarEvidencia(banco, identificador, dadosBrutos) {
  const existente = banco.prepare('SELECT Id FROM Evidencia WHERE Id = ?').get(identificador);
  if (!existente) {
    throw criarErroNegocio('IE_EvidenciaNaoEncontrada', 'Evidência não encontrada.', 404);
  }

  const { valido, erros, dados } = validarDadosEvidenciaDetalhado(dadosBrutos);
  if (!valido) {
    const erro = criarErroNegocio(
      'IE_AlteracaoEvidenciaCampoInvalido',
      `Preencha todos os campos obrigatórios da evidência com data válida. Campos: ${erros.join(', ')}`
    );
    erro.campos = erros;
    throw erro;
  }

  const duplicada = banco
    .prepare('SELECT Id FROM Evidencia WHERE Protocolo = ? AND Id <> ?')
    .get(dados.protocolo, identificador);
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
      dados.protocolo,
      dados.tipo,
      dados.descricao,
      dados.localColeta,
      dados.dataColeta,
      identificador
    );

  const atualizada = banco.prepare('SELECT * FROM Evidencia WHERE Id = ?').get(identificador);
  return { codigo: 'IS_AlteracaoEvidencia', dados: atualizada };
}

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