/**
 * Constantes imutáveis do domínio do sistema Inquérito Digital.
 */
const STATUS_CADASTRO = Object.freeze({
  ATIVO: 'ATIVO',
  INATIVO: 'INATIVO'
});

const STATUS_INVESTIGACAO = Object.freeze({
  ABERTA: 'ABERTA',
  CANCELADA: 'CANCELADA',
  CONCLUIDA: 'CONCLUIDA'
});

const TIPOS_ITEM_MURAL = Object.freeze({
  POST_IT: 'POST_IT',
  SUSPEITO: 'SUSPEITO',
  EVIDENCIA: 'EVIDENCIA'
});

const TIPOS_EVIDENCIA_VALIDOS = Object.freeze([
  'Documentos',
  'Digital',
  'Biológica',
  'Arma/Objeto',
  'Depoimento',
  'Outros'
]);

const LIMITES_SISTEMA = Object.freeze({
  PAGINACAO_PADRAO: 20,
  ORDEM_CAMADA_INICIAL: 25,
  TEMPO_ALERTA_MS: 3500,
  CUSTO_BCRYPT: 12
});

module.exports = {
  STATUS_CADASTRO,
  STATUS_INVESTIGACAO,
  TIPOS_ITEM_MURAL,
  TIPOS_EVIDENCIA_VALIDOS,
  LIMITES_SISTEMA
};