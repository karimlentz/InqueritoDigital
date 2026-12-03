const { STATUS_CADASTRO, STATUS_INVESTIGACAO } = require('../utils/constantes');

/**
 * Cria um erro de negócio padronizado com código IE_ e status HTTP.
 * @param {string} codigo - Identificador de erro na interface.
 * @param {string} mensagem - Mensagem explicativa ao usuário.
 * @param {number} statusHttp - Código HTTP correspondente.
 * @returns {Error} Erro configurado.
 */
function criarErroInvestigacao(codigo, mensagem, statusHttp = 400) {
  const erro = new Error(mensagem);
  erro.codigo = codigo;
  erro.statusHttp = statusHttp;
  return erro;
}

/**
 * Valida se o suspeito informado existe e está com status ATIVO.
 * @param {object} banco - Instância ativa do SQLite.
 * @param {number|null} codigoSuspeito - Identificador do suspeito opcional.
 * @throws {Error} Caso o suspeito não exista ou esteja INATIVO.
 */
function validarSuspeitoAtivo(banco, codigoSuspeito) {
  if (!codigoSuspeito) return;
  const suspeito = banco.prepare('SELECT Status FROM Suspeito WHERE Id = ?').get(codigoSuspeito);
  if (!suspeito || suspeito.Status !== STATUS_CADASTRO.ATIVO) {
    throw criarErroInvestigacao('IE_SuspeitoInativo', 'Suspeito inexistente ou inativo.');
  }
}

/**
 * Valida se cada evidência está ATIVA e livre de outras investigações ABERTAS.
 * @param {object} banco - Instância ativa do SQLite.
 * @param {Array<number>} listaEvidencias - Identificadores das evidências.
 * @param {number|null} ignorarInvestigacaoId - ID da investigação atual em caso de edição.
 * @throws {Error} Caso alguma evidência esteja inativa ou alocada em outro caso aberto.
 */
function validarEvidenciasDisponiveis(banco, listaEvidencias, ignorarInvestigacaoId = null) {
  for (const codigoEvidencia of listaEvidencias) {
    const evidencia = banco
      .prepare('SELECT Status FROM Evidencia WHERE Id = ?')
      .get(codigoEvidencia);
    if (!evidencia || evidencia.Status !== STATUS_CADASTRO.ATIVO) {
      throw criarErroInvestigacao(
        'IE_EvidenciaInativa',
        'Apenas evidências ativas podem ser vinculadas.'
      );
    }

    const conflito = banco
      .prepare(
        `SELECT investigacao.Id
         FROM InvestigacaoEvidencia vinculo
         JOIN Investigacao investigacao ON investigacao.Id = vinculo.CodInvestigacao
         WHERE vinculo.CodEvidencia = ?
           AND investigacao.Status = ?
           AND (? IS NULL OR investigacao.Id <> ?)`
      )
      .get(
        codigoEvidencia,
        STATUS_INVESTIGACAO.ABERTA,
        ignorarInvestigacaoId,
        ignorarInvestigacaoId
      );

    if (conflito) {
      throw criarErroInvestigacao(
        'IE_EvidenciaVinculada',
        'Evidência já vinculada a outra investigação aberta.',
        409
      );
    }
  }
}

/**
 * Registra uma nova investigação em transação atômica (RF013 e RNF003).
 * @param {object} banco - Instância ativa do SQLite.
 * @param {object} dados - Dados do inquérito.
 * @returns {object} Código IS_RegistroInvestigacao e investigação criada.
 * @throws {Error} Em caso de campos inválidos, duplicidade ou conflito de vínculos.
 */
