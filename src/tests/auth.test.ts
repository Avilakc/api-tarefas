import { describe, it, expect } from "vitest";
import request from "supertest";
import { emailUnico, servidor } from "./helpers.js";

describe("POST /login", () => {
  it("Deve fazer login com credenciais válidas e retornar um token", async () => {
    const email = emailUnico("login");
    const senha = "123456";

    await request(servidor).post("/usuarios").send({
      nome: "Login Teste",
      email,
      senha,
    });
    const resposta = await request(servidor).post("/login").send({ email, senha });
    expect(resposta.status).toBe(200);
    expect(resposta.body).toHaveProperty("token");
  });
  it("Deve rejeitar login com senha incorreta", async () => {
    const email = emailUnico("loginerrado");
    await request(servidor).post("/usuarios").send({
      nome: `Login Errado`,
      email,
      senha: "123456",
    });
    const resposta = await request(servidor).post("/login").send({
      email,
      senha: "senhaerrada",
    });
    expect(resposta.status).toBe(401);
  });
  it("Deve rejeitar login com Email que não existe", async () => {
    const resposta = await request(servidor)
      .post("/login")
      .send({ email: "naoexiste@teste.com", senha: "123456" });

    expect(resposta.status).toBe(401);
  });
  it("Deve aceitar o email com maiúsculas e espaços", async () => {
    const email = emailUnico("caixa");
    await request(servidor).post("/usuarios").send({ nome: "Caixa", email, senha: "123456" });

    const resposta = await request(servidor)
      .post("/login")
      .send({ email: `  ${email.toUpperCase()} `, senha: "123456" });

    expect(resposta.status).toBe(200);
  });
});
