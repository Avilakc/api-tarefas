import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import type { Papel } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import {
  adicionarMembro,
  criarUsuario,
  servidor,
  type UsuarioDeTeste,
} from "./helpers.js";

describe("Rotas /projetos", () => {
  let dono: UsuarioDeTeste;

  const criarProjeto = (usuario: UsuarioDeTeste, body: object) =>
    usuario.como(request(servidor).post("/projetos")).send(body);

  beforeEach(async () => {
    dono = await criarUsuario();
  });

  describe("POST /projetos", () => {
    it("Cria o projeto e torna quem criou DONO (201)", async () => {
      const resposta = await criarProjeto(dono, {
        nome: "  Lançamento  ",
        descricao: "Site novo",
      });

      expect(resposta.status).toBe(201);
      expect(resposta.body).toMatchObject({
        nome: "Lançamento",
        descricao: "Site novo",
        meuPapel: "DONO",
        totalMembros: 1,
        totalTarefas: 0,
      });
    });

    it("Rejeita nome vazio e campos desconhecidos (400)", async () => {
      const vazio = await criarProjeto(dono, { nome: "   " });
      const extra = await criarProjeto(dono, { nome: "ok", dono: 1 });

      expect(vazio.status).toBe(400);
      expect(extra.status).toBe(400);
    });

    it("Exige autenticação (401)", async () => {
      const resposta = await request(servidor).post("/projetos").send({ nome: "x" });

      expect(resposta.status).toBe(401);
    });
  });

  describe("GET /projetos", () => {
    it("Lista só os projetos de que o usuário é membro, com o papel dele", async () => {
      const outro = await criarUsuario();
      const meu = await criarProjeto(dono, { nome: "Meu" });
      const alheio = await criarProjeto(outro, { nome: "Alheio" });
      await criarProjeto(outro, { nome: "Privado do outro" });
      await adicionarMembro(alheio.body.id, dono.id, "LEITOR");

      const resposta = await dono.como(request(servidor).get("/projetos"));

      expect(resposta.status).toBe(200);
      expect(
        resposta.body.map((p: { nome: string; meuPapel: Papel }) => [p.nome, p.meuPapel]),
      ).toEqual([
        ["Pessoal", "DONO"],
        ["Meu", "DONO"],
        ["Alheio", "LEITOR"],
      ]);
      expect(resposta.body.map((p: { id: number }) => p.id)).toEqual([
        expect.any(Number),
        meu.body.id,
        alheio.body.id,
      ]);
    });
  });

  describe("Permissões por papel", () => {
    type Perfil = Papel | "NAO_MEMBRO";
    let projetoId: number;
    let usuarios: Record<Perfil, UsuarioDeTeste>;

    beforeEach(async () => {
      projetoId = (await criarProjeto(dono, { nome: "Projeto" })).body.id;
      const [editor, leitor, naoMembro] = await Promise.all([
        criarUsuario(),
        criarUsuario(),
        criarUsuario(),
      ]);
      await adicionarMembro(projetoId, editor.id, "EDITOR");
      await adicionarMembro(projetoId, leitor.id, "LEITOR");
      usuarios = { DONO: dono, EDITOR: editor, LEITOR: leitor, NAO_MEMBRO: naoMembro };
    });

    const acoes = {
      ver: (u: UsuarioDeTeste) => u.como(request(servidor).get(`/projetos/${projetoId}`)),
      editar: (u: UsuarioDeTeste) =>
        u.como(request(servidor).patch(`/projetos/${projetoId}`)).send({ nome: "Novo" }),
      excluir: (u: UsuarioDeTeste) =>
        u.como(request(servidor).delete(`/projetos/${projetoId}`)),
    };

    // Quem não é membro recebe 404 para não descobrir que o projeto existe
    it.each([
      ["ver", "DONO", 200],
      ["ver", "EDITOR", 200],
      ["ver", "LEITOR", 200],
      ["ver", "NAO_MEMBRO", 404],
      ["editar", "DONO", 200],
      ["editar", "EDITOR", 403],
      ["editar", "LEITOR", 403],
      ["editar", "NAO_MEMBRO", 404],
      ["excluir", "DONO", 204],
      ["excluir", "EDITOR", 403],
      ["excluir", "LEITOR", 403],
      ["excluir", "NAO_MEMBRO", 404],
    ] as const)("%s como %s → %i", async (acao, perfil, status) => {
      const resposta = await acoes[acao](usuarios[perfil]);

      expect(resposta.status).toBe(status);
    });

    it("Mostra o papel de quem consulta", async () => {
      const resposta = await acoes.ver(usuarios.EDITOR);

      expect(resposta.body).toMatchObject({ meuPapel: "EDITOR", totalMembros: 3 });
    });
  });

  describe("PATCH /projetos/:projetoId", () => {
    it("Atualiza e remove a descrição com null", async () => {
      const { body } = await criarProjeto(dono, { nome: "A", descricao: "x" });

      const resposta = await dono
        .como(request(servidor).patch(`/projetos/${body.id}`))
        .send({ nome: "B", descricao: null });

      expect(resposta.status).toBe(200);
      expect(resposta.body).toMatchObject({ nome: "B", descricao: null });
    });

    it("Rejeita body vazio (400)", async () => {
      const { body } = await criarProjeto(dono, { nome: "A" });

      const resposta = await dono
        .como(request(servidor).patch(`/projetos/${body.id}`))
        .send({});

      expect(resposta.status).toBe(400);
    });
  });

  describe("DELETE /projetos/:projetoId", () => {
    it("Apaga também membros e tarefas", async () => {
      const { body } = await criarProjeto(dono, { nome: "Temporário" });
      await prisma.tarefa.create({
        data: { titulo: "t", projetoId: body.id, criadorId: dono.id },
      });

      await dono.como(request(servidor).delete(`/projetos/${body.id}`));

      expect(await prisma.membro.count({ where: { projetoId: body.id } })).toBe(0);
      expect(await prisma.tarefa.count({ where: { projetoId: body.id } })).toBe(0);
    });
  });

  it("Retorna 400 para ID de projeto inválido", async () => {
    const resposta = await dono.como(request(servidor).get("/projetos/abc"));

    expect(resposta.status).toBe(400);
  });

  it("Retorna 404 para projeto inexistente", async () => {
    const resposta = await dono.como(request(servidor).get("/projetos/999999"));

    expect(resposta.status).toBe(404);
  });
});
