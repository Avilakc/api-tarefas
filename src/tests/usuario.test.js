import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../app.js";

describe("POST /usuarios", () => {
  it("Deve criar um usuário com dados válidos", async () => {
    const resposta = await request(app)
      .post("/usuarios")
      .send({
        nome: "Teste Automatizado",
        email: `teste${Date.now()}@teste.com`,
        senha: "123456",
      });
    expect(resposta.status).toBe(201);
    expect(resposta.body).toHaveProperty("id");
    expect(resposta.body.nome).toBe("Teste Automatizado");
  });
  it("Deve retornar um erro de e-mail inválido", async () => {
    const resposta = await request(app).post("/usuarios").send({
      nome: "Teste Automatizado",
      email: "nao-email",
      senha: "123456",
    });
    expect(resposta.status).toBe(400);
  });
  it("Deve rejeitar o cadastro com e-mail já existente", async () => {
    const email = `duplicado${Date.now()}@teste.com`;
    await request(app).post("/usuarios").send({
      nome: "primeiro",
      email,
      senha: "123456",
    });
    const resposta = await request(app).post("/usuarios").send({
      nome: "segundo",
      email,
      senha: "123456",
    });
    expect(resposta.status).toBe(409);
  });
});
