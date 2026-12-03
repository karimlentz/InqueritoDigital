const STATUS_INVESTIGACAO = Object.freeze({
  ABERTA: 'ABERTA',
  CANCELADA: 'CANCELADA',
  CONCLUIDA: 'CONCLUIDA'
});

/**
 * Registra uma nova investigação em transação única (RF013 e RNF003).
 * @param {object} db - Instância ativa do banco SQLite.
 * @param {object} dados - Dados do caso (numeroInquerito, titulo, codInvestigador, codSuspeito, idsEvidencias).
 * @returns {object} Investigação criada e código IS_RegistroInvestigacao.
 */
function registrarInvestigacao(db, dados) {
  const { numeroInquerito, titulo, codInvestigador, codSuspeito = null, idsEvidencias = [] } = dados || {};

  if (!numeroInquerito?.trim() || !titulo?.trim() || !codInvestigador) {
    const erro = new Error('Número do inquérito, título e investigador responsável são obrigatórios.');
    erro.codigo = 'IE_RegistroInvestigacaoCampoInvalido';
    throw erro;
  }

  const duplicada = db
    .prepare('SELECT Id FROM Investigacao WHERE NumeroInquerito = ?')
    .get(numeroInquerito.trim());
  if (duplicada) {
    const erro = new Error('Já existe investigação com este número de inquérito.');
    erro.codigo = 'IE_InvestigacaoDuplicada';
    throw erro;
  }

  if (codSuspeito) {
    const suspeito = db.prepare('SELECT Status FROM Suspeito WHERE Id = ?').get(codSuspeito);
    if (!suspeito || suspeito.Status !== 'ATIVO') {
      const erro = new Error('Suspeito inexistente ou inativo.');
      erro.codigo = 'IE_SuspeitoInativo';
      throw erro;
    }
  }

  const executarTransacao = db.transaction(() => {
    const info = db.prepare(`
      INSERT INTO Investigacao (NumeroInquerito, Titulo, Status, CodInvestigador, CodSuspeito)
      VALUES (?, ?, ?, ?, ?)
    `).run(numeroInquerito.trim(), titulo.trim(), STATUS_INVESTIGACAO.ABERTA, codInvestigador, codSuspeito);

    const codInvestigacao = Number(info.lastInsertRowid);

    for (const codEvidencia of idsEvidencias) {
      const evidencia = db.prepare('SELECT Status FROM Evidencia WHERE Id = ?').get(codEvidencia);
      if (!evidencia || evidencia.Status !== 'ATIVO') {
        const erro = new Error('Apenas evidências ativas podem ser vinculadas.');
        erro.codigo = 'IE_EvidenciaInativa';
        throw erro;
      }

      const conflito = db.prepare(`
        SELECT i.Id
        FROM InvestigacaoEvidencia ie
        JOIN Investigacao i ON i.Id = ie.CodInvestigacao
        WHERE ie.CodEvidencia = ? AND i.Status = ?
      `).get(codEvidencia, STATUS_INVESTIGACAO.ABERTA);

      if (conflito) {
        const erro = new Error('Evidência já vinculada a outra investigação aberta.');
        erro.codigo = 'IE_EvidenciaVinculada';
        throw erro;
      }

      db.prepare('INSERT INTO InvestigacaoEvidencia (CodInvestigacao, CodEvidencia) VALUES (?, ?)')
        .run(codInvestigacao, codEvidencia);
    }

    db.prepare('INSERT INTO HistoricoResponsavel (CodInvestigacao, CodInvestigador) VALUES (?, ?)')
      .run(codInvestigacao, codInvestigador);

    return db.prepare('SELECT * FROM Investigacao WHERE Id = ?').get(codInvestigacao);
  });

  const criada = executarTransacao();
  return { codigo: 'IS_RegistroInvestigacao', dados: criada };
}

