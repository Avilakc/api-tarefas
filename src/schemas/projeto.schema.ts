import { z } from "zod";

const nome = z
  .string("O campo nome é obrigatório")
  .trim()
  .min(1, "O campo nome é obrigatório")
  .max(100, "Nome muito longo");

const descricao = z
  .string("A descrição deve ser um texto")
  .trim()
  .max(500, "Descrição muito longa");

export const projetoSchema = z
  .object({ nome, descricao: descricao.optional() })
  .strict();

export const projetoUpdateSchema = z
  .object({
    nome: nome.optional(),
    // null remove a descrição
    descricao: descricao.nullable().optional(),
  })
  .strict()
  .refine((dados) => Object.keys(dados).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  });

export const idSchema = (rotulo: string) =>
  z.coerce
    .number(`${rotulo} inválido`)
    .int(`${rotulo} inválido`)
    .positive(`${rotulo} inválido`);

export const projetoParamsSchema = z.object({
  projetoId: idSchema("ID do projeto"),
});

export type ProjetoInput = z.output<typeof projetoSchema>;
export type ProjetoUpdate = z.output<typeof projetoUpdateSchema>;
export type ProjetoParams = z.output<typeof projetoParamsSchema>;
