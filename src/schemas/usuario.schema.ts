import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Email inválido"));

export const usuarioSchema = z.object({
  nome: z.string().trim().min(2, "Nome deve ter no mínimo 2 caracteres").max(100, "Nome muito longo"),
  email,
  // bcrypt ignora tudo além de 72 bytes
  senha: z
    .string()
    .min(6, "Senha deve ter no mínimo 6 caracteres")
    .max(72, "Senha deve ter no máximo 72 caracteres"),
});

export const loginSchema = z.object({
  email,
  senha: z.string().min(1, "Senha é obrigatória").max(72, "Senha inválida"),
});

export type UsuarioInput = z.output<typeof usuarioSchema>;
export type LoginInput = z.output<typeof loginSchema>;
