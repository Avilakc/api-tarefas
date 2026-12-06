import { existsSync } from "node:fs";
import dotenv from "dotenv";
import { afterAll } from "vitest";

// Os testes gravam no banco: exigir um banco próprio evita sujar
// (ou apagar dados de) o banco de desenvolvimento/produção.
if (!existsSync(".env.test")) {
  throw new Error(
    "Crie um arquivo .env.test com DATABASE_URL de um banco exclusivo para testes (veja .env.example).",
  );
}
dotenv.config({ path: ".env.test", override: true, quiet: true });

const { prisma } = await import("../lib/prisma.js");

afterAll(async () => {
  const deTeste = { email: { endsWith: "@teste.com" } };
  // Projetos não somem junto com os usuários: apaga antes os que só têm
  // membros de teste (as tarefas e convites vão junto, em cascata)
  await prisma.projeto.deleteMany({
    where: { membros: { every: { usuario: deTeste } } },
  });
  await prisma.usuario.deleteMany({ where: deTeste });
  await prisma.$disconnect();
});
