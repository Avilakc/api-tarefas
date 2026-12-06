import bcrypt from "bcrypt";
import { prisma } from "../lib/prisma.js";

export async function criarUsuario(req, res) {
  const { nome, email, senha } = req.validado.body;

  const senhaCriptografada = await bcrypt.hash(senha, 10);

  try {
    const usuario = await prisma.usuario.create({
      data: { nome, email, senha: senhaCriptografada },
    });

    res
      .status(201)
      .json({ id: usuario.id, nome: usuario.nome, email: usuario.email });
  } catch (erro) {
    // Mensagem genérica de propósito: não revelar que o email já existe
    if (erro.code === "P2002") {
      return res.status(400).json({ erro: "Dados inválidos" });
    }
    throw erro;
  }
}
