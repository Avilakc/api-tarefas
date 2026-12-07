import { describe, it, expect } from "vitest";
import request from "supertest";
import { criarUsuario, emailUnico, servidor } from "./helpers.js";

describe("POST /usuarios", () => {
  it("Deve criar um usuário com dados válidos", async () => {
    const resposta = await request(servidor)
      .post("/usuarios")
      .send({
        nome: "Teste Automatizado",
        email: emailUnico("teste"),
        senha: "123456",
      });
    expect(resposta.status).toBe(201);
    expect(resposta.body).toHaveProperty("id");
    expect(resposta.body.nome).toBe("Teste Automatizado");
  });
  it("Cria junto um projeto Pessoal do qual o usuário é dono", async () => {
    const usuario = await criarUsuario();

    const resposta = await usuario.como(request(servidor).get("/projetos"));

    expect(resposta.body).toEqual([
      expect.objectContaining({ nome: "Pessoal", meuPapel: "DONO", totalMembros: 1 }),
    ]);
  });
  it("Deve retornar um erro de e-mail inválido", async () => {
    const resposta = await request(servidor).post("/usuarios").send({
      nome: "Teste Automatizado",
      email: "nao-email",
      senha: "123456",
    });
    expect(resposta.status).toBe(400);
  });
  it("Deve rejeitar o cadastro com e-mail já existente", async () => {
    const email = emailUnico("duplicado");
    await request(servidor).post("/usuarios").send({
      nome: "primeiro",
      email,
      senha: "123456",
    });
    const resposta = await request(servidor).post("/usuarios").send({
      nome: "segundo",
      email,
      senha: "123456",
    });
    expect(resposta.status).toBe(400);
  });
});
