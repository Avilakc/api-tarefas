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

export const listarTarefasQuerySchema = z.object({
  status: z
    .enum(["todas", "pendentes", "concluidas"], "Status inválido")
    .default("todas"),
  pagina: z.coerce.number("Página inválida").int("Página inválida").positive("Página inválida").default(1),
  // Sem limite, retorna todas (compatível com clientes antigos)
  limite: z.coerce
    .number("Limite inválido")
    .int("Limite inválido")
    .min(1, "Limite inválido")
    .max(100, "Limite máximo é 100")
    .optional(),
});

export type TarefaInput = z.output<typeof tarefaSchema>;
export type TarefaUpdate = z.output<typeof tarefaUpdateSchema>;
export type IdParam = z.output<typeof idParamSchema>;
export type ListarTarefasQuery = z.output<typeof listarTarefasQuerySchema>;
