-- Projetos colaborativos: tarefas deixam de pertencer direto ao usuário e
-- passam a pertencer a um projeto, com membros, papéis e convites.
--
-- Migration escrita à mão (a partir do `prisma migrate diff`) para preservar
-- os dados: cada usuário com tarefas ganha um projeto "Pessoal", do qual é
-- DONO, e as tarefas dele são movidas para lá antes de `usuarioId` sair.

-- 1. Novas estruturas
CREATE TYPE "Papel" AS ENUM ('DONO', 'EDITOR', 'LEITOR');

CREATE TABLE "Projeto" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Projeto_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Membro" (
    "projetoId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "papel" "Papel" NOT NULL,
    "entrouEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Membro_pkey" PRIMARY KEY ("projetoId","usuarioId")
);

CREATE TABLE "Convite" (
    "id" SERIAL NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "papel" "Papel" NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usadoEm" TIMESTAMP(3),
    "projetoId" INTEGER NOT NULL,
    "criadoPorId" INTEGER,
    "usadoPorId" INTEGER,

    CONSTRAINT "Convite_pkey" PRIMARY KEY ("id")
);

-- 2. Novas colunas em Tarefa, ainda opcionais
ALTER TABLE "Tarefa"
ADD COLUMN "projetoId" INTEGER,
ADD COLUMN "criadorId" INTEGER,
ADD COLUMN "responsavelId" INTEGER;

-- 3. Backfill: um projeto "Pessoal" por usuário que tem tarefas
DO $$
DECLARE
    dono RECORD;
    novo_projeto INTEGER;
BEGIN
    FOR dono IN SELECT DISTINCT "usuarioId" AS id FROM "Tarefa" ORDER BY 1 LOOP
        INSERT INTO "Projeto" ("nome", "atualizadoEm")
        VALUES ('Pessoal', CURRENT_TIMESTAMP)
        RETURNING "id" INTO novo_projeto;

        INSERT INTO "Membro" ("projetoId", "usuarioId", "papel")
        VALUES (novo_projeto, dono.id, 'DONO');

        UPDATE "Tarefa"
        SET "projetoId" = novo_projeto, "criadorId" = dono.id
        WHERE "usuarioId" = dono.id;
    END LOOP;
END $$;

-- 4. Agora toda tarefa tem projeto: projetoId vira obrigatório e usuarioId sai
ALTER TABLE "Tarefa" ALTER COLUMN "projetoId" SET NOT NULL;
ALTER TABLE "Tarefa" DROP CONSTRAINT "Tarefa_usuarioId_fkey";
DROP INDEX "Tarefa_usuarioId_idx";
ALTER TABLE "Tarefa" DROP COLUMN "usuarioId";

-- 5. Índices
CREATE INDEX "Membro_usuarioId_idx" ON "Membro"("usuarioId");
CREATE UNIQUE INDEX "Convite_tokenHash_key" ON "Convite"("tokenHash");
CREATE INDEX "Convite_projetoId_idx" ON "Convite"("projetoId");
CREATE INDEX "Tarefa_projetoId_idx" ON "Tarefa"("projetoId");
CREATE INDEX "Tarefa_responsavelId_idx" ON "Tarefa"("responsavelId");
CREATE INDEX "Tarefa_criadorId_idx" ON "Tarefa"("criadorId");

-- 6. Chaves estrangeiras
ALTER TABLE "Membro" ADD CONSTRAINT "Membro_projetoId_fkey" FOREIGN KEY ("projetoId") REFERENCES "Projeto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Membro" ADD CONSTRAINT "Membro_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Tarefa" ADD CONSTRAINT "Tarefa_projetoId_fkey" FOREIGN KEY ("projetoId") REFERENCES "Projeto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Tarefa" ADD CONSTRAINT "Tarefa_criadorId_fkey" FOREIGN KEY ("criadorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Tarefa" ADD CONSTRAINT "Tarefa_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Convite" ADD CONSTRAINT "Convite_projetoId_fkey" FOREIGN KEY ("projetoId") REFERENCES "Projeto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Convite" ADD CONSTRAINT "Convite_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Convite" ADD CONSTRAINT "Convite_usadoPorId_fkey" FOREIGN KEY ("usadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
