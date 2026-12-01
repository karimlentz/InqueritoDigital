// Testes funcionais automatizados da Demanda 32.
// A aplicação deve estar em execução em http://localhost:3000.

function gerarCPFValido() {
  const base = String(Date.now()).slice(-9).padStart(9, "0").split("").map(Number);

  const calcularDigito = (numeros, pesoInicial) => {
    const soma = numeros.reduce(
      (total, numero, indice) => total + numero * (pesoInicial - indice),
      0
    );
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  const primeiro = calcularDigito(base, 10);
  const segundo = calcularDigito([...base, primeiro], 11);

  return [...base, primeiro, segundo].join("");
}

function fazerLogin() {
  cy.visit("/");
  cy.get("#login-email").type("karim@pcmg.gov.br");
  cy.get("#login-password").type("123456");
  cy.get('#form-login button[type="submit"]').click();
  cy.get("#login-overlay", { timeout: 10000 }).should("not.be.visible");
}

describe("Demanda 32 - Testes funcionais de validação", () => {
  beforeEach(() => {
    fazerLogin();
  });

  it("CT31-01 - cadastra suspeito com dados válidos", () => {
    const identificador = Date.now();
    const nome = `Suspeito Teste ${identificador}`;
    const cpf = gerarCPFValido();

    cy.contains("button", "Suspeitos (CPF)").click();
    cy.get("#modal-cadastros").should("be.visible");

    cy.get("#susp-nome").type(nome);
    cy.get("#susp-cpf").type(cpf);
    cy.get("#susp-apelido").type("Teste automatizado");
    cy.get("#susp-telefone").type("35999999999");
    cy.get("#susp-descricao").type("Cadastro criado pelo teste automatizado");

    cy.get('#form-suspeito button[type="submit"]').click();

    cy.get("#msg-code", { timeout: 10000 })
      .should("contain.text", "IS_CadastroSuspeito");
    cy.get("#msg-text")
      .should("contain.text", "Suspeito cadastrado com sucesso.");

    cy.get("#lista-crud-suspeitos")
      .should("contain.text", nome);
  });

  it("CT31-02 - impede cadastro de suspeito com CPF inválido", () => {
    cy.on("uncaught:exception", (erro) => {
      if (erro.message.includes("CPF válido")) return false;
    });

    cy.contains("button", "Suspeitos (CPF)").click();
    cy.get("#modal-cadastros").should("be.visible");

    cy.get("#susp-nome").type("Maria Oliveira - Teste");
    cy.get("#susp-cpf").type("11111111111");

    cy.get('#form-suspeito button[type="submit"]').click();

    cy.get("#msg-code", { timeout: 10000 })
      .should("contain.text", "IE_CadastroSuspeitoCampoInvalido");
    cy.get("#msg-text")
      .should("contain.text", "Nome completo e CPF válido (11 dígitos) são obrigatórios.");

    cy.get("#susp-nome").should("have.value", "Maria Oliveira - Teste");
  });

  it("CT31-03 - impede cadastro de evidência sem descrição", () => {
    cy.on("uncaught:exception", (erro) => {
      if (erro.message.includes("são obrigatórios")) return false;
    });

    cy.contains("button", "Evidências").click();
    cy.get("#modal-cadastros").should("be.visible");
    cy.get("#painel-crud-evidencias").should("be.visible");

    cy.get("#evid-protocolo").type(`AUT-${Date.now()}`);
    cy.get("#evid-tipo").select("Documentos");
    cy.get("#evid-local").type("Rua Central - Lavras");
    cy.get("#evid-data").type("2026-12-01");
    // A descrição é intencionalmente deixada vazia para testar a validação.

    cy.get('#form-evidencia button[type="submit"]').click();

    cy.get("#msg-code", { timeout: 10000 })
      .should("contain.text", "IE_CadastroEvidenciaCampoInvalido");
    cy.get("#msg-text")
      .should(
        "contain.text",
        "Protocolo, tipo válido, descrição, local e data de coleta são obrigatórios."
      );

    cy.get("#evid-descricao").should("have.value", "");
  });
});
