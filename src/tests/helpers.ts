import request, { type Test } from "supertest";
import type { Papel } from "@prisma/client";
import app from "../app.js";
import { prisma } from "../lib/prisma.js";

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
  const cadastro = await request(app).post("/usuarios").send(usuario);
  const login = await request(app)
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
