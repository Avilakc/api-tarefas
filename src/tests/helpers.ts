import { createServer } from "node:http";
import request, { type Test } from "supertest";
import { afterAll } from "vitest";
import type { Papel } from "@prisma/client";
import app from "../app.js";
import { prisma } from "../lib/prisma.js";

/**
 * Um único servidor HTTP por arquivo de teste.
 *
 * Com `request(servidor)`, o supertest sobe e derruba um servidor a cada
 * requisição. Desde o Node 19 o cliente HTTP reaproveita conexões
 * (keep-alive) por padrão, e às vezes uma requisição tentava usar a conexão
 * de um servidor que já tinha sido fechado: "socket hang up", com falhas
 * intermitentes e até testes travados.
 */
export const servidor = createServer(app).listen(0);

afterAll(async () => {
  servidor.closeAllConnections();
  await new Promise((resolve) => servidor.close(resolve));
});

let contador = 0;

export function emailUnico(prefixo = "usuario") {
  contador += 1;
  return `${prefixo}${Date.now()}-${contador}@teste.com`;
}

export interface UsuarioDeTeste {
  id: number;
  token: string;
  /** Adiciona o header Authorization com o token deste usuário */
  como: (req: Test) => Test;
}

export async function criarUsuario(): Promise<UsuarioDeTeste> {
  const usuario = { nome: "teste", email: emailUnico(), senha: "123456" };
  const cadastro = await request(servidor).post("/usuarios").send(usuario);
  if (cadastro.status !== 201) {
    throw new Error(
      `Cadastro falhou (${cadastro.status}): ${JSON.stringify(cadastro.body)}`,
    );
  }
  const login = await request(servidor)
    .post("/login")
    .send({ email: usuario.email, senha: usuario.senha });
  const token: string = login.body.token;

  return {
    id: cadastro.body.id,
    token,
    como: (req) => req.set("Authorization", `Bearer ${token}`),
  };
}

export async function criarUsuarioComToken(): Promise<string> {
  return (await criarUsuario()).token;
}

/** Vincula direto no banco (os convites chegam numa issue seguinte) */
export async function adicionarMembro(
  projetoId: number,
  usuarioId: number,
  papel: Papel,
) {
  await prisma.membro.create({ data: { projetoId, usuarioId, papel } });
}
