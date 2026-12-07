import type { RequestHandler } from "express";
import type { Papel } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import type { ProjetoParams } from "../schemas/projeto.schema.js";

/** Quanto maior, mais permissões. Cada papel inclui os de nível menor. */
export const NIVEL: Record<Papel, number> = {
  LEITOR: 1,
  EDITOR: 2,
  DONO: 3,
};

/**
 * Garante que o usuário autenticado é membro do projeto da rota com, no
 * mínimo, o papel informado. Deve vir depois de `autenticar` e de
 * `validar(..., "params")` com um schema que tenha `projetoId`.
 *
 * - Não é membro → 404: não revela que o projeto existe.
 * - É membro, mas sem permissão → 403.
 */
export function exigirPapel(minimo: Papel): RequestHandler {
  return async (req, res, next) => {
    const { projetoId } = req.validado.params as ProjetoParams;

    const membro = await prisma.membro.findUnique({
      where: {
        projetoId_usuarioId: { projetoId, usuarioId: req.usuarioId },
      },
      select: { papel: true },
    });

    if (!membro) {
      res.status(404).json({ erro: "Projeto não encontrado" });
      return;
    }

    if (NIVEL[membro.papel] < NIVEL[minimo]) {
      res
        .status(403)
        .json({ erro: "Você não tem permissão para esta ação no projeto" });
      return;
    }

    req.papel = membro.papel;
    next();
  };
}
