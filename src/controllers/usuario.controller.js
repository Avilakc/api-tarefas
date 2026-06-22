import bcrypt from "bcrypt";
import { prisma } from "../lib/prisma.js";
import { usuarioSchema } from "../schemas/usuario.schema.js";

export async function criarUsuario(req, res) {
  const resultado = usuarioSchema.safeParse(req.body);

  if (!resultado.success) {
    const erros = resultado.error.issues.map((issue) => issue.message);
    return res.status(400).json({ erro: erros });
  }

  const { nome, email, senha } = resultado.data;

  const senhaCriptografada = await bcrypt.hash(senha, 10);

  try {
    const usuario = await prisma.usuario.create({
      data: { nome, email, senha: senhaCriptografada },
    });

    res
      .status(201)
      .json({ id: usuario.id, nome: usuario.nome, email: usuario.email });
  } catch (erro) {
    if (erro.code === "P2002") {
      return res.status(409).json({ erro: "Email já cadastrado" });
    }
    res.status(500).json({ erro: "Erro interno do servidor" });
  }
}
