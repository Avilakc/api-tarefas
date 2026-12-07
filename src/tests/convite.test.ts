import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { prisma } from "../lib/prisma.js";
import { hashToken } from "../lib/tokens.js";
import {
  adicionarMembro,
  criarUsuario,
  servidor,
  type UsuarioDeTeste,
} from "./helpers.js";

describe("Convites", () => {
  let dono: UsuarioDeTeste;
  let convidado: UsuarioDeTeste;
  let projetoId: number;

  const gerarConvite = (papel = "EDITOR") =>
    dono
      .como(request(servidor).post(`/projetos/${projetoId}/convites`))
      .send({ papel });
  const aceitar = (usuario: UsuarioDeTeste, token: string) =>
    usuario.como(request(servidor).post("/convites/aceitar")).send({ token });

  beforeEach(async () => {
    [dono, convidado] = await Promise.all([criarUsuario(), criarUsuario()]);
    const projeto = await dono
      .como(request(servidor).post("/projetos"))
      .send({ nome: "Com convite" });
    projetoId = projeto.body.id;
  });

  it("Gera um link e guarda só o hash do token", async () => {
    const resposta = await gerarConvite("LEITOR");

    expect(resposta.status).toBe(201);
    expect(resposta.body.token).toMatch(/^[\w-]{43}$/);
    const salvo = await prisma.convite.findUnique({
      where: { id: resposta.body.id },
    });
    expect(salvo?.tokenHash).toBe(hashToken(resposta.body.token));
    expect(salvo?.tokenHash).not.toBe(resposta.body.token);
  });

  it("Só o dono gera convites (403)", async () => {
    await adicionarMembro(projetoId, convidado.id, "EDITOR");

    const resposta = await convidado
      .como(request(servidor).post(`/projetos/${projetoId}/convites`))
      .send({ papel: "EDITOR" });

    expect(resposta.status).toBe(403);
  });

  it("Não gera convite para DONO (400)", async () => {
    const resposta = await gerarConvite("DONO");

    expect(resposta.status).toBe(400);
  });

  it("Consulta mostra o projeto antes de aceitar", async () => {
    const { body } = await gerarConvite();

    const resposta = await convidado
      .como(request(servidor).post("/convites/consultar"))
      .send({ token: body.token });

    expect(resposta.status).toBe(200);
    expect(resposta.body).toMatchObject({
      projeto: { id: projetoId, nome: "Com convite" },
      papel: "EDITOR",
      jaMembro: false,
    });
  });

  it("Aceitar torna a pessoa membro com o papel do convite", async () => {
    const { body } = await gerarConvite("LEITOR");

    const resposta = await aceitar(convidado, body.token);

    expect(resposta.status).toBe(201);
    expect(resposta.body).toEqual({ projetoId, papel: "LEITOR" });
    const projeto = await convidado.como(request(servidor).get(`/projetos/${projetoId}`));
    expect(projeto.body.meuPapel).toBe("LEITOR");
  });

  it("O convite é de uso único", async () => {
    const { body } = await gerarConvite();
    const terceiro = await criarUsuario();

    await aceitar(convidado, body.token);
    const segundoUso = await aceitar(terceiro, body.token);

    expect(segundoUso.status).toBe(404);
  });

  it("Dois aceites ao mesmo tempo: só um entra", async () => {
    const { body } = await gerarConvite();
    const terceiro = await criarUsuario();

    const respostas = await Promise.all([
      aceitar(convidado, body.token),
      aceitar(terceiro, body.token),
    ]);

    expect(respostas.map((r) => r.status).sort()).toEqual([201, 404]);
    expect(await prisma.membro.count({ where: { projetoId } })).toBe(2);
  });

  it("Quem já é membro recebe 409 e o convite continua valendo", async () => {
    const { body } = await gerarConvite();

    const resposta = await aceitar(dono, body.token);
    const depois = await aceitar(convidado, body.token);

    expect(resposta.status).toBe(409);
    expect(depois.status).toBe(201);
  });

  it("Convite expirado é rejeitado (404)", async () => {
    const { body } = await gerarConvite();
    await prisma.convite.update({
      where: { id: body.id },
      data: { expiraEm: new Date(Date.now() - 1000) },
    });

    const resposta = await aceitar(convidado, body.token);

    expect(resposta.status).toBe(404);
  });

  it("Token inexistente é rejeitado (404)", async () => {
    const resposta = await aceitar(convidado, "token-que-nao-existe");

    expect(resposta.status).toBe(404);
  });

  it("Lista e revoga convites pendentes", async () => {
    const usado = await gerarConvite();
    const pendente = await gerarConvite("LEITOR");
    await aceitar(convidado, usado.body.token);

    const lista = await dono.como(request(servidor).get(`/projetos/${projetoId}/convites`));
    const revogar = await dono.como(
      request(servidor).delete(`/projetos/${projetoId}/convites/${pendente.body.id}`),
    );
    const aposRevogar = await aceitar(await criarUsuario(), pendente.body.token);

    expect(lista.body.map((c: { id: number }) => c.id)).toEqual([pendente.body.id]);
    expect(lista.body[0]).not.toHaveProperty("tokenHash");
    expect(revogar.status).toBe(204);
    expect(aposRevogar.status).toBe(404);
  });

  it("Exige autenticação para aceitar (401)", async () => {
    const resposta = await request(servidor)
      .post("/convites/aceitar")
      .send({ token: "x" });

    expect(resposta.status).toBe(401);
  });
});
