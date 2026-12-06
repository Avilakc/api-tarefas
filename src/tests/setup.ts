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
  await prisma.usuario.deleteMany({ where: { email: { endsWith: "@teste.com" } } });
  await prisma.$disconnect();
});
