import { prisma } from "../lib/prisma.js";

const filtroPorStatus = {
  todas: {},
  pendentes: { concluida: false },
  concluidas: { concluida: true },
};

export async function listarTarefas(req, res) {
  const { status, pagina, limite } = req.validado.query;
  const where = { usuarioId: req.usuarioId, ...filtroPorStatus[status] };

  const [tarefas, total] = await prisma.$transaction([
    prisma.tarefa.findMany({
      where,
      orderBy: { id: "asc" },
      ...(limite && { skip: (pagina - 1) * limite, take: limite }),
    }),
    prisma.tarefa.count({ where }),
  ]);

  res.set("X-Total-Count", String(total));
  res.json(tarefas);
}

export async function buscarTarefa(req, res) {
  const { id } = req.validado.params;

  const tarefa = await prisma.tarefa.findFirst({
    where: { id, usuarioId: req.usuarioId },
  });

  if (!tarefa) {
    return res.status(404).json({ erro: "Tarefa não encontrada" });
  }

  res.json(tarefa);
}

export async function criarTarefa(req, res) {
  const { titulo } = req.validado.body;

  const tarefa = await prisma.tarefa.create({
    data: { titulo, usuarioId: req.usuarioId },
  });

  res.status(201).json(tarefa);
}

export async function atualizarTarefa(req, res) {
  const { id } = req.validado.params;

  try {
    const tarefa = await prisma.tarefa.update({
      where: { id, usuarioId: req.usuarioId },
      data: req.validado.body,
    });
    res.json(tarefa);
  } catch (erro) {
    if (erro.code === "P2025") {
      return res.status(404).json({ erro: "Tarefa não encontrada" });
    }
    throw erro;
  }
}

export async function deletarTarefa(req, res) {
  const { id } = req.validado.params;

  try {
    await prisma.tarefa.delete({ where: { id, usuarioId: req.usuarioId } });
    res.status(204).send();
  } catch (erro) {
    if (erro.code === "P2025") {
      return res.status(404).json({ erro: "Tarefa não encontrada" });
    }
    throw erro;
  }
}
