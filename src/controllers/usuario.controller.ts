import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { erroPrisma, prisma } from "../lib/prisma.js";
import type { UsuarioInput } from "../schemas/usuario.schema.js";

export async function criarUsuario(req: Request, res: Response) {
  const { nome, email, senha } = req.validado.body as UsuarioInput;

  const senhaCriptografada = await bcrypt.hash(senha, 10);

  try {
    const usuario = await prisma.usuario.create({
      data: {
        nome,
        email,
        senha: senhaCriptografada,
        // Toda conta começa com um projeto próprio, pronto para usar
        participacoes: {
          create: { papel: "DONO", projeto: { create: { nome: "Pessoal" } } },
        },
      },
    });

    res
      .status(201)
      .json({ id: usuario.id, nome: usuario.nome, email: usuario.email });
  } catch (erro) {
    // Mensagem genérica de propósito: não revelar que o email já existe
    if (erroPrisma(erro, "P2002")) {
      res.status(400).json({ erro: "Dados inválidos" });
      return;
    }
    throw erro;
  }
}
