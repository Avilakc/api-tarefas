import { Prisma, PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

/** Verifica se o erro é um erro conhecido do Prisma com o código informado (ex.: P2025) */
export function erroPrisma(erro: unknown, codigo: string): boolean {
  return (
    erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === codigo
  );
}