/**
 * Atualiza uma investigação aberta e registra troca de responsável em transação única (RF015).
 * @param {object} db - Instância ativa do banco SQLite.
 * @param {number} id - Identificador da investigação.
 * @param {object} dados - Dados atualizados (titulo, codInvestigador, codSuspeito, idsEvidencias).
 * @returns {object} Investigação atualizada e código IS_AtualizacaoInvestigacao.
 */
function atualizarInvestigacao(db, id, dados) {
  const atual = db.prepare('SELECT * FROM Investigacao WHERE Id = ?').get(id);
  if (!atual) {
    const erro = new Error('Investigação não encontrada.');
    erro.codigo = 'IE_InvestigacaoNaoEncontrada';
    throw erro;
  }

  if (atual.Status !== STATUS_INVESTIGACAO.ABERTA) {
    const erro = new Error('Investigações encerradas não podem ser editadas.');
    erro.codigo = 'IE_InvestigacaoEncerrada';
    throw erro;
  }

  const tituloNovo = dados?.titulo?.trim() || atual.Titulo;
  const responsavelNovo = dados?.codInvestigador || atual.CodInvestigador;
  const suspeitoNovo = dados?.codSuspeito !== undefined ? dados.codSuspeito : atual.CodSuspeito;
  const idsEvidencias = dados?.idsEvidencias || [];

  const executarAtualizacao = db.transaction(() => {
    db.prepare(`
      UPDATE Investigacao
      SET Titulo = ?, CodInvestigador = ?, CodSuspeito = ?
      WHERE Id = ?
    `).run(tituloNovo, responsavelNovo, suspeitoNovo, id);

    if (responsavelNovo !== atual.CodInvestigador) {
      db.prepare(`
        UPDATE HistoricoResponsavel
        SET DataFim = CURRENT_TIMESTAMP
        WHERE CodInvestigacao = ? AND DataFim IS NULL
      `).run(id);

      db.prepare('INSERT INTO HistoricoResponsavel (CodInvestigacao, CodInvestigador) VALUES (?, ?)')
        .run(id, responsavelNovo);
    }

    db.prepare('DELETE FROM InvestigacaoEvidencia WHERE CodInvestigacao = ?').run(id);
    for (const codEvidencia of idsEvidencias) {
      db.prepare('INSERT INTO InvestigacaoEvidencia (CodInvestigacao, CodEvidencia) VALUES (?, ?)')
        .run(id, codEvidencia);
    }

    return db.prepare('SELECT * FROM Investigacao WHERE Id = ?').get(id);
  });

  const atualizada = executarAtualizacao();
  return { codigo: 'IS_AtualizacaoInvestigacao', dados: atualizada };
}

/**
 * Exclui fisicamente uma investigação e seus vínculos dependentes preservando cadastros base (RF018).
 * @param {object} db - Instância ativa do banco SQLite.
 * @param {number} id - Identificador da investigação.
 * @returns {object} Confirmação padronizada IS_ExclusaoInvestigacao.
 */
function excluirInvestigacao(db, id) {
  const atual = db.prepare('SELECT Id FROM Investigacao WHERE Id = ?').get(id);
  if (!atual) {
    const erro = new Error('Investigação não encontrada.');
    erro.codigo = 'IE_InvestigacaoNaoEncontrada';
    throw erro;
  }

  const executarExclusao = db.transaction(() => {
    db.prepare('DELETE FROM InvestigacaoEvidencia WHERE CodInvestigacao = ?').run(id);
    db.prepare('DELETE FROM HistoricoResponsavel WHERE CodInvestigacao = ?').run(id);
    db.prepare('DELETE FROM Investigacao WHERE Id = ?').run(id);
  });

  executarExclusao();
  return { codigo: 'IS_ExclusaoInvestigacao' };
}

module.exports = {
  STATUS_INVESTIGACAO,
  registrarInvestigacao,
  atualizarInvestigacao,
  excluirInvestigacao
};