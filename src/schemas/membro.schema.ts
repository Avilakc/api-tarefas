import { z } from "zod";
import { idSchema, projetoParamsSchema } from "./projeto.schema.js";

/** Papéis que podem ser atribuídos direto: DONO só por transferência */
export const papelAtribuivel = z.enum(
  ["EDITOR", "LEITOR"],
  "Papel deve ser EDITOR ou LEITOR",
);

export const membroParamsSchema = projetoParamsSchema.extend({
  usuarioId: idSchema("ID do usuário"),
});

export const alterarPapelSchema = z.object({ papel: papelAtribuivel }).strict();

export const transferirSchema = z
  .object({ usuarioId: idSchema("ID do usuário") })
  .strict();

export type MembroParams = z.output<typeof membroParamsSchema>;
export type AlterarPapel = z.output<typeof alterarPapelSchema>;
export type Transferir = z.output<typeof transferirSchema>;
