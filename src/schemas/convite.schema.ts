import { z } from "zod";
import { papelAtribuivel } from "./membro.schema.js";
import { idSchema, projetoParamsSchema } from "./projeto.schema.js";

export const criarConviteSchema = z.object({ papel: papelAtribuivel }).strict();

export const conviteParamsSchema = projetoParamsSchema.extend({
  conviteId: idSchema("ID do convite"),
});

/** O token vai no corpo (não na URL) para não aparecer em logs de acesso */
export const tokenSchema = z
  .object({
    token: z
      .string("Token obrigatório")
      .trim()
      .min(1, "Token obrigatório")
      .max(200, "Token inválido"),
  })
  .strict();

export type CriarConvite = z.output<typeof criarConviteSchema>;
export type ConviteParams = z.output<typeof conviteParamsSchema>;
export type TokenInput = z.output<typeof tokenSchema>;
