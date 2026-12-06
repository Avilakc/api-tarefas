import type { RequestHandler } from "express";
import type { ZodType } from "zod";

export type Origem = "body" | "query" | "params";

export function validar(schema: ZodType, origem: Origem = "body"): RequestHandler {
  return (req, res, next) => {
    const resultado = schema.safeParse(req[origem]);

    if (!resultado.success) {
      const erros = resultado.error.issues.map((issue) => issue.message);
      res.status(400).json({ erro: erros });
      return;
    }

    req.validado = { ...req.validado, [origem]: resultado.data };
    next();
  };
}
