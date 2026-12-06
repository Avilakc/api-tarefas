import { z } from "zod";

const titulo = z
  .string("O campo titulo é obrigatório")
  .trim()
  .min(1, "O campo titulo é obrigatório")
  .max(200, "Título muito longo");

export const tarefaSchema = z.object({ titulo }).strict();

export const tarefaUpdateSchema = z
  .object({
    titulo: titulo.optional(),
    concluida: z.boolean("O campo concluida deve ser booleano").optional(),
  })
  .strict()
  .refine((dados) => Object.keys(dados).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  });

export const idParamSchema = z.object({
  id: z.coerce.number("ID inválido").int("ID inválido").positive("ID inválido"),
});
