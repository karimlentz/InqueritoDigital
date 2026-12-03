const TEMPO_EXPIRACAO_SESSAO_MS = 30 * 60 * 1000;

/**
 * Middleware Express que exige sessão autenticada e controla expiração por inatividade (RNF006 / RNF009).
 * @param {import('express').Request} requisicao - Requisição HTTP recebida.
 * @param {import('express').Response} resposta - Resposta HTTP enviada ao cliente.
 * @param {import('express').NextFunction} proximo - Função para prosseguir para a rota.
 * @returns {import('express').Response|void} Retorna HTTP 401 ou chama proximo().
 */
function exigirAutenticacao(requisicao, resposta, proximo) {
  if (!requisicao.session || !requisicao.session.investigador) {
    return resposta.status(401).json({
      codigo: 'IE_SessaoInvalida',
      mensagem: 'Sessão não autenticada. Faça login para continuar.'
    });
  }

  const agora = Date.now();
  const ultimaAtividade = requisicao.session.ultimaAtividade || agora;

  if (agora - ultimaAtividade > TEMPO_EXPIRACAO_SESSAO_MS) {
    if (typeof requisicao.session.destroy === 'function') {
      requisicao.session.destroy(() => {});
    }
    return resposta.status(401).json({
      codigo: 'IE_SessaoExpirada',
      mensagem: 'Sua sessão expirou após 30 minutos de inatividade. Faça login novamente.'
    });
  }

  requisicao.session.ultimaAtividade = agora;
  return proximo();
}

module.exports = exigirAutenticacao;