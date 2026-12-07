import { z } from "zod";
import { idSchema, projetoParamsSchema } from "./projeto.schema.js";

const titulo = z
  .string("O campo titulo é obrigatório")
  .trim()
  .min(1, "O campo titulo é obrigatório")
  .max(200, "Título muito longo");

/** null deixa a tarefa sem responsável */
const responsavelId = idSchema("ID do responsável").nullable();

export const tarefaSchema = z
  .object({ titulo, responsavelId: responsavelId.optional() })
  .strict();

export const tarefaUpdateSchema = z
  .object({
    titulo: titulo.optional(),
    concluida: z.boolean("O campo concluida deve ser booleano").optional(),
    responsavelId: responsavelId.optional(),
  })
  .strict()
  .refine((dados) => Object.keys(dados).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  });

export const tarefaParamsSchema = projetoParamsSchema.extend({
  tarefaId: idSchema("ID da tarefa"),
});

const paginacao = {
  status: z
    .enum(["todas", "pendentes", "concluidas"], "Status inválido")
    .default("todas"),
  pagina: z.coerce
    .number("Página inválida")
    .int("Página inválida")
    .positive("Página inválida")
    .default(1),
  // Sem limite, retorna todas
  limite: z.coerce
    .number("Limite inválido")
    .int("Limite inválido")
    .min(1, "Limite inválido")
    .max(100, "Limite máximo é 100")
    .optional(),
};

export const listarTarefasQuerySchema = z.object({
  ...paginacao,
  // "eu", "ninguem" ou o ID de um membro
  responsavel: z
    .string()
    .regex(/^(eu|ninguem|\d+)$/, "Responsável inválido")
    .optional(),
});

export const minhasTarefasQuerySchema = z.object(paginacao);

export type TarefaInput = z.output<typeof tarefaSchema>;
export type TarefaUpdate = z.output<typeof tarefaUpdateSchema>;
export type TarefaParams = z.output<typeof tarefaParamsSchema>;
export type ListarTarefasQuery = z.output<typeof listarTarefasQuerySchema>;
export type MinhasTarefasQuery = z.output<typeof minhasTarefasQuerySchema>;
