import type { Request, Response } from "express";
import type { Prisma } from "@prisma/client";
import { erroPrisma, prisma } from "../lib/prisma.js";
import type {
  IdParam,
  ListarTarefasQuery,
  TarefaInput,
  TarefaUpdate,
} from "../schemas/tarefa.schema.js";

const filtroPorStatus = {
  todas: {},
  pendentes: { concluida: false },
  concluidas: { concluida: true },
} satisfies Record<ListarTarefasQuery["status"], Prisma.TarefaWhereInput>;

export async function listarTarefas(req: Request, res: Response) {
  const { status, pagina, limite } = req.validado.query as ListarTarefasQuery;
  const where: Prisma.TarefaWhereInput = {
    usuarioId: req.usuarioId,
    ...filtroPorStatus[status],
  };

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

export async function buscarTarefa(req: Request, res: Response) {
  const { id } = req.validado.params as IdParam;

  const tarefa = await prisma.tarefa.findFirst({
    where: { id, usuarioId: req.usuarioId },
  });

  if (!tarefa) {
    res.status(404).json({ erro: "Tarefa não encontrada" });
    return;
  }

  res.json(tarefa);
}

export async function criarTarefa(req: Request, res: Response) {
  const { titulo } = req.validado.body as TarefaInput;

  const tarefa = await prisma.tarefa.create({
    data: { titulo, usuarioId: req.usuarioId },
  });

  res.status(201).json(tarefa);
}

export async function atualizarTarefa(req: Request, res: Response) {
  const { id } = req.validado.params as IdParam;

  try {
    const tarefa = await prisma.tarefa.update({
      where: { id, usuarioId: req.usuarioId },
      data: req.validado.body as TarefaUpdate,
    });
    res.json(tarefa);
  } catch (erro) {
    if (erroPrisma(erro, "P2025")) {
      res.status(404).json({ erro: "Tarefa não encontrada" });
      return;
    }
    throw erro;
  }
}

export async function deletarTarefa(req: Request, res: Response) {
  const { id } = req.validado.params as IdParam;

  try {
    await prisma.tarefa.delete({ where: { id, usuarioId: req.usuarioId } });
    res.status(204).send();
  } catch (erro) {
    if (erroPrisma(erro, "P2025")) {
      res.status(404).json({ erro: "Tarefa não encontrada" });
      return;
    }
    throw erro;
  }
}
