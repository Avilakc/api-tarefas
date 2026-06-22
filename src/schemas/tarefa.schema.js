import { z } from "zod";

export const tarefaSchema = z.object({
  titulo: z
    .string()
    .min(1, "O campo titulo é obrigatório")
    .max(200, "Título muito longo"),
});

export const tarefaUpdateSchema = z.object({
  titulo: z.string().min(1).max(200).optional(),
  concluida: z.boolean().optional(),
});
