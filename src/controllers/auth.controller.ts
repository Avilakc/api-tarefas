import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { env } from "../config/env.js";
import type { LoginInput } from "../schemas/usuario.schema.js";

// Hash usado quando o email não existe, para que a resposta leve o mesmo
// tempo nos dois casos e não permita descobrir quais emails estão cadastrados.
const HASH_FALSO = bcrypt.hashSync("senha-inexistente", 10);

export async function login(req: Request, res: Response) {
  const { email, senha } = req.validado.body as LoginInput;

  // Busca sem diferenciar maiúsculas: contas antigas podem ter sido
  // cadastradas antes da normalização do email.
  const usuario = await prisma.usuario.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });

  const senhaCorreta = await bcrypt.compare(
    senha,
    usuario?.senha ?? HASH_FALSO,
  );

  if (!usuario || !senhaCorreta) {
    res.status(401).json({ erro: "Email ou senha inválidos" });
    return;
  }

  const token = jwt.sign({ id: usuario.id }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
  });

  res.json({ token });
}
