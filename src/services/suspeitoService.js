const express = require('express');
const banco = require('../database/connection');
const exigirAutenticacao = require('../middlewares/authMiddleware');
const {
  cadastrarSuspeito,
  atualizarSuspeito,
  excluirOuInativarSuspeito
} = require('../services/suspeitoService');

const roteador = express.Router();

/**
 * Consulta a lista de suspeitos com filtros opcionais de texto e status (RF004).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Lista JSON de suspeitos.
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
    condicoes.push('(Nome LIKE ? OR Cpf LIKE ? OR Apelido LIKE ?)');
    const termo = `%${busca.trim()}%`;
    parametros.push(termo, termo, termo);
  }

  const clausulaWhere = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';
  const suspeitos = banco
    .prepare(`SELECT * FROM Suspeito ${clausulaWhere} ORDER BY Id DESC`)
    .all(...parametros);

  return resposta.status(200).json({ dados: suspeitos });
});

/**
 * Cadastra um novo suspeito no banco de dados (RF003).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Suspeito criado com status 201.
 */
roteador.post('/', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const resultado = cadastrarSuspeito(banco, requisicao.body);
    return resposta.status(201).json({
      codigo: resultado.codigo,
      mensagem: 'Suspeito cadastrado com sucesso.',
      dados: resultado.dados
    });
  } catch (erro) {
    const statusHttp = erro.codigo === 'IE_CadastroSuspeitoDuplicado' ? 409 : 400;
    return resposta.status(statusHttp).json({
      codigo: erro.codigo || 'IE_CadastroSuspeitoCampoInvalido',
      mensagem: erro.message
    });
  }
});

/**
 * Atualiza os dados cadastrais de um suspeito existente (RF005).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Suspeito atualizado ou erro 404/400/409.
 */
roteador.put('/:id', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const identificador = Number(requisicao.params.id);
    const resultado = atualizarSuspeito(banco, identificador, requisicao.body);
    return resposta.status(200).json({
      codigo: resultado.codigo,
      mensagem: 'Suspeito atualizado com sucesso.',
      dados: resultado.dados
    });
  } catch (erro) {
    let statusHttp = 400;
    if (erro.codigo === 'IE_SuspeitoNaoEncontrado') statusHttp = 404;
    if (erro.codigo === 'IE_AlteracaoSuspeitoDuplicado') statusHttp = 409;

    return resposta.status(statusHttp).json({
      codigo: erro.codigo || 'IE_CadastroSuspeitoCampoInvalido',
      mensagem: erro.message
    });
  }
});

/**
 * Exclui fisicamente suspeito sem vínculos ou inativa se vinculado (RF006 / RF007).
 * @param {import('express').Request} requisicao - Requisição HTTP.
 * @param {import('express').Response} resposta - Resposta HTTP.
 * @returns {import('express').Response} Confirmação da ação ou 404.
 */
roteador.delete('/:id', exigirAutenticacao, (requisicao, resposta) => {
  try {
    const identificador = Number(requisicao.params.id);
    const resultado = excluirOuInativarSuspeito(banco, identificador);
    const mensagem =
      resultado.acao === 'INATIVADO'
        ? 'Suspeito vinculado a investigação foi marcado como INATIVO.'
        : 'Suspeito excluído permanentemente do banco de dados.';

    return resposta.status(200).json({
      codigo: resultado.codigo,
      mensagem
    });
  } catch (erro) {
    const statusHttp = erro.codigo === 'IE_SuspeitoNaoEncontrado' ? 404 : 400;
    return resposta.status(statusHttp).json({
      codigo: erro.codigo || 'IE_SuspeitoNaoEncontrado',
      mensagem: erro.message
    });
  }
});

module.exports = roteador;