const { TIPOS_EVIDENCIA_VALIDOS } = require('./constantes');

const PADRAO_DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const PADRAO_PROTOCOLO = /^[A-Z]{2,5}-\d{4}-\d{3,6}$/i;

/**
 * Verifica se uma string representa uma data válida no formato ISO (YYYY-MM-DD).
 * @param {string} dataTexto - Data informada pelo usuário.
 * @returns {boolean} Verdadeiro se a data for válida no calendário.
 */
function validarDataIso(dataTexto) {
  if (typeof dataTexto !== 'string' || !PADRAO_DATA_ISO.test(dataTexto.trim())) {
    return false;
  }

  const [ano, mes, dia] = dataTexto.trim().split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));

  return (
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia
  );
}

/**
 * Valida os campos obrigatórios, tipo permitido e data de uma evidência (RF008 / RF010).
 * @param {object} dados - Dados da evidência enviados na requisição.
 * @returns {{ valido: boolean, mensagem?: string }} Resultado da validação.
 */
function validarDadosEvidencia(dados) {
  if (!dados || typeof dados !== 'object') {
    return { valido: false, mensagem: 'Dados da evidência não informados.' };
  }

  const protocolo = String(dados.protocolo || '').trim();
  const tipo = String(dados.tipo || '').trim();
  const descricao = String(dados.descricao || '').trim();
  const localColeta = String(dados.localColeta || '').trim();
  const dataColeta = String(dados.dataColeta || '').trim();

  if (!protocolo || !tipo || !descricao || !localColeta || !dataColeta) {
    return {
      valido: false,
      mensagem: 'Preencha todos os campos obrigatórios da evidência.'
    };
  }

  if (!PADRAO_PROTOCOLO.test(protocolo) || protocolo.length > 20) {
    return {
      valido: false,
      mensagem: 'O protocolo deve seguir o formato padrão (ex.: PER-2026-001).'
    };
  }

  if (!TIPOS_EVIDENCIA_VALIDOS.includes(tipo)) {
    return {
      valido: false,
      mensagem: 'Selecione um tipo de evidência válido.'
    };
  }

  if (!validarDataIso(dataColeta)) {
    return {
      valido: false,
      mensagem: 'Informe uma data de coleta válida no formato AAAA-MM-DD.'
    };
  }

  return { valido: true };
}

module.exports = {
  validarDataIso,
  validarDadosEvidencia
};