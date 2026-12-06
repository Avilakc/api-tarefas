# api-tarefas

API REST de lista de tarefas com cadastro, login via JWT e tarefas isoladas por usuário.

**Stack:** Node.js, Express 5, Prisma (PostgreSQL), Zod, bcrypt, helmet, express-rate-limit. Testes com Vitest + Supertest.

## Como rodar

```bash
npm install
cp .env.example .env      # preencha DATABASE_URL e JWT_SECRET
npx prisma migrate dev    # cria as tabelas
npm run dev               # http://localhost:3000
```

### Variáveis de ambiente

| Variável       | Obrigatória | Descrição                                              |
| -------------- | ----------- | ------------------------------------------------------ |
| `DATABASE_URL` | sim         | URL de conexão do PostgreSQL                           |
| `JWT_SECRET`   | sim         | Segredo para assinar os tokens                         |
| `CORS_ORIGIN`  | não         | Origens permitidas, separadas por vírgula (padrão: `http://localhost:5173`) |
| `PORT`         | não         | Porta HTTP (padrão: 3000)                              |

A aplicação não sobe se alguma variável obrigatória estiver faltando.

## Testes

Os testes gravam no banco, então usam um banco **exclusivo**: crie um `.env.test` com o `DATABASE_URL` dele, aplique as migrations (`DATABASE_URL=... npx prisma migrate deploy`) e rode:

```bash
npm test
```

Sem `.env.test` os testes se recusam a rodar, para não tocar no banco de desenvolvimento ou produção. Os usuários criados (`@teste.com`) são apagados ao final.

O CI (`.github/workflows/ci.yml`) roda os testes num Postgres efêmero e faz `npm audit` a cada push e pull request.

## Endpoints

| Método | Rota            | Auth | Descrição                          |
| ------ | --------------- | ---- | ---------------------------------- |
| GET    | `/`             | —    | Health check                       |
| POST   | `/usuarios`     | —    | Cadastro `{ nome, email, senha }`  |
| POST   | `/login`        | —    | Login `{ email, senha }` → `{ token }` |
| GET    | `/tarefas`      | JWT  | Lista as tarefas do usuário (ver filtros abaixo) |
| GET    | `/tarefas/:id`  | JWT  | Busca uma tarefa                   |
| POST   | `/tarefas`      | JWT  | Cria `{ titulo }`                  |
| PUT    | `/tarefas/:id`  | JWT  | Atualiza `{ titulo?, concluida? }` |
| DELETE | `/tarefas/:id`  | JWT  | Remove                             |

`GET /tarefas` aceita `status` (`todas`, `pendentes`, `concluidas`), `pagina` (a partir de 1) e `limite` (1–100). Sem `limite`, retorna todas. O total de tarefas do filtro vem no header `X-Total-Count`.

Rotas autenticadas esperam o header `Authorization: Bearer <token>`. Erros vêm como `{ "erro": "..." }` (ou lista de mensagens em erros de validação).

## Deploy (Railway)

- Defina `DATABASE_URL`, `JWT_SECRET` e `CORS_ORIGIN` (URL do frontend).
- Aplique as migrations com `npm run migrate:deploy` antes de iniciar a nova versão.
