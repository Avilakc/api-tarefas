import express from "express";
import { PrismaClient } from "@prisma/client";

const app = express();
const prisma = new PrismaClient();
const PORT = 3000;

app.use(express.json());

// lista todas as tarefas
app.get("/tarefas", async (req, res) => {
  const tarefas = await prisma.tarefa.findMany();
  res.json(tarefas);
});

// busca uma tarefa pelo id
app.get("/tarefas/:id", async (req, res) => {
  const id = Number(req.params.id);
  const tarefa = await prisma.tarefa.findUnique({ where: { id } });

  if (!tarefa) {
    return res.status(404).json({ erro: "Tarefa não encontrada" });
  }

  res.json(tarefa);
});

// cria uma nova tarefa
app.post("/tarefas", async (req, res) => {
  const { titulo } = req.body;

  if (!titulo) {
    return res.status(400).json({ erro: "O campo titulo é obrigatório" });
  }

  const tarefa = await prisma.tarefa.create({
    data: { titulo },
  });

  res.status(201).json(tarefa);
});

// atualiza uma tarefa
app.put("/tarefas/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { titulo, concluida } = req.body;

  try {
    const tarefa = await prisma.tarefa.update({
      where: { id },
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
app.delete("/tarefas/:id", async (req, res) => {
  const id = Number(req.params.id);

  try {
    await prisma.tarefa.delete({ where: { id } });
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
