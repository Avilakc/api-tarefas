import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import app from "../app.js";

describe("Rotas /tarefas", () => {
  let token;

  beforeEach(async () => {
    const usuario = {
      nome: "teste",
      email: `tarefa${Date.now()}@teste.com`,
      senha: "123456",
    };

    await request(app).post("/usuarios").send(usuario);

    const login = await request(app).post("/login").send({
      email: usuario.email,
      senha: usuario.senha,
    });
    token = login.body.token;
  });

  describe("POST /tarefas", () => {
    it("Deve criar uma tarefa autenticado (201)", async () => {
      const resposta = await request(app)
        .post("/tarefas")
        .set("Authorization", `Bearer ${token}`)
        .send({ titulo: "minha primeira tarefa" });

      expect(resposta.status).toBe(201);
    });

    it("Deve rejeitar criação sem token (401)", async () => {
      const resposta = await request(app)
        .post("/tarefas")
        .send({ titulo: "minha segunda tarefa" });

      expect(resposta.status).toBe(401);
    });
  });

  describe("GET /tarefas", () => {
    it("Deve listar tarefas do usuário autenticado (200)", async () => {
      const resposta = await request(app)
        .get("/tarefas")
        .set("Authorization", `Bearer ${token}`);

      expect(resposta.status).toBe(200);
    });
  });

  describe("PUT /tarefas/:id", () => {
    it("Deve atualizar uma tarefa (200)", async () => {
      /// ARRANGE
      const tarefa = await request(app)
        .post("/tarefas")
        .set("Authorization", `Bearer ${token}`)
        .send({ titulo: "tarefa criada" });

      const id = tarefa.body.id;
      /// ACT
      const resposta = await request(app)
        .put(`/tarefas/${id}`)
        .set("Authorization", `Bearer ${token}`)
        .send({ titulo: "tarefa atualizada!" });

      expect(resposta.status).toBe(200);
    });
  });

  describe("DELETE /tarefas/:id", () => {
    it(" deve deletar uma tarefa (204)", async () => {
      /// ARRANGE
      const tarefa = await request(app)
        .post("/tarefas")
        .set("Authorization", `Bearer ${token}`)
        .send({ titulo: "tarefa a ser deletada!" });

      const id = tarefa.body.id;
      /// ACT
      const resposta = await request(app)
        .delete(`/tarefas/${id}`)
        .set("Authorization", `Bearer ${token}`);

      expect(resposta.status).toBe(204);
    });
  });
});
