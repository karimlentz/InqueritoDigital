/**
 * Exibe mensagem padronizada de sucesso ou erro na tela de autenticação.
 * @param {string} mensagem - Texto informativo exibido ao investigador.
 * @param {boolean} ehErro - Indica se o banner deve usar estilo de erro.
 * @returns {void}
 */
function mostrarBannerAuth(mensagem, ehErro = true) {
  const banner = document.getElementById('auth-banner');
  if (!banner) return;

  banner.textContent = mensagem;
  banner.className = ehErro ? 'banner banner-erro' : 'banner banner-sucesso';
  banner.hidden = false;
}

/**
 * Envia os dados de primeiro acesso para cadastrar um investigador (RF002).
 * @param {Event} evento - Evento de submissão do formulário.
 * @returns {Promise<void>}
 */
async function cadastrarInvestigador(evento) {
  evento.preventDefault();
  const nome = document.getElementById('reg-nome')?.value?.trim() || '';
  const unidade = document.getElementById('reg-unidade')?.value?.trim() || '';
  const matricula = document.getElementById('reg-matricula')?.value?.trim() || '';
  const email = document.getElementById('reg-email')?.value?.trim() || '';
  const senha = document.getElementById('reg-senha')?.value || '';

  try {
    const resposta = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome, unidade, matricula, email, senha })
    });
    const corpo = await resposta.json();

    if (!resposta.ok) {
      mostrarBannerAuth(corpo.mensagem || 'Não foi possível concluir o cadastro.', true);
      return;
    }

    mostrarBannerAuth(corpo.mensagem || 'Investigador cadastrado com sucesso.', false);
    if (typeof alternarTelaAuth === 'function') {
      alternarTelaAuth('login');
    }
  } catch (erro) {
    mostrarBannerAuth('Falha de comunicação com o servidor. Tente novamente.', true);
  }
}

/**
 * Autentica o investigador no sistema via e-mail ou matrícula e senha (RF001).
 * @param {Event} evento - Evento de submissão do formulário de login.
 * @returns {Promise<void>}
 */
async function realizarLogin(evento) {
  evento.preventDefault();
  const credencial = document.getElementById('login-credencial')?.value?.trim() || '';
  const senha = document.getElementById('login-senha')?.value || '';

  try {
    const resposta = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credencial, senha })
    });
    const corpo = await resposta.json();

    if (!resposta.ok) {
      mostrarBannerAuth(corpo.mensagem || 'Credenciais inválidas.', true);
      return;
    }

    mostrarBannerAuth(corpo.mensagem || 'Autenticação realizada com sucesso.', false);
    if (typeof iniciarSessaoPainel === 'function') {
      iniciarSessaoPainel(corpo.dados);
    }
  } catch (erro) {
    mostrarBannerAuth('Erro de conexão ao tentar autenticar. Verifique o servidor.', true);
  }
}