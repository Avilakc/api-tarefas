import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { loginSchema } from "../schemas/usuario.schema.js";

export async function login(req, res) {
  const resultado = loginSchema.safeParse(req.body);

  if (!resultado.success) {
    const erros = resultado.error.issues.map((issue) => issue.message);
    return res.status(400).json({ erro: erros });
  }

  const { email, senha } = resultado.data;

  const usuario = await prisma.usuario.findUnique({ where: { email } });

  if (!usuario) {
    return res.status(401).json({ erro: "Email ou senha inválidos" });
  }

  const senhaCorreta = await bcrypt.compare(senha, usuario.senha);

  if (!senhaCorreta) {
    return res.status(401).json({ erro: "Email ou senha inválidos" });
  }

  const token = jwt.sign({ id: usuario.id }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

  res.json({ token });
}
