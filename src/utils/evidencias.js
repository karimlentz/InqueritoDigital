
const TIPOS_EVIDENCIA = [
    'Armas',
    'Biológico',
    'Documentos',
    'Veículos',
    'Drogas',
    'Diversos'
];

function validarDadosEvidencia({
    protocolo,
    tipo,
    descricao,
    localColeta,
    dataColeta
}) {
    return Boolean(
        protocolo?.trim() &&
        TIPOS_EVIDENCIA.includes(tipo) &&
        descricao?.trim() &&
        localColeta?.trim() &&
        dataColeta?.trim()
    );
}

module.exports = { validarDadosEvidencia };
