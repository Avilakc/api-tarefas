import type { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import type { ProjetoParams } from "../schemas/projeto.schema.js";
import type {
  AlterarPapel,
  MembroParams,
  Transferir,
} from "../schemas/membro.schema.js";

const MEMBRO_NAO_ENCONTRADO = { erro: "Membro não encontrado" };

export async function listarMembros(req: Request, res: Response) {
  const { projetoId } = req.validado.params as ProjetoParams;

  const membros = await prisma.membro.findMany({
    where: { projetoId },
    include: { usuario: { select: { nome: true, email: true } } },
    // A ordem do enum no banco é DONO, EDITOR, LEITOR
    orderBy: [{ papel: "asc" }, { entrouEm: "asc" }],
  });

  res.json(
    membros.map(({ usuarioId, papel, entrouEm, usuario }) => ({
      usuarioId,
      nome: usuario.nome,
      email: usuario.email,
      papel,
      entrouEm,
    })),
  );
}

export async function alterarPapel(req: Request, res: Response) {
  const { projetoId, usuarioId } = req.validado.params as MembroParams;
  const { papel } = req.validado.body as AlterarPapel;

  if (usuarioId === req.usuarioId) {
    res.status(409).json({
      erro: "O dono não pode mudar o próprio papel; transfira a posse do projeto",
    });
    return;
  }

  const membro = await prisma.membro.findUnique({
    where: { projetoId_usuarioId: { projetoId, usuarioId } },
  });

  if (!membro) {
    res.status(404).json(MEMBRO_NAO_ENCONTRADO);
    return;
  }

  const atualizado = await prisma.membro.update({
    where: { projetoId_usuarioId: { projetoId, usuarioId } },
    data: { papel },
  });

  res.json(atualizado);
}

/** Remove um membro (só o DONO) ou sai do projeto (qualquer membro, menos o DONO) */
export async function removerMembro(req: Request, res: Response) {
  const { projetoId, usuarioId } = req.validado.params as MembroParams;
  const saindo = usuarioId === req.usuarioId;

  if (saindo && req.papel === "DONO") {
    res.status(409).json({
      erro: "O dono não pode sair do projeto; transfira a posse antes",
    });
    return;
  }

  if (!saindo && req.papel !== "DONO") {
    res
      .status(403)
      .json({ erro: "Você não tem permissão para esta ação no projeto" });
    return;
  }

  const removido = await prisma.$transaction(async (tx) => {
    const { count } = await tx.membro.deleteMany({
      where: { projetoId, usuarioId },
    });
    // Quem sai do projeto deixa de ser responsável pelas tarefas dele
    await tx.tarefa.updateMany({
      where: { projetoId, responsavelId: usuarioId },
      data: { responsavelId: null },
    });
    return count > 0;
  });

  if (!removido) {
    res.status(404).json(MEMBRO_NAO_ENCONTRADO);
    return;
  }

  res.status(204).send();
}

export async function transferirPosse(req: Request, res: Response) {
  const { projetoId } = req.validado.params as ProjetoParams;
  const { usuarioId: novoDono } = req.validado.body as Transferir;

  if (novoDono === req.usuarioId) {
    res.status(409).json({ erro: "Você já é o dono do projeto" });
    return;
  }

  const transferido = await prisma.$transaction(async (tx) => {
    const { count } = await tx.membro.updateMany({
      where: { projetoId, usuarioId: novoDono },
      data: { papel: "DONO" },
    });
    if (count === 0) return false;

    // O antigo dono continua no projeto como editor
    await tx.membro.update({
      where: { projetoId_usuarioId: { projetoId, usuarioId: req.usuarioId } },
      data: { papel: "EDITOR" },
    });
    return true;
  });

  if (!transferido) {
    res.status(404).json(MEMBRO_NAO_ENCONTRADO);
    return;
  }

  res.status(204).send();
}
