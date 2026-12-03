const express = require('express');
const banco = require('../database/connection');
const { exigirSessao: exigirAutenticacao } = require('../middlewares/auth');
const { STATUS_INVESTIGACAO } = require('../utils/constantes');
const {
  registrarInvestigacao,
  atualizarInvestigacao,
  encerrarInvestigacao,
  excluirInvestigacao
} = require('../services/investigacaoService');

const roteador = express.Router();

/**
 * Monta o dossiê completo de uma investigação com suspeito, evidências e histórico (RF014).
 * @param {number} identificador - ID da investigação.
 * @returns {object|null} Objeto completo do dossiê ou null se inexistente.
 */
function montarDossie(identificador) {
  const investigacao = banco
    .prepare(
      `SELECT investigacao.*,
              investigador.Nome AS NomeInvestigador,
              suspeito.Nome AS NomeSuspeito,
              suspeito.Cpf AS CpfSuspeito,
              suspeito.Status AS StatusSuspeito
       FROM Investigacao investigacao
       JOIN Investigador investigador ON investigador.Id = investigacao.CodInvestigador
       LEFT JOIN Suspeito suspeito ON suspeito.Id = investigacao.CodSuspeito
       WHERE investigacao.Id = ?`
    )
    .get(identificador);

  if (!investigacao) return null;

  const evidencias = banco
    .prepare(
      `SELECT evidencia.*
       FROM Evidencia evidencia
       JOIN InvestigacaoEvidencia vinculo ON vinculo.CodEvidencia = evidencia.Id
       WHERE vinculo.CodInvestigacao = ?
       ORDER BY evidencia.Id ASC`
    )
    .all(identificador);

  const historico = banco
    .prepare(
      `SELECT registro.*, investigador.Nome AS NomeInvestigador
       FROM HistoricoResponsavel registro
       JOIN Investigador investigador ON investigador.Id = registro.CodInvestigador
       WHERE registro.CodInvestigacao = ?
       ORDER BY registro.Id ASC`
    )
    .all(identificador);

  return { ...investigacao, evidencias, historico };
}

/**
 * Lista investigações com filtros de busca e status (RF019).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Lista JSON de investigações.
 */
roteador.get('/', exigirAutenticacao, (requisicao, resposta) => {
  const { busca, status } = requisicao.query;
  const condicoes = [];
  const parametros = [];

  if (status) {
    condicoes.push('investigacao.Status = ?');
    parametros.push(status);
  }
  if (busca && busca.trim()) {
    condicoes.push('(investigacao.NumeroInquerito LIKE ? OR investigacao.Titulo LIKE ?)');
    const termo = `%${busca.trim()}%`;
    parametros.push(termo, termo);
  }

  const clausulaWhere = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';
  const lista = banco
    .prepare(
      `SELECT investigacao.*,
              investigador.Nome AS NomeInvestigador,
              suspeito.Nome AS NomeSuspeito
       FROM Investigacao investigacao
       JOIN Investigador investigador ON investigador.Id = investigacao.CodInvestigador
       LEFT JOIN Suspeito suspeito ON suspeito.Id = investigacao.CodSuspeito
       ${clausulaWhere}
       ORDER BY investigacao.Id DESC`
    )
    .all(...parametros);

  return resposta.status(200).json({ dados: lista });
});

/**
 * Consulta o dossiê detalhado de uma investigação específica (RF014).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Dossiê completo ou 404.
 */
roteador.get('/:id', exigirAutenticacao, (requisicao, resposta) => {
  const dossie = montarDossie(Number(requisicao.params.id));
  if (!dossie) {
    return resposta.status(404).json({
      codigo: 'IE_InvestigacaoNaoEncontrada',
      mensagem: 'Investigação não encontrada.'
    });
  }
  return resposta.status(200).json({ dados: dossie });
});

/**
 * Registra uma nova investigação em transação atômica (RF013).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Investigação criada com status 201.
 */
roteador.post('/', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const payload = {
      ...requisicao.body,
      codInvestigador: requisicao.body.codInvestigador || requisicao.session.investigador.id
    };
    const resultado = registrarInvestigacao(banco, payload);
    return resposta.status(201).json({
      codigo: resultado.codigo,
      mensagem: 'Investigação registrada com sucesso.',
      dados: resultado.dados
    });
  } catch (erro) {
    return resposta.status(erro.statusHttp || 400).json({
      codigo: erro.codigo || 'IE_RegistroInvestigacaoCampoInvalido',
      mensagem: erro.message
    });
  }
});

/**
 * Atualiza uma investigação aberta validando suspeito e evidências ativas (RF015).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Investigação atualizada ou erro.
 */
roteador.put('/:id', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const identificador = Number(requisicao.params.id);
    const resultado = atualizarInvestigacao(banco, identificador, requisicao.body);
    return resposta.status(200).json({
      codigo: resultado.codigo,
      mensagem: 'Investigação atualizada com sucesso.',
      dados: resultado.dados
    });
  } catch (erro) {
    return resposta.status(erro.statusHttp || 400).json({
      codigo: erro.codigo || 'IE_AtualizacaoInvestigacaoInvalida',
      mensagem: erro.message
    });
  }
});

/**
 * Cancela uma investigação aberta mediante justificativa (RF016).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Investigação cancelada ou erro 400/404.
 */
roteador.patch('/:id/cancelar', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const identificador = Number(requisicao.params.id);
    const resultado = encerrarInvestigacao(
      banco,
      identificador,
      STATUS_INVESTIGACAO.CANCELADA,
      requisicao.body?.justificativa
    );
    return resposta.status(200).json({
      codigo: resultado.codigo,
      mensagem: 'Investigação cancelada com sucesso.',
      dados: resultado.dados
    });
  } catch (erro) {
    return resposta.status(erro.statusHttp || 400).json({
      codigo: erro.codigo || 'IE_InvestigacaoEncerrada',
      mensagem: erro.message
    });
  }
});

/**
 * Conclui uma investigação aberta mediante justificativa (RF017).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Investigação concluída ou erro 400/404.
 */
roteador.patch('/:id/concluir', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const identificador = Number(requisicao.params.id);
    const resultado = encerrarInvestigacao(
      banco,
      identificador,
      STATUS_INVESTIGACAO.CONCLUIDA,
      requisicao.body?.justificativa
    );
    return resposta.status(200).json({
      codigo: resultado.codigo,
      mensagem: 'Investigação concluída com sucesso.',
      dados: resultado.dados
    });
  } catch (erro) {
    return resposta.status(erro.statusHttp || 400).json({
      codigo: erro.codigo || 'IE_InvestigacaoEncerrada',
      mensagem: erro.message
    });
  }
});

/**
 * Exclui fisicamente uma investigação e seus vínculos dependentes (RF018).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Confirmação da exclusão ou 404.
 */
roteador.delete('/:id', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const identificador = Number(requisicao.params.id);
    const resultado = excluirInvestigacao(banco, identificador);
    return resposta.status(200).json({
      codigo: resultado.codigo,
      mensagem: 'Investigação excluída permanentemente.'
    });
  } catch (erro) {
    return resposta.status(erro.statusHttp || 400).json({
      codigo: erro.codigo || 'IE_InvestigacaoNaoEncontrada',
      mensagem: erro.message
    });
  }
});

module.exports = roteador;