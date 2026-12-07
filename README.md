# API Tarefas

[![CI](https://github.com/Avilakc/api-tarefas/actions/workflows/ci.yml/badge.svg)](https://github.com/Avilakc/api-tarefas/actions/workflows/ci.yml)

API REST para **tarefas colaborativas**: cada pessoa cria projetos, convida outras por link e define o que cada uma pode fazer (dono, editor ou leitor). As tarefas têm responsável, filtros e paginação.

- **Demo:** https://frontend-tarefas.vercel.app ([código do frontend](https://github.com/Avilakc/frontend-tarefas))
- **Documentação interativa (Swagger):** https://api-tarefas-omega.vercel.app/docs
- **Planejamento:** [quadro do projeto](https://github.com/users/Avilakc/projects/2) com as issues e os PRs de cada etapa

**Stack:** Node.js 24 · TypeScript (`strict`) · Express 5 · PostgreSQL (Neon) · Prisma · Zod · JWT · Vitest + Supertest · GitHub Actions · Vercel

## Funcionalidades

- Cadastro e login com JWT. Toda conta nasce com um projeto "Pessoal".
- **Projetos** com membros e três papéis, verificados em todas as rotas do projeto.
- **Convites por link** de uso único, com validade de 7 dias e revogação.
- **Transferência de posse**: o projeto sempre tem exatamente um dono.
- **Tarefas** com responsável (que precisa ser membro), filtro por status e por responsável, paginação e total no header `X-Total-Count`.
- **"Minhas tarefas"**: as tarefas atribuídas a mim em todos os projetos.
- Documentação OpenAPI gerada a partir dos mesmos schemas que validam as requisições.

## Permissões

| Ação | Leitor | Editor | Dono |
|---|:-:|:-:|:-:|
| Ver projeto, membros e tarefas | ✅ | ✅ | ✅ |
| Criar, editar e concluir tarefas | | ✅ | ✅ |
| Sair do projeto | ✅ | ✅ | transfere antes |
| Convidar, remover membros e mudar papéis | | | ✅ |
| Renomear, excluir e transferir o projeto | | | ✅ |

Quem não é membro recebe **404**: para essa pessoa, o projeto não existe. Membro sem o papel necessário recebe **403**.

## Modelo de dados

```mermaid
erDiagram
    Usuario ||--o{ Membro : participa
    Projeto ||--o{ Membro : tem
    Projeto ||--o{ Tarefa : contem
    Projeto ||--o{ Convite : gera
    Usuario |o--o{ Tarefa : "cria / é responsável"

    Usuario {
        int id PK
        string email UK
        string senha "hash bcrypt"
    }
    Projeto {
        int id PK
        string nome
        string descricao
    }
    Membro {
        int projetoId PK, FK
        int usuarioId PK, FK
        Papel papel "DONO | EDITOR | LEITOR"
    }
    Tarefa {
        int id PK
        string titulo
        boolean concluida
        int projetoId FK
        int responsavelId FK "opcional"
    }
    Convite {
        string tokenHash UK "SHA-256"
        Papel papel
        datetime expiraEm
        datetime usadoEm "uso único"
    }
```

## Decisões técnicas

**404 em vez de 403 para quem não participa.** Responder "proibido" confirmaria que o projeto existe. O middleware `exigirPapel` diferencia "não é membro" (404) de "é membro, mas sem permissão" (403), e cada rota declara só o papel mínimo:

```ts
router.patch("/projetos/:projetoId", noProjeto("DONO"), validar(projetoUpdateSchema), atualizarProjeto);
```

**Convite por link, não por email.** Adicionar alguém digitando o email revelaria quais emails têm conta. Pelo mesmo motivo, o cadastro responde com uma mensagem genérica para email repetido, e o login compara a senha com um hash falso quando o email não existe, para que o tempo de resposta não denuncie quais contas existem.

**O token do convite não fica no banco.** O link carrega um token aleatório de 256 bits; o banco guarda só o SHA-256 dele. Um vazamento do banco não expõe convites válidos. O SHA-256 basta aqui, sem bcrypt, porque a entropia do token já torna a força bruta inviável. O token também vai no corpo da requisição, e não na URL, para não aparecer em logs de acesso.

**Convite à prova de corrida.** O aceite marca o convite como usado com `UPDATE ... WHERE usadoEm IS NULL` dentro de uma transação. Se duas pessoas usarem o mesmo link ao mesmo tempo, o Postgres serializa as duas e só uma entra. Há um teste para isso.

**Migration que preserva dados.** Quando as tarefas passaram a pertencer a projetos, o SQL gerado pelo Prisma apagaria o vínculo com os usuários. A [migration](prisma/migrations/20261206230000_projetos_membros_convites/migration.sql) foi reescrita à mão: cria a estrutura nova, move as tarefas de cada usuário para um projeto "Pessoal" e só então remove a coluna antiga.

**Uma fonte de verdade para validação, tipos e documentação.** Os schemas Zod validam as requisições, geram os tipos TypeScript (`z.output`) e geram a especificação OpenAPI. Um teste compara as rotas registradas no Express com as documentadas, então rota nova sem documentação quebra o CI.

**Configuração validada na inicialização.** As variáveis de ambiente passam por um schema Zod; se faltar `DATABASE_URL` ou `JWT_SECRET`, a API não sobe, em vez de falhar na primeira requisição.

## Arquitetura

```
src/
├── app.ts            # monta o Express: helmet, CORS, rate limit, rotas e erros
├── server.ts         # app.listen (uso local; na Vercel o app vira função serverless)
├── config/env.ts     # variáveis de ambiente validadas com Zod
├── routes/           # rotas e o papel mínimo de cada uma
├── middlewares/      # autenticar (JWT), validar (Zod), exigirPapel, erros
├── controllers/      # regras de negócio e acesso ao banco
├── schemas/          # schemas Zod: validação + tipos
├── docs/             # especificação OpenAPI e página /docs
└── tests/            # testes de integração contra um Postgres real
```

Erros têm sempre o formato `{ "erro": "..." }` (ou uma lista de mensagens nos erros de validação). Rotas inexistentes e JSON malformado também respondem em JSON.

**Segurança:** helmet, CORS restrito ao frontend, rate limit (mais rígido em login e cadastro), JWT com algoritmo fixo (HS256) e expiração de 1 hora, senhas com bcrypt (até 72 caracteres, o limite do algoritmo), CSP própria na página de documentação com Swagger UI de versão fixa e SRI.

## Testes

São 90 testes, quase todos de integração: fazem requisições HTTP reais à API, que grava num PostgreSQL de verdade. Destaques:

- **Matrizes de permissão** com `it.each`: cada combinação de ação e papel aparece com nome próprio no relatório (`editar como LEITOR → 403`).
- Convites: uso único, expirado, revogado, já membro e aceite simultâneo.
- Isolamento: não dá para acessar tarefa de outro projeto trocando o ID na URL.
- Cobertura da documentação OpenAPI.

O **CI** (GitHub Actions) verifica os tipos, aplica as migrations num Postgres efêmero, roda os testes e audita as dependências a cada push e pull request.

## Como rodar

Pré-requisitos: Node.js 24 e um PostgreSQL.

```bash
npm install
cp .env.example .env      # preencha DATABASE_URL e JWT_SECRET
npx prisma migrate dev    # cria as tabelas
npm run dev               # http://localhost:3000 · documentação em /docs
```

| Variável       | Obrigatória | Descrição |
| -------------- | ----------- | --------- |
| `DATABASE_URL` | sim | URL de conexão do PostgreSQL |
| `JWT_SECRET`   | sim | Segredo para assinar os tokens |
| `CORS_ORIGIN`  | não | Origens permitidas, separadas por vírgula (padrão: `http://localhost:5173`) |
| `PORT`         | não | Porta HTTP (padrão: 3000) |

| Script | O que faz |
| ------ | --------- |
| `npm run dev` | API com recarga automática (tsx) |
| `npm test` | Testes (exige `.env.test`, veja abaixo) |
| `npm run typecheck` | Verifica os tipos |
| `npm run build` / `npm start` | Compila para `dist/` e roda o build |
| `npm run migrate:deploy` | Aplica as migrations pendentes |

**Testes:** como gravam no banco, eles exigem um banco **exclusivo**. Crie um `.env.test` com o `DATABASE_URL` dele, aplique as migrations (`DATABASE_URL=... npx prisma migrate deploy`) e rode `npm test`. Sem `.env.test`, os testes se recusam a rodar, para nunca tocar no banco de desenvolvimento ou de produção.

## Deploy

A API roda na **Vercel** como função serverless: a Vercel detecta o Express pelo `src/app.ts` e compila o TypeScript. O `vercel.json` fixa a região em São Paulo (`gru1`), perto do banco no Neon (`sa-east-1`). As variáveis de ambiente da tabela acima ficam no projeto da Vercel (o `DATABASE_URL` na versão *pooled* do Neon).

As migrations **não** rodam no deploy, para que um deploy de preview nunca altere o banco de produção. Elas são aplicadas à parte, com `npm run migrate:deploy`.

**Limitação conhecida:** o rate limit guarda os contadores em memória, então cada instância serverless tem os seus e os limites ficam aproximados. Para limites exatos, o próximo passo seria um store compartilhado (como o Redis da Upstash).
