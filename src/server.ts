import { env } from "./config/env.js";
import app from "./app.js";
import { prisma } from "./lib/prisma.js";

// Usado só localmente: na Vercel o app.ts é importado direto como função
const server = app.listen(env.PORT, () => {
  console.log(`Servidor rodando em http://localhost:${env.PORT}`);
});

function encerrar(sinal: NodeJS.Signals) {
  console.log(`${sinal} recebido, encerrando...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGTERM", encerrar);
process.on("SIGINT", encerrar);