function registrarInvestigacao(banco, dados) {
  const {
    numeroInquerito,
    titulo,
    codInvestigador,
    codSuspeito = null,
    idsEvidencias = []
  } = dados || {};

  if (!numeroInquerito?.trim() || !titulo?.trim() || !codInvestigador) {
    throw criarErroInvestigacao(
      'IE_RegistroInvestigacaoCampoInvalido',
      'Número do inquérito, título e investigador responsável são obrigatórios.'
    );
  }

  const duplicada = banco
    .prepare('SELECT Id FROM Investigacao WHERE NumeroInquerito = ?')
    .get(numeroInquerito.trim());
  if (duplicada) {
    throw criarErroInvestigacao(
      'IE_InvestigacaoDuplicada',
      'Já existe investigação com este número de inquérito.',
      409
    );
  }

  const executarTransacao = banco.transaction(() => {
    validarSuspeitoAtivo(banco, codSuspeito);
    validarEvidenciasDisponiveis(banco, idsEvidencias, null);

    const insercao = banco
      .prepare(
        `INSERT INTO Investigacao (NumeroInquerito, Titulo, Status, CodInvestigador, CodSuspeito)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        numeroInquerito.trim(),
        titulo.trim(),
        STATUS_INVESTIGACAO.ABERTA,
        codInvestigador,
        codSuspeito
      );

    const codigoInvestigacao = Number(insercao.lastInsertRowid);
    for (const codigoEvidencia of idsEvidencias) {
      banco
        .prepare('INSERT INTO InvestigacaoEvidencia (CodInvestigacao, CodEvidencia) VALUES (?, ?)')
        .run(codigoInvestigacao, codigoEvidencia);
    }

    banco
      .prepare('INSERT INTO HistoricoResponsavel (CodInvestigacao, CodInvestigador) VALUES (?, ?)')
      .run(codigoInvestigacao, codInvestigador);

    return banco.prepare('SELECT * FROM Investigacao WHERE Id = ?').get(codigoInvestigacao);
  });

  return { codigo: 'IS_RegistroInvestigacao', dados: executarTransacao() };
}

/**
 * Atualiza investigação aberta validando suspeito/evidências ativas (RF015).
 * @param {object} banco - Instância ativa do SQLite.
 * @param {number} identificador - ID da investigação.
 * @param {object} dados - Dados atualizados.
 * @returns {object} Código IS_AtualizacaoInvestigacao e investigação atualizada.
 * @throws {Error} Quando inexistente, encerrada ou com vínculos inválidos/inativos.
 */
function atualizarInvestigacao(banco, identificador, dados) {
  const atual = banco.prepare('SELECT * FROM Investigacao WHERE Id = ?').get(identificador);
  if (!atual) {
    throw criarErroInvestigacao('IE_InvestigacaoNaoEncontrada', 'Investigação não encontrada.', 404);
  }
  if (atual.Status !== STATUS_INVESTIGACAO.ABERTA) {
    throw criarErroInvestigacao(
      'IE_InvestigacaoEncerrada',
      'Investigações encerradas não podem ser editadas.'
    );
  }

  const tituloNovo = dados?.titulo?.trim() || atual.Titulo;
  const responsavelNovo = dados?.codInvestigador || atual.CodInvestigador;
  const suspeitoNovo = dados?.codSuspeito !== undefined ? dados.codSuspeito : atual.CodSuspeito;
  const listaEvidencias = dados?.idsEvidencias || [];

  const executarAtualizacao = banco.transaction(() => {
    validarSuspeitoAtivo(banco, suspeitoNovo);
    validarEvidenciasDisponiveis(banco, listaEvidencias, identificador);

    banco
      .prepare(
        `UPDATE Investigacao
         SET Titulo = ?, CodInvestigador = ?, CodSuspeito = ?
         WHERE Id = ?`
      )
      .run(tituloNovo, responsavelNovo, suspeitoNovo, identificador);

    if (responsavelNovo !== atual.CodInvestigador) {
      banco
        .prepare(
          `UPDATE HistoricoResponsavel
           SET DataFim = CURRENT_TIMESTAMP
           WHERE CodInvestigacao = ? AND DataFim IS NULL`
        )
        .run(identificador);
      banco
        .prepare('INSERT INTO HistoricoResponsavel (CodInvestigacao, CodInvestigador) VALUES (?, ?)')
        .run(identificador, responsavelNovo);
    }

    banco.prepare('DELETE FROM InvestigacaoEvidencia WHERE CodInvestigacao = ?').run(identificador);
    for (const codigoEvidencia of listaEvidencias) {
      banco
        .prepare('INSERT INTO InvestigacaoEvidencia (CodInvestigacao, CodEvidencia) VALUES (?, ?)')
        .run(identificador, codigoEvidencia);
    }

    return banco.prepare('SELECT * FROM Investigacao WHERE Id = ?').get(identificador);
  });

  return { codigo: 'IS_AtualizacaoInvestigacao', dados: executarAtualizacao() };
}

/**
 * Encerra uma investigação aberta como CANCELADA ou CONCLUIDA (RF016 / RF017).
 * @param {object} banco - Instância ativa do SQLite.
 * @param {number} identificador - ID da investigação.
 * @param {string} statusDestino - CANCELADA ou CONCLUIDA.
 * @param {string} justificativa - Motivo obrigatório do encerramento.
 * @returns {object} Código IS_ correspondente e registro encerrado.
 * @throws {Error} Quando inexistente, já encerrada ou sem justificativa.
 */
function encerrarInvestigacao(banco, identificador, statusDestino, justificativa) {
  if (!justificativa || !justificativa.trim()) {
    throw criarErroInvestigacao(
      'IE_JustificativaObrigatoria',
      'Informe a justificativa para encerrar a investigação.'
    );
  }

  const existente = banco
    .prepare('SELECT Id, Status FROM Investigacao WHERE Id = ?')
    .get(identificador);
  if (!existente) {
    throw criarErroInvestigacao('IE_InvestigacaoNaoEncontrada', 'Investigação não encontrada.', 404);
  }
  if (existente.Status !== STATUS_INVESTIGACAO.ABERTA) {
    throw criarErroInvestigacao(
      'IE_InvestigacaoEncerrada',
      'Esta investigação já se encontra encerrada.'
    );
  }

  const resultado = banco
    .prepare(
      `UPDATE Investigacao
       SET Status = ?, Justificativa = ?, DataFechamento = CURRENT_TIMESTAMP
       WHERE Id = ? AND Status = ?`
    )
    .run(statusDestino, justificativa.trim(), identificador, STATUS_INVESTIGACAO.ABERTA);

  if (resultado.changes === 0) {
    throw criarErroInvestigacao(
      'IE_InvestigacaoEncerrada',
      'Não foi possível encerrar a investigação.'
    );
  }

  const codigo =
    statusDestino === STATUS_INVESTIGACAO.CANCELADA
      ? 'IS_CancelamentoInvestigacao'
      : 'IS_ConclusaoInvestigacao';
  const encerrada = banco.prepare('SELECT * FROM Investigacao WHERE Id = ?').get(identificador);

  return { codigo, dados: encerrada };
}

/**
 * Exclui fisicamente uma investigação e seus vínculos dependentes (RF018).
 * @param {object} banco - Instância ativa do SQLite.
 * @param {number} identificador - ID da investigação.
 * @returns {object} Confirmação IS_ExclusaoInvestigacao.
 * @throws {Error} Quando a investigação não existir.
 */
function excluirInvestigacao(banco, identificador) {
  const existente = banco.prepare('SELECT Id FROM Investigacao WHERE Id = ?').get(identificador);
  if (!existente) {
    throw criarErroInvestigacao('IE_InvestigacaoNaoEncontrada', 'Investigação não encontrada.', 404);
  }

  const executarExclusao = banco.transaction(() => {
    banco.prepare('DELETE FROM InvestigacaoEvidencia WHERE CodInvestigacao = ?').run(identificador);
    banco.prepare('DELETE FROM HistoricoResponsavel WHERE CodInvestigacao = ?').run(identificador);
    banco.prepare('DELETE FROM Investigacao WHERE Id = ?').run(identificador);
  });

  executarExclusao();
  return { codigo: 'IS_ExclusaoInvestigacao' };
}

module.exports = {
  registrarInvestigacao,
  atualizarInvestigacao,
  encerrarInvestigacao,
  excluirInvestigacao
};