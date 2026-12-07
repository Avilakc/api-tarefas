import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { prisma } from "../lib/prisma.js";
import {
  adicionarMembro,
  criarUsuario,
  servidor,
  type UsuarioDeTeste,
} from "./helpers.js";

describe("Membros do projeto", () => {
  let dono: UsuarioDeTeste;
  let editor: UsuarioDeTeste;
  let leitor: UsuarioDeTeste;
  let projetoId: number;

  const url = (sufixo = "") => `/projetos/${projetoId}${sufixo}`;
  const papelDe = async (usuarioId: number) =>
    (
      await prisma.membro.findUnique({
        where: { projetoId_usuarioId: { projetoId, usuarioId } },
      })
    )?.papel;

  beforeEach(async () => {
    [dono, editor, leitor] = await Promise.all([
      criarUsuario(),
      criarUsuario(),
      criarUsuario(),
    ]);
    const projeto = await dono
      .como(request(servidor).post("/projetos"))
      .send({ nome: "Equipe" });
    projetoId = projeto.body.id;
    await adicionarMembro(projetoId, editor.id, "EDITOR");
    await adicionarMembro(projetoId, leitor.id, "LEITOR");
  });

  describe("GET /projetos/:projetoId/membros", () => {
    it("Lista os membros com o dono primeiro", async () => {
      const resposta = await leitor.como(request(servidor).get(url("/membros")));

      expect(resposta.status).toBe(200);
      expect(
        resposta.body.map((m: { usuarioId: number; papel: string }) => [
          m.usuarioId,
          m.papel,
        ]),
      ).toEqual([
        [dono.id, "DONO"],
        [editor.id, "EDITOR"],
        [leitor.id, "LEITOR"],
      ]);
      expect(resposta.body[0]).not.toHaveProperty("senha");
    });
  });

  describe("PATCH /projetos/:projetoId/membros/:usuarioId", () => {
    it("O dono muda o papel de um membro", async () => {
      const resposta = await dono
        .como(request(servidor).patch(url(`/membros/${leitor.id}`)))
        .send({ papel: "EDITOR" });

      expect(resposta.status).toBe(200);
      expect(await papelDe(leitor.id)).toBe("EDITOR");
    });

    it("Não promove ninguém a DONO por aqui (400)", async () => {
      const resposta = await dono
        .como(request(servidor).patch(url(`/membros/${editor.id}`)))
        .send({ papel: "DONO" });

      expect(resposta.status).toBe(400);
    });

    it("O dono não muda o próprio papel (409)", async () => {
      const resposta = await dono
        .como(request(servidor).patch(url(`/membros/${dono.id}`)))
        .send({ papel: "LEITOR" });

      expect(resposta.status).toBe(409);
    });

    it("Editor não muda papéis (403)", async () => {
      const resposta = await editor
        .como(request(servidor).patch(url(`/membros/${leitor.id}`)))
        .send({ papel: "EDITOR" });

      expect(resposta.status).toBe(403);
    });

    it("Retorna 404 para quem não é membro", async () => {
      const estranho = await criarUsuario();

      const resposta = await dono
        .como(request(servidor).patch(url(`/membros/${estranho.id}`)))
        .send({ papel: "EDITOR" });

      expect(resposta.status).toBe(404);
    });
  });

  describe("DELETE /projetos/:projetoId/membros/:usuarioId", () => {
    it("O dono remove um membro, que perde as tarefas atribuídas", async () => {
      const tarefa = await prisma.tarefa.create({
        data: { titulo: "t", projetoId, responsavelId: editor.id },
      });

      const resposta = await dono.como(
        request(servidor).delete(url(`/membros/${editor.id}`)),
      );

      expect(resposta.status).toBe(204);
      expect(await papelDe(editor.id)).toBeUndefined();
      const depois = await prisma.tarefa.findUnique({ where: { id: tarefa.id } });
      expect(depois?.responsavelId).toBeNull();
    });

    it("Qualquer membro pode sair do projeto", async () => {
      const resposta = await leitor.como(
        request(servidor).delete(url(`/membros/${leitor.id}`)),
      );

      expect(resposta.status).toBe(204);
      expect(await papelDe(leitor.id)).toBeUndefined();
    });

    it("O dono não pode sair sem transferir (409)", async () => {
      const resposta = await dono.como(
        request(servidor).delete(url(`/membros/${dono.id}`)),
      );

      expect(resposta.status).toBe(409);
    });

    it("Editor não remove outros membros (403)", async () => {
      const resposta = await editor.como(
        request(servidor).delete(url(`/membros/${leitor.id}`)),
      );

      expect(resposta.status).toBe(403);
      expect(await papelDe(leitor.id)).toBe("LEITOR");
    });
  });

  describe("POST /projetos/:projetoId/transferir", () => {
    it("Passa a posse e o antigo dono vira editor", async () => {
      const resposta = await dono
        .como(request(servidor).post(url("/transferir")))
        .send({ usuarioId: leitor.id });

      expect(resposta.status).toBe(204);
      expect(await papelDe(leitor.id)).toBe("DONO");
      expect(await papelDe(dono.id)).toBe("EDITOR");
      expect(await prisma.membro.count({ where: { projetoId, papel: "DONO" } })).toBe(1);
    });

    it("Não transfere para quem não é membro (404)", async () => {
      const estranho = await criarUsuario();

      const resposta = await dono
        .como(request(servidor).post(url("/transferir")))
        .send({ usuarioId: estranho.id });

      expect(resposta.status).toBe(404);
      expect(await papelDe(dono.id)).toBe("DONO");
    });

    it("Só o dono transfere (403)", async () => {
      const resposta = await editor
        .como(request(servidor).post(url("/transferir")))
        .send({ usuarioId: editor.id });

      expect(resposta.status).toBe(403);
    });
  });
});
