import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import type { Papel } from "@prisma/client";
import {
  adicionarMembro,
  criarUsuario,
  servidor,
  type UsuarioDeTeste,
} from "./helpers.js";

interface TarefaResposta {
  id: number;
  titulo: string;
  concluida: boolean;
  responsavelId: number | null;
  responsavel: { id: number; nome: string } | null;
  projeto?: { id: number; nome: string };
}

const titulos = (body: TarefaResposta[]) => body.map((t) => t.titulo);

describe("Tarefas dos projetos", () => {
  let dono: UsuarioDeTeste;
  let projetoId: number;

  const base = () => `/projetos/${projetoId}/tarefas`;
  const criar = (titulo: string, extra: object = {}, usuario = dono) =>
    usuario.como(request(servidor).post(base())).send({ titulo, ...extra });
  const listar = (query = "", usuario = dono) =>
    usuario.como(request(servidor).get(`${base()}${query}`));
  const editar = (id: number, body: object, usuario = dono) =>
    usuario.como(request(servidor).patch(`${base()}/${id}`)).send(body);

  beforeEach(async () => {
    dono = await criarUsuario();
    const projeto = await dono
      .como(request(servidor).post("/projetos"))
      .send({ nome: "Projeto de tarefas" });
    projetoId = projeto.body.id;
  });

  describe("CRUD", () => {
    it("Cria uma tarefa registrando quem criou (201)", async () => {
      const resposta = await criar("  primeira  ");

      expect(resposta.status).toBe(201);
      expect(resposta.body).toMatchObject({
        titulo: "primeira",
        concluida: false,
        projetoId,
        criadorId: dono.id,
        responsavel: null,
      });
    });

    it("Rejeita título vazio e campos desconhecidos (400)", async () => {
      const vazio = await criar("   ");
      const extra = await criar("ok", { projetoId: 1 });

      expect(vazio.status).toBe(400);
      expect(extra.status).toBe(400);
    });

    it("Lista em ordem de criação", async () => {
      await criar("primeira");
      await criar("segunda");

      const resposta = await listar();

      expect(resposta.status).toBe(200);
      expect(titulos(resposta.body)).toEqual(["primeira", "segunda"]);
    });

    it("Filtra por status e pagina, informando o total", async () => {
      await criar("a");
      const b = await criar("b");
      await criar("c");
      await editar(b.body.id, { concluida: true });

      const pendentes = await listar("?status=pendentes&pagina=2&limite=1");
      const concluidas = await listar("?status=concluidas");

      expect(pendentes.headers["x-total-count"]).toBe("2");
      expect(titulos(pendentes.body)).toEqual(["c"]);
      expect(titulos(concluidas.body)).toEqual(["b"]);
    });

    it("Rejeita parâmetros de listagem inválidos (400)", async () => {
      const resposta = await listar("?status=xyz&limite=1000&responsavel=fulano");

      expect(resposta.status).toBe(400);
    });

    it("Busca, atualiza e apaga uma tarefa", async () => {
      const { body } = await criar("tarefa");

      const busca = await dono.como(request(servidor).get(`${base()}/${body.id}`));
      const edicao = await editar(body.id, { titulo: "editada", concluida: true });
      const remocao = await dono.como(request(servidor).delete(`${base()}/${body.id}`));
      const depois = await dono.como(request(servidor).get(`${base()}/${body.id}`));

      expect(busca.body.titulo).toBe("tarefa");
      expect(edicao.body).toMatchObject({ titulo: "editada", concluida: true });
      expect(remocao.status).toBe(204);
      expect(depois.status).toBe(404);
    });

    it("Rejeita body vazio no PATCH (400)", async () => {
      const { body } = await criar("tarefa");

      const resposta = await editar(body.id, {});

      expect(resposta.status).toBe(400);
    });

    it("Retorna 400 para ID de tarefa inválido", async () => {
      const resposta = await dono.como(request(servidor).get(`${base()}/1.5`));

      expect(resposta.status).toBe(400);
    });

    it("Não acessa tarefa de outro projeto pelo ID (404)", async () => {
      const outroProjeto = await dono
        .como(request(servidor).post("/projetos"))
        .send({ nome: "Outro" });
      const deOutro = await dono
        .como(request(servidor).post(`/projetos/${outroProjeto.body.id}/tarefas`))
        .send({ titulo: "de outro projeto" });

      const url = `${base()}/${deOutro.body.id}`;
      const leitura = await dono.como(request(servidor).get(url));
      const edicao = await editar(deOutro.body.id, { concluida: true });
      const remocao = await dono.como(request(servidor).delete(url));

      expect([leitura.status, edicao.status, remocao.status]).toEqual([404, 404, 404]);
    });
  });

  describe("Permissões por papel", () => {
    type Perfil = Papel | "NAO_MEMBRO";
    let usuarios: Record<Perfil, UsuarioDeTeste>;
    let tarefaId: number;

    beforeEach(async () => {
      const [editor, leitor, naoMembro] = await Promise.all([
        criarUsuario(),
        criarUsuario(),
        criarUsuario(),
      ]);
      await adicionarMembro(projetoId, editor.id, "EDITOR");
      await adicionarMembro(projetoId, leitor.id, "LEITOR");
      usuarios = { DONO: dono, EDITOR: editor, LEITOR: leitor, NAO_MEMBRO: naoMembro };
      tarefaId = (await criar("existente")).body.id;
    });

    const acoes = {
      listar: (u: UsuarioDeTeste) => listar("", u),
      criar: (u: UsuarioDeTeste) => criar("nova", {}, u),
      editar: (u: UsuarioDeTeste) => editar(tarefaId, { concluida: true }, u),
      apagar: (u: UsuarioDeTeste) =>
        u.como(request(servidor).delete(`${base()}/${tarefaId}`)),
    };

    it.each([
      ["listar", "DONO", 200],
      ["listar", "EDITOR", 200],
      ["listar", "LEITOR", 200],
      ["listar", "NAO_MEMBRO", 404],
      ["criar", "DONO", 201],
      ["criar", "EDITOR", 201],
      ["criar", "LEITOR", 403],
      ["criar", "NAO_MEMBRO", 404],
      ["editar", "DONO", 200],
      ["editar", "EDITOR", 200],
      ["editar", "LEITOR", 403],
      ["editar", "NAO_MEMBRO", 404],
      ["apagar", "DONO", 204],
      ["apagar", "EDITOR", 204],
      ["apagar", "LEITOR", 403],
      ["apagar", "NAO_MEMBRO", 404],
    ] as const)("%s como %s → %i", async (acao, perfil, status) => {
      const resposta = await acoes[acao](usuarios[perfil]);

      expect(resposta.status).toBe(status);
    });
  });

  describe("Responsável", () => {
    let membro: UsuarioDeTeste;

    beforeEach(async () => {
      membro = await criarUsuario();
      await adicionarMembro(projetoId, membro.id, "EDITOR");
    });

    it("Atribui a um membro e devolve o nome do responsável", async () => {
      const resposta = await criar("com responsável", { responsavelId: membro.id });

      expect(resposta.status).toBe(201);
      expect(resposta.body.responsavel).toEqual({ id: membro.id, nome: "teste" });
    });

    it("Não atribui a quem não é membro (400)", async () => {
      const estranho = await criarUsuario();
      const { body } = await criar("tarefa");

      const naCriacao = await criar("x", { responsavelId: estranho.id });
      const naEdicao = await editar(body.id, { responsavelId: estranho.id });

      expect(naCriacao.status).toBe(400);
      expect(naEdicao.status).toBe(400);
    });

    it("Remove o responsável com null", async () => {
      const { body } = await criar("tarefa", { responsavelId: membro.id });

      const resposta = await editar(body.id, { responsavelId: null });

      expect(resposta.body.responsavel).toBeNull();
    });

    it("Filtra por responsável: eu, ninguem ou ID", async () => {
      await criar("do dono", { responsavelId: dono.id });
      await criar("do membro", { responsavelId: membro.id });
      await criar("sem ninguém");

      const meus = await listar("?responsavel=eu");
      const semResponsavel = await listar("?responsavel=ninguem");
      const doMembro = await listar(`?responsavel=${membro.id}`);

      expect(titulos(meus.body)).toEqual(["do dono"]);
      expect(titulos(semResponsavel.body)).toEqual(["sem ninguém"]);
      expect(titulos(doMembro.body)).toEqual(["do membro"]);
    });
  });

  describe("GET /tarefas (minhas tarefas)", () => {
    it("Junta as tarefas atribuídas a mim em todos os projetos", async () => {
      const outroDono = await criarUsuario();
      const outroProjeto = await outroDono
        .como(request(servidor).post("/projetos"))
        .send({ nome: "Do outro" });
      await adicionarMembro(outroProjeto.body.id, dono.id, "EDITOR");
      await criar("minha aqui", { responsavelId: dono.id });
      await criar("de ninguém");
      await outroDono
        .como(request(servidor).post(`/projetos/${outroProjeto.body.id}/tarefas`))
        .send({ titulo: "minha lá", responsavelId: dono.id });

      const resposta = await dono.como(request(servidor).get("/tarefas"));

      expect(resposta.status).toBe(200);
      expect(resposta.headers["x-total-count"]).toBe("2");
      expect(
        resposta.body.map((t: TarefaResposta) => [t.titulo, t.projeto?.nome]),
      ).toEqual([
        ["minha aqui", "Projeto de tarefas"],
        ["minha lá", "Do outro"],
      ]);
    });

    it("Exige autenticação (401)", async () => {
      const semToken = await request(servidor).get("/tarefas");
      const tokenInvalido = await request(servidor)
        .get("/tarefas")
        .set("Authorization", "Bearer token-invalido");

      expect(semToken.status).toBe(401);
      expect(tokenInvalido.status).toBe(401);
    });
  });

  it("As rotas antigas /tarefas/:id não existem mais (404)", async () => {
    const resposta = await dono.como(request(servidor).get("/tarefas/1"));

    expect(resposta.status).toBe(404);
  });
});
