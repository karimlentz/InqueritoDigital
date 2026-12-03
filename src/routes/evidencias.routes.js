const express = require('express');
const banco = require('../database/connection');
const { exigirSessao: exigirAutenticacao } = require('../middlewares/auth');
const {
  cadastrarEvidencia,
  atualizarEvidencia,
  excluirOuInativarEvidencia
} = require('../services/evidenciaService');

const roteador = express.Router();

/**
 * Lista todas as evidências cadastradas com filtros opcionais (RF009).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Lista JSON de evidências.
 */
roteador.get('/', exigirAutenticacao, (requisicao, resposta) => {
  const { busca, status } = requisicao.query;
  const condicoes = [];
  const parametros = [];

  if (status) {
    condicoes.push('Status = ?');
    parametros.push(status);
  }
  if (busca && busca.trim()) {
    condicoes.push('(Protocolo LIKE ? OR Tipo LIKE ? OR Descricao LIKE ?)');
    const termo = `%${busca.trim()}%`;
    parametros.push(termo, termo, termo);
  }

  const clausulaWhere = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';
  const lista = banco
    .prepare(`SELECT * FROM Evidencia ${clausulaWhere} ORDER BY Id DESC`)
    .all(...parametros);

  return resposta.status(200).json({ dados: lista });
});

/**
 * Cadastra uma nova evidência utilizando validarDadosEvidencia (RF008).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Evidência criada com status 201.
 */
roteador.post('/', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const resultado = cadastrarEvidencia(banco, requisicao.body);
    return resposta.status(201).json({
      codigo: resultado.codigo,
      mensagem: 'Evidência cadastrada com sucesso.',
      dados: resultado.dados
    });
  } catch (erro) {
    return resposta.status(erro.statusHttp || 400).json({
      codigo: erro.codigo || 'IE_CadastroEvidenciaCampoInvalido',
      mensagem: erro.message
    });
  }
});

/**
 * Atualiza os dados de uma evidência existente (RF010).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Evidência atualizada ou erro 404/400/409.
 */
roteador.put('/:id', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const identificador = Number(requisicao.params.id);
    const resultado = atualizarEvidencia(banco, identificador, requisicao.body);
    return resposta.status(200).json({
      codigo: resultado.codigo,
      mensagem: 'Evidência atualizada com sucesso.',
      dados: resultado.dados
    });
  } catch (erro) {
    return resposta.status(erro.statusHttp || 400).json({
      codigo: erro.codigo || 'IE_AlteracaoEvidenciaCampoInvalido',
      mensagem: erro.message
    });
  }
});

/**
 * Exclui fisicamente ou inativa uma evidência existente (RF011 / RF012).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Confirmação da ação ou 404.
 */
roteador.delete('/:id', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const identificador = Number(requisicao.params.id);
    const resultado = excluirOuInativarEvidencia(banco, identificador);
    return resposta.status(200).json(resultado);
  } catch (erro) {
    return resposta.status(erro.statusHttp || 400).json({
      codigo: erro.codigo || 'IE_EvidenciaNaoEncontrada',
      mensagem: erro.message
    });
  }
});

module.exports = roteador;