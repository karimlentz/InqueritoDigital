const TIPOS_EVIDENCIA = [
    'Armas',
    'Biológico',
    'Documentos',
    'Veículos',
    'Drogas',
    'Diversos'
];

// Remove acentos, espaços extras e ignora maiúsculas/minúsculas
function normalizar(valor) {
    return String(valor ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
}

// Aceita string, número ou Date sem lançar erro de .trim()
function textoPreenchido(valor) {
    if (valor instanceof Date) return !Number.isNaN(valor.getTime());
    return String(valor ?? '').trim() !== '';
}

// Devolve o nome oficial do tipo (ex.: "biologico" -> "Biológico") ou null
function resolverTipo(tipo) {
    const alvo = normalizar(tipo);
    return TIPOS_EVIDENCIA.find(t => normalizar(t) === alvo) || null;
}

// Aceita tanto camelCase quanto snake_case vindos do front
function extrairCampos(dados = {}) {
    return {
        protocolo: dados.protocolo,
        tipo: dados.tipo,
        descricao: dados.descricao,
        localColeta: dados.localColeta ?? dados.local_coleta ?? dados.local,
        dataColeta: dados.dataColeta ?? dados.data_coleta ?? dados.data
    };
}

// Retorna { valido, erros, dados } com os campos já normalizados
function validarDadosEvidenciaDetalhado(dadosBrutos = {}) {
    const campos = extrairCampos(dadosBrutos);
    const erros = [];

    if (!textoPreenchido(campos.protocolo)) erros.push('protocolo');
    if (!resolverTipo(campos.tipo)) erros.push('tipo');
    if (!textoPreenchido(campos.descricao)) erros.push('descricao');
    if (!textoPreenchido(campos.localColeta)) erros.push('localColeta');
    if (!textoPreenchido(campos.dataColeta)) erros.push('dataColeta');

    return {
        valido: erros.length === 0,
        erros,
        dados: {
            protocolo: String(campos.protocolo ?? '').trim(),
            tipo: resolverTipo(campos.tipo),
            descricao: String(campos.descricao ?? '').trim(),
            localColeta: String(campos.localColeta ?? '').trim(),
            dataColeta: campos.dataColeta instanceof Date
                ? campos.dataColeta.toISOString().slice(0, 10)
                : String(campos.dataColeta ?? '').trim()
        }
    };
}

// Mantém a assinatura antiga: retorna apenas true/false
function validarDadosEvidencia(dados = {}) {
    return validarDadosEvidenciaDetalhado(dados).valido;
}

module.exports = {
    TIPOS_EVIDENCIA,
    validarDadosEvidencia,
    validarDadosEvidenciaDetalhado,
    resolverTipo
};