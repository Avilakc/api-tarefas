import { prisma } from "../lib/prisma.js";
import { tarefaSchema, tarefaUpdateSchema } from "../schemas/tarefa.schema.js";

export async function listarTarefas(req, res) {
  const tarefas = await prisma.tarefa.findMany({
    where: { usuarioId: req.usuarioId },
  });
  res.json(tarefas);
}

export async function buscarTarefa(req, res) {
  const id = Number(req.params.id);

  if (isNaN(id)) {
    return res.status(400).json({ erro: "ID inválido" });
  }

  const tarefa = await prisma.tarefa.findUnique({ where: { id } });

  if (!tarefa || tarefa.usuarioId !== req.usuarioId) {
    return res.status(404).json({ erro: "Tarefa não encontrada" });
  }

  res.json(tarefa);
}

export async function criarTarefa(req, res) {
  const resultado = tarefaSchema.safeParse(req.body);

  if (!resultado.success) {
    const erros = resultado.error.issues.map((issue) => issue.message);
    return res.status(400).json({ erro: erros });
  }

  const { titulo } = resultado.data;

  const tarefa = await prisma.tarefa.create({
    data: { titulo, usuarioId: req.usuarioId },
  });

  res.status(201).json(tarefa);
}

export async function atualizarTarefa(req, res) {
  const id = Number(req.params.id);

  const resultado = tarefaUpdateSchema.safeParse(req.body);

  if (!resultado.success) {
    const erros = resultado.error.issues.map((issue) => issue.message);
    return res.status(400).json({ erro: erros });
  }

  try {
    const tarefa = await prisma.tarefa.update({
      where: { id, usuarioId: req.usuarioId },
      data: resultado.data,
    });
    res.json(tarefa);
  } catch (erro) {
    if (erro.code === "P2025") {
      return res.status(404).json({ erro: "Tarefa não encontrada" });
    }
    res.status(500).json({ erro: "Erro interno do servidor" });
  }
}

export async function deletarTarefa(req, res) {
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
}
