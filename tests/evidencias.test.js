
const {
    validarDadosEvidencia
} = require('../src/utils/evidencias');

describe('Operação 3: validarDadosEvidencia', () => {

    const evidenciaValida = {
        protocolo: 'EVD001',
        tipo: 'Armas',
        descricao: 'Arma encontrada no local',
        localColeta: 'Rua Central',
        dataColeta: '2026-11-20'
    };

    test('deve aceitar evidência com todos os campos válidos', () => {
        expect(validarDadosEvidencia(evidenciaValida))
            .toBe(true);
    });

    test('deve rejeitar protocolo vazio', () => {
        expect(validarDadosEvidencia({
            ...evidenciaValida,
            protocolo: ''
        })).toBe(false);
    });

    test('deve rejeitar tipo de evidência inválido', () => {
        expect(validarDadosEvidencia({
            ...evidenciaValida,
            tipo: 'Eletrônicos'
        })).toBe(false);
    });

    test('deve rejeitar descrição vazia', () => {
        expect(validarDadosEvidencia({
            ...evidenciaValida,
            descricao: ''
        })).toBe(false);
    });

    test('deve rejeitar local de coleta vazio', () => {
        expect(validarDadosEvidencia({
            ...evidenciaValida,
            localColeta: ''
        })).toBe(false);
    });

    test('deve rejeitar data de coleta vazia', () => {
        expect(validarDadosEvidencia({
            ...evidenciaValida,
            dataColeta: ''
        })).toBe(false);
    });
});
