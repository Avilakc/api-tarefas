import express from "express";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const app = express();
const prisma = new PrismaClient();
const PORT = 3000;

app.use(express.json());

// cadastra um novo usuário
app.post("/usuarios", async (req, res) => {
  const { nome, email, senha } = req.body;

  if (!nome || !email || !senha) {
    return res
      .status(400)
      .json({ erro: "Nome, email e senha são obrigatórios" });
  }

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
});

// login do usuário
app.post("/login", async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ erro: "Email e senha são obrigatórios" });
  }

  const usuario = await prisma.usuario.findUnique({ where: { email } });

  if (!usuario) {
    return res.status(401).json({ erro: "Email ou senha inválidos" });
  }

  const senhaCorreta = await bcrypt.compare(senha, usuario.senha);

  if (!senhaCorreta) {
    return res.status(401).json({ erro: "Email ou senha inválidos" });
  }

  const token = jwt.sign({ id: usuario.id }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });

  res.json({ token });
});

function autenticar(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ erro: "Token não fornecido" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.usuarioId = payload.id;
    next();
  } catch (erro) {
    return res.status(401).json({ erro: "Token inválido ou expirado" });
  }
}

// lista todas as tarefas
app.get("/tarefas", autenticar, async (req, res) => {
  const tarefas = await prisma.tarefa.findMany({
    where: { usuarioId: req.usuarioId },
  });
  res.json(tarefas);
});

// busca uma tarefa pelo id
app.get("/tarefas/:id", autenticar, async (req, res) => {
  const id = Number(req.params.id);
  const tarefa = await prisma.tarefa.findUnique({ where: { id } });

  if (!tarefa || tarefa.usuarioId !== req.usuarioId) {
    return res.status(404).json({ erro: "Tarefa não encontrada" });
  }

  res.json(tarefa);
});

// cria uma nova tarefa
app.post("/tarefas", autenticar, async (req, res) => {
  const { titulo } = req.body;

  if (!titulo) {
    return res.status(400).json({ erro: "O campo titulo é obrigatório" });
  }

  const tarefa = await prisma.tarefa.create({
    data: { titulo, usuarioId: req.usuarioId },
  });

  res.status(201).json(tarefa);
});

// atualiza uma tarefa
app.put("/tarefas/:id", autenticar, async (req, res) => {
  const id = Number(req.params.id);
  const { titulo, concluida } = req.body;

  try {
    const tarefa = await prisma.tarefa.update({
      where: { id, usuarioId: req.usuarioId },
      data: { titulo, concluida },
    });
    res.json(tarefa);
  } catch (erro) {
    if (erro.code === "P2025") {
      return res.status(404).json({ erro: "Tarefa não encontrada" });
    }
    res.status(500).json({ erro: "Erro interno do servidor" });
  }
});
// deleta uma tarefa
app.delete("/tarefas/:id", autenticar, async (req, res) => {
  const id = Number(req.params.id);

  try {
    await prisma.tarefa.delete({ where: { id, usuarioId: req.usuarioId } });
    res.status(204).send();
  } catch (erro) {
    if (erro.code === "P2025") {
      return res.status(404).json({ erro: "Tarefa não encontrada" });
    }
    res.status(500).json({ erro: "Erro interno do servidor" });
  }
});
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
