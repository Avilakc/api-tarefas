import type { Request, Response } from "express";
import type { Prisma } from "@prisma/client";
import { erroPrisma, prisma } from "../lib/prisma.js";
import type { ProjetoParams } from "../schemas/projeto.schema.js";
import type {
  ListarTarefasQuery,
  MinhasTarefasQuery,
  TarefaInput,
  TarefaParams,
  TarefaUpdate,
} from "../schemas/tarefa.schema.js";

const TAREFA_NAO_ENCONTRADA = { erro: "Tarefa não encontrada" };

const filtroPorStatus = {
  todas: {},
  pendentes: { concluida: false },
  concluidas: { concluida: true },
} satisfies Record<ListarTarefasQuery["status"], Prisma.TarefaWhereInput>;

/** Dados do responsável que vão junto com cada tarefa */
const comResponsavel = {
  responsavel: { select: { id: true, nome: true } },
} satisfies Prisma.TarefaInclude;

function filtroPorResponsavel(
  responsavel: string | undefined,
  usuarioId: number,
): Prisma.TarefaWhereInput {
  if (responsavel === undefined) return {};
  if (responsavel === "eu") return { responsavelId: usuarioId };
  if (responsavel === "ninguem") return { responsavelId: null };
  return { responsavelId: Number(responsavel) };
}

function paginar(
  pagina: number,
  limite?: number,
): { skip?: number; take?: number } {
  return limite ? { skip: (pagina - 1) * limite, take: limite } : {};
}

/** O responsável precisa participar do projeto */
async function responsavelValido(
  projetoId: number,
  responsavelId: number | null | undefined,
): Promise<boolean> {
  if (responsavelId == null) return true;
  const membro = await prisma.membro.findUnique({
    where: { projetoId_usuarioId: { projetoId, usuarioId: responsavelId } },
  });
  return membro !== null;
}

const RESPONSAVEL_INVALIDO = {
  erro: ["O responsável precisa ser membro do projeto"],
};

export async function listarTarefas(req: Request, res: Response) {
  const { projetoId } = req.validado.params as ProjetoParams;
  const { status, pagina, limite, responsavel } = req.validado
    .query as ListarTarefasQuery;
  const where: Prisma.TarefaWhereInput = {
    projetoId,
    ...filtroPorStatus[status],
    ...filtroPorResponsavel(responsavel, req.usuarioId),
  };

  const [tarefas, total] = await prisma.$transaction([
    prisma.tarefa.findMany({
      where,
      include: comResponsavel,
      orderBy: { id: "asc" },
      ...paginar(pagina, limite),
    }),
    prisma.tarefa.count({ where }),
  ]);

  res.set("X-Total-Count", String(total));
  res.json(tarefas);
}

export async function buscarTarefa(req: Request, res: Response) {
  const { projetoId, tarefaId } = req.validado.params as TarefaParams;

  const tarefa = await prisma.tarefa.findFirst({
    where: { id: tarefaId, projetoId },
    include: comResponsavel,
  });

  if (!tarefa) {
    res.status(404).json(TAREFA_NAO_ENCONTRADA);
    return;
  }

  res.json(tarefa);
}

export async function criarTarefa(req: Request, res: Response) {
  const { projetoId } = req.validado.params as ProjetoParams;
  const dados = req.validado.body as TarefaInput;

  if (!(await responsavelValido(projetoId, dados.responsavelId))) {
    res.status(400).json(RESPONSAVEL_INVALIDO);
    return;
  }

  const tarefa = await prisma.tarefa.create({
    data: { ...dados, projetoId, criadorId: req.usuarioId },
    include: comResponsavel,
  });

  res.status(201).json(tarefa);
}

export async function atualizarTarefa(req: Request, res: Response) {
  const { projetoId, tarefaId } = req.validado.params as TarefaParams;
  const dados = req.validado.body as TarefaUpdate;

  if (!(await responsavelValido(projetoId, dados.responsavelId))) {
    res.status(400).json(RESPONSAVEL_INVALIDO);
    return;
  }

  try {
    const tarefa = await prisma.tarefa.update({
      where: { id: tarefaId, projetoId },
      data: dados,
      include: comResponsavel,
    });
    res.json(tarefa);
  } catch (erro) {
    if (erroPrisma(erro, "P2025")) {
      res.status(404).json(TAREFA_NAO_ENCONTRADA);
      return;
    }
    throw erro;
  }
}

export async function deletarTarefa(req: Request, res: Response) {
  const { projetoId, tarefaId } = req.validado.params as TarefaParams;

  const { count } = await prisma.tarefa.deleteMany({
    where: { id: tarefaId, projetoId },
  });

  if (count === 0) {
    res.status(404).json(TAREFA_NAO_ENCONTRADA);
    return;
  }

  res.status(204).send();
}

/** Tarefas atribuídas ao usuário em todos os projetos de que participa */
export async function minhasTarefas(req: Request, res: Response) {
  const { status, pagina, limite } = req.validado.query as MinhasTarefasQuery;
  const where: Prisma.TarefaWhereInput = {
    responsavelId: req.usuarioId,
    projeto: { membros: { some: { usuarioId: req.usuarioId } } },
    ...filtroPorStatus[status],
  };

  const [tarefas, total] = await prisma.$transaction([
    prisma.tarefa.findMany({
      where,
      include: { ...comResponsavel, projeto: { select: { id: true, nome: true } } },
      orderBy: { id: "asc" },
      ...paginar(pagina, limite),
    }),
    prisma.tarefa.count({ where }),
  ]);

  res.set("X-Total-Count", String(total));
  res.json(tarefas);
}
