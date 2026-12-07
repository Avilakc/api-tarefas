import type { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { gerarToken, hashToken } from "../lib/tokens.js";
import type { ProjetoParams } from "../schemas/projeto.schema.js";
import type {
  ConviteParams,
  CriarConvite,
  TokenInput,
} from "../schemas/convite.schema.js";

const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias
const CONVITE_INVALIDO = { erro: "Convite inválido ou expirado" };

/** Convite que ainda pode ser usado */
const pendente = () => ({ usadoEm: null, expiraEm: { gt: new Date() } });

export async function criarConvite(req: Request, res: Response) {
  const { projetoId } = req.validado.params as ProjetoParams;
  const { papel } = req.validado.body as CriarConvite;
  const token = gerarToken();

  const convite = await prisma.convite.create({
    data: {
      tokenHash: hashToken(token),
      papel,
      expiraEm: new Date(Date.now() + VALIDADE_MS),
      projetoId,
      criadoPorId: req.usuarioId,
    },
  });

  // O token só aparece nesta resposta: no banco fica apenas o hash
  res.status(201).json({
    id: convite.id,
    token,
    papel: convite.papel,
    expiraEm: convite.expiraEm,
  });
}

export async function listarConvites(req: Request, res: Response) {
  const { projetoId } = req.validado.params as ProjetoParams;

  const convites = await prisma.convite.findMany({
    where: { projetoId, ...pendente() },
    select: { id: true, papel: true, expiraEm: true, criadoEm: true },
    orderBy: { id: "asc" },
  });

  res.json(convites);
}

export async function revogarConvite(req: Request, res: Response) {
  const { projetoId, conviteId } = req.validado.params as ConviteParams;

  const { count } = await prisma.convite.deleteMany({
    where: { id: conviteId, projetoId },
  });

  if (count === 0) {
    res.status(404).json({ erro: "Convite não encontrado" });
    return;
  }

  res.status(204).send();
}

/** Mostra para onde o convite leva, antes de aceitar */
export async function consultarConvite(req: Request, res: Response) {
  const { token } = req.validado.body as TokenInput;

  const convite = await prisma.convite.findFirst({
    where: { tokenHash: hashToken(token), ...pendente() },
    include: { projeto: { select: { id: true, nome: true } } },
  });

  if (!convite) {
    res.status(404).json(CONVITE_INVALIDO);
    return;
  }

  const jaMembro = await prisma.membro.findUnique({
    where: {
      projetoId_usuarioId: {
        projetoId: convite.projetoId,
        usuarioId: req.usuarioId,
      },
    },
  });

  res.json({
    projeto: convite.projeto,
    papel: convite.papel,
    expiraEm: convite.expiraEm,
    jaMembro: Boolean(jaMembro),
  });
}

export async function aceitarConvite(req: Request, res: Response) {
  const { token } = req.validado.body as TokenInput;
  const tokenHash = hashToken(token);

  const resultado = await prisma.$transaction(async (tx) => {
    const convite = await tx.convite.findFirst({
      where: { tokenHash, ...pendente() },
    });
    if (!convite) return { status: 404, corpo: CONVITE_INVALIDO } as const;

    const jaMembro = await tx.membro.findUnique({
      where: {
        projetoId_usuarioId: {
          projetoId: convite.projetoId,
          usuarioId: req.usuarioId,
        },
      },
    });
    // Não consome o convite: ele continua valendo para outra pessoa
    if (jaMembro) {
      return {
        status: 409,
        corpo: { erro: "Você já é membro deste projeto" },
      } as const;
    }

    // Marca como usado só se ainda estiver livre: dois aceites simultâneos
    // não conseguem usar o mesmo convite
    const { count } = await tx.convite.updateMany({
      where: { id: convite.id, usadoEm: null },
      data: { usadoEm: new Date(), usadoPorId: req.usuarioId },
    });
    if (count === 0) return { status: 404, corpo: CONVITE_INVALIDO } as const;

    await tx.membro.create({
      data: {
        projetoId: convite.projetoId,
        usuarioId: req.usuarioId,
        papel: convite.papel,
      },
    });

    return {
      status: 201,
      corpo: { projetoId: convite.projetoId, papel: convite.papel },
    } as const;
  });

  res.status(resultado.status).json(resultado.corpo);
}
