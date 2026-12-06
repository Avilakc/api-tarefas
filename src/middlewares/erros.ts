import type { ErrorRequestHandler, RequestHandler } from "express";
import { erroPrisma } from "../lib/prisma.js";

export const rotaNaoEncontrada: RequestHandler = (req, res) => {
  res.status(404).json({ erro: "Rota não encontrada" });
};

/** Erro de JSON malformado gerado pelo express.json() */
function erroDeJson(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "type" in err &&
    err.type === "entity.parse.failed"
  );
}

// O Express identifica o handler de erros pelos 4 parâmetros
export const tratarErros: ErrorRequestHandler = (err, req, res, _next) => {
  if (erroDeJson(err)) {
    res.status(400).json({ erro: "JSON inválido" });
    return;
  }

  if (erroPrisma(err, "P2025")) {
    res.status(404).json({ erro: "Recurso não encontrado" });
    return;
  }

  console.error(err);
  res.status(500).json({ erro: "Erro interno do servidor" });
};
