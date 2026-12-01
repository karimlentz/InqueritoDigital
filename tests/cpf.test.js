
const {
    limparDigitos,
    validarCPF
} = require('../src/utils/cpf');

describe('Operação 1: limparDigitos', () => {

    test('deve remover pontos e traços', () => {
        expect(limparDigitos('123.456.789-00'))
            .toBe('12345678900');
    });

    test('deve manter somente os números', () => {
        expect(limparDigitos('abc123.456-789xyz00'))
            .toBe('12345678900');
    });

    test('deve manter CPF sem formatação', () => {
        expect(limparDigitos('52998224725'))
            .toBe('52998224725');
    });

    test('deve retornar string vazia para entrada nula', () => {
        expect(limparDigitos(null)).toBe('');
    });
});


describe('Operação 2: validarCPF', () => {

    test('deve aceitar CPF válido', () => {
        expect(validarCPF('529.982.247-25'))
            .toBe(true);
    });

    test('deve rejeitar CPF com números repetidos', () => {
        expect(validarCPF('111.111.111-11'))
            .toBe(false);
    });

    test('deve rejeitar CPF com dígitos verificadores incorretos', () => {
        expect(validarCPF('529.982.247-20'))
            .toBe(false);
    });

    test('deve rejeitar CPF com quantidade incorreta de dígitos', () => {
        expect(validarCPF('123456'))
            .toBe(false);
    });

    test('deve rejeitar CPF vazio', () => {
        expect(validarCPF(''))
            .toBe(false);
    });
});
