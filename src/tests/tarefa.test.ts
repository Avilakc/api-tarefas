import { describe, it, expect, beforeEach } from "vitest";
import request, { type Test } from "supertest";
import app from "../app.js";
import { criarUsuarioComToken } from "./helpers.js";

interface TarefaResposta {
  id: number;
  titulo: string;
}

const titulos = (body: TarefaResposta[]) => body.map((t) => t.titulo);

describe("Rotas /tarefas", () => {
  let token: string;

  const autenticado = (req: Test) => req.set("Authorization", `Bearer ${token}`);
  const criar = (titulo: string) =>
    autenticado(request(app).post("/tarefas")).send({ titulo });

  beforeEach(async () => {
    token = await criarUsuarioComToken();
  });

  describe("POST /tarefas", () => {
    it("Deve criar uma tarefa autenticado (201)", async () => {
      const resposta = await criar("minha primeira tarefa");

      expect(resposta.status).toBe(201);
      expect(resposta.body.titulo).toBe("minha primeira tarefa");
    });

    it("Deve rejeitar criação sem token (401)", async () => {
      const resposta = await request(app)
        .post("/tarefas")
        .send({ titulo: "minha segunda tarefa" });

      expect(resposta.status).toBe(401);
    });

    it("Deve rejeitar token inválido (401)", async () => {
      const resposta = await request(app)
        .get("/tarefas")
        .set("Authorization", "Bearer token-invalido");

      expect(resposta.status).toBe(401);
    });

    it("Deve rejeitar título vazio (400)", async () => {
      const resposta = await criar("   ");

      expect(resposta.status).toBe(400);
    });
  });

  describe("GET /tarefas", () => {
    it("Deve listar tarefas do usuário em ordem de criação (200)", async () => {
      await criar("primeira");
      await criar("segunda");

      const resposta = await autenticado(request(app).get("/tarefas"));

      expect(resposta.status).toBe(200);
      expect(titulos(resposta.body)).toEqual(["primeira", "segunda"]);
    });

    it("Deve filtrar por status e paginar, informando o total", async () => {
      await criar("a");
      const b = await criar("b");
      await criar("c");
      await autenticado(request(app).put(`/tarefas/${b.body.id}`)).send({
        concluida: true,
      });

      const pendentes = await autenticado(
        request(app).get("/tarefas?status=pendentes&pagina=2&limite=1"),
      );
      const concluidas = await autenticado(
        request(app).get("/tarefas?status=concluidas"),
      );

      expect(pendentes.headers["x-total-count"]).toBe("2");
      expect(titulos(pendentes.body)).toEqual(["c"]);
      expect(titulos(concluidas.body)).toEqual(["b"]);
    });

    it("Deve rejeitar parâmetros de listagem inválidos (400)", async () => {
      const resposta = await autenticado(
        request(app).get("/tarefas?status=xyz&limite=1000"),
      );

      expect(resposta.status).toBe(400);
    });

    it("Deve retornar 400 para ID inválido", async () => {
      const resposta = await autenticado(request(app).get("/tarefas/abc"));

      expect(resposta.status).toBe(400);
    });
  });

  describe("PUT /tarefas/:id", () => {
    it("Deve atualizar uma tarefa (200)", async () => {
      const tarefa = await criar("tarefa criada");

      const resposta = await autenticado(
        request(app).put(`/tarefas/${tarefa.body.id}`),
      ).send({ titulo: "tarefa atualizada!", concluida: true });

      expect(resposta.status).toBe(200);
      expect(resposta.body).toMatchObject({
        titulo: "tarefa atualizada!",
        concluida: true,
      });
    });

    it("Deve rejeitar body vazio (400)", async () => {
      const tarefa = await criar("tarefa criada");

      const resposta = await autenticado(
        request(app).put(`/tarefas/${tarefa.body.id}`),
      ).send({});

      expect(resposta.status).toBe(400);
    });

    it("Deve retornar 400 para ID inválido", async () => {
      const resposta = await autenticado(request(app).put("/tarefas/1.5")).send({
        concluida: true,
      });

      expect(resposta.status).toBe(400);
    });
  });

  describe("DELETE /tarefas/:id", () => {
    it("Deve deletar uma tarefa (204)", async () => {
      const tarefa = await criar("tarefa a ser deletada!");

      const resposta = await autenticado(
        request(app).delete(`/tarefas/${tarefa.body.id}`),
      );

      expect(resposta.status).toBe(204);
    });
  });

  describe("Isolamento entre usuários", () => {
    it("Outro usuário não pode ler, editar nem apagar a tarefa (404)", async () => {
      const tarefa = await criar("tarefa privada");
      const outroToken = await criarUsuarioComToken();
      const comOutro = (req: Test) => req.set("Authorization", `Bearer ${outroToken}`);
      const url = `/tarefas/${tarefa.body.id}`;

      const leitura = await comOutro(request(app).get(url));
      const edicao = await comOutro(request(app).put(url)).send({ concluida: true });
      const remocao = await comOutro(request(app).delete(url));
      const lista = await comOutro(request(app).get("/tarefas"));

      expect(leitura.status).toBe(404);
      expect(edicao.status).toBe(404);
      expect(remocao.status).toBe(404);
      expect(lista.body).toEqual([]);
    });
  });
});
