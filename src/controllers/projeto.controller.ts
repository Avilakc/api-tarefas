import type { Request, Response } from "express";
import type { Papel, Projeto } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import type {
  ProjetoInput,
  ProjetoParams,
  ProjetoUpdate,
} from "../schemas/projeto.schema.js";

const contagens = {
  _count: { select: { tarefas: true, membros: true } },
} as const;

type ProjetoComContagens = Projeto & {
  _count: { tarefas: number; membros: number };
};

/** Formato público do projeto, com o papel de quem está pedindo */
function formatar(projeto: ProjetoComContagens, meuPapel: Papel) {
  const { _count, ...dados } = projeto;
  return {
    ...dados,
    meuPapel,
    totalTarefas: _count.tarefas,
    totalMembros: _count.membros,
  };
}

export async function listarProjetos(req: Request, res: Response) {
  const projetos = await prisma.projeto.findMany({
    where: { membros: { some: { usuarioId: req.usuarioId } } },
    include: {
      ...contagens,
      membros: { where: { usuarioId: req.usuarioId }, select: { papel: true } },
    },
    orderBy: { id: "asc" },
  });

  res.json(
    projetos.map(({ membros, ...projeto }) =>
      // O filtro do where garante exatamente um vínculo com o usuário
      formatar(projeto, membros[0]!.papel),
    ),
  );
}

export async function criarProjeto(req: Request, res: Response) {
  const dados = req.validado.body as ProjetoInput;

  const projeto = await prisma.projeto.create({
    data: {
      ...dados,
      // Quem cria o projeto é o dono
      membros: { create: { usuarioId: req.usuarioId, papel: "DONO" } },
    },
    include: contagens,
  });

  res.status(201).json(formatar(projeto, "DONO"));
}

export async function buscarProjeto(req: Request, res: Response) {
  const { projetoId } = req.validado.params as ProjetoParams;

  // exigirPapel já confirmou que o projeto existe e o usuário é membro
  const projeto = await prisma.projeto.findUniqueOrThrow({
    where: { id: projetoId },
    include: contagens,
  });

  res.json(formatar(projeto, req.papel));
}

export async function atualizarProjeto(req: Request, res: Response) {
  const { projetoId } = req.validado.params as ProjetoParams;

  const projeto = await prisma.projeto.update({
    where: { id: projetoId },
    data: req.validado.body as ProjetoUpdate,
    include: contagens,
  });

  res.json(formatar(projeto, req.papel));
}

export async function deletarProjeto(req: Request, res: Response) {
  const { projetoId } = req.validado.params as ProjetoParams;

  // Membros, tarefas e convites vão junto (ON DELETE CASCADE)
  await prisma.projeto.delete({ where: { id: projetoId } });

  res.status(204).send();
}
