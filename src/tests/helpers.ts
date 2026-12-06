import request from "supertest";
import app from "../app.js";

let contador = 0;

export function emailUnico(prefixo = "usuario") {
  contador += 1;
  return `${prefixo}${Date.now()}-${contador}@teste.com`;
}

export async function criarUsuarioComToken(): Promise<string> {
  const usuario = { nome: "teste", email: emailUnico(), senha: "123456" };
  await request(app).post("/usuarios").send(usuario);
  const login = await request(app)
    .post("/login")
    .send({ email: usuario.email, senha: usuario.senha });
  return login.body.token;
}
