import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
  type RouteConfig,
} from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { loginSchema, usuarioSchema } from "../schemas/usuario.schema.js";
import {
  projetoParamsSchema,
  projetoSchema,
  projetoUpdateSchema,
} from "../schemas/projeto.schema.js";
import {
  alterarPapelSchema,
  membroParamsSchema,
  transferirSchema,
} from "../schemas/membro.schema.js";
import {
  conviteParamsSchema,
  criarConviteSchema,
  tokenSchema,
} from "../schemas/convite.schema.js";
import {
  listarTarefasQuerySchema,
  minhasTarefasQuerySchema,
  tarefaParamsSchema,
  tarefaSchema,
  tarefaUpdateSchema,
} from "../schemas/tarefa.schema.js";

// A documentação usa os mesmos schemas Zod que validam as requisições,
// então não tem como a especificação e o código divergirem.
extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

const bearer = registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
  description: "Token obtido em POST /login (válido por 1 hora)",
});

// ---------- Schemas das respostas ----------

const Papel = registry.register(
  "Papel",
  z.enum(["DONO", "EDITOR", "LEITOR"]).openapi({
    description: "LEITOR < EDITOR < DONO; cada papel inclui os anteriores",
  }),
);

const Erro = registry.register(
  "Erro",
  z.object({
    erro: z.union([z.string(), z.array(z.string())]).openapi({
      description: "Mensagem, ou lista de mensagens de validação",
    }),
  }),
);

const Usuario = registry.register(
  "Usuario",
  z.object({ id: z.number(), nome: z.string(), email: z.string() }),
);

const Projeto = registry.register(
  "Projeto",
  z.object({
    id: z.number(),
    nome: z.string(),
    descricao: z.string().nullable(),
    criadoEm: z.iso.datetime(),
    atualizadoEm: z.iso.datetime(),
    meuPapel: Papel,
    totalTarefas: z.number(),
    totalMembros: z.number(),
  }),
);

const Membro = registry.register(
  "Membro",
  z.object({
    usuarioId: z.number(),
    nome: z.string(),
    email: z.string(),
    papel: Papel,
    entrouEm: z.iso.datetime(),
  }),
);

const Tarefa = registry.register(
  "Tarefa",
  z.object({
    id: z.number(),
    titulo: z.string(),
    concluida: z.boolean(),
    criadaEm: z.iso.datetime(),
    atualizadaEm: z.iso.datetime(),
    projetoId: z.number(),
    criadorId: z.number().nullable(),
    responsavelId: z.number().nullable(),
    responsavel: z.object({ id: z.number(), nome: z.string() }).nullable(),
  }),
);

const TarefaComProjeto = registry.register(
  "TarefaComProjeto",
  Tarefa.extend({ projeto: z.object({ id: z.number(), nome: z.string() }) }),
);

const ConviteCriado = registry.register(
  "ConviteCriado",
  z.object({
    id: z.number(),
    token: z.string().openapi({
      description: "Aparece só nesta resposta; o banco guarda apenas o hash",
    }),
    papel: Papel,
    expiraEm: z.iso.datetime(),
  }),
);

const ConvitePendente = registry.register(
  "ConvitePendente",
  z.object({
    id: z.number(),
    papel: Papel,
    expiraEm: z.iso.datetime(),
    criadoEm: z.iso.datetime(),
  }),
);

// ---------- Helpers ----------

const json = (schema: z.ZodType, description: string) => ({
  description,
  content: { "application/json": { schema } },
});
const corpo = (schema: z.ZodType) => ({
  body: { content: { "application/json": { schema } } },
});
const semConteudo = { description: "Sucesso, sem conteúdo" };
const totalHeader = {
  "X-Total-Count": {
    description: "Total de itens com os filtros aplicados (sem paginação)",
    schema: { type: "integer" as const },
  },
};

const erros = {
  400: json(Erro, "Dados inválidos"),
  401: json(Erro, "Token ausente, inválido ou expirado"),
  403: json(Erro, "Membro sem o papel necessário"),
  404: json(Erro, "Não encontrado (ou o usuário não é membro do projeto)"),
  409: json(Erro, "Conflito com o estado atual"),
} as const;

type CodigoErro = keyof typeof erros;
const comErros = (...codigos: CodigoErro[]) =>
  Object.fromEntries(codigos.map((c) => [c, erros[c]]));

/** Rota autenticada */
function rota(config: Omit<RouteConfig, "security">) {
  registry.registerPath({ ...config, security: [{ [bearer.name]: [] }] });
}

// ---------- Autenticação ----------

registry.registerPath({
  method: "post",
  path: "/usuarios",
  tags: ["Autenticação"],
  operationId: "criarUsuario",
  summary: "Cadastra um usuário",
  security: [], // rota pública
  description:
    'A conta já nasce com um projeto "Pessoal". Email repetido devolve a mesma mensagem genérica de qualquer erro, para não revelar quais emails têm conta.',
  request: corpo(usuarioSchema),
  responses: { 201: json(Usuario, "Usuário criado"), ...comErros(400) },
});

registry.registerPath({
  method: "post",
  path: "/login",
  tags: ["Autenticação"],
  operationId: "login",
  summary: "Faz login e devolve um JWT",
  security: [], // rota pública
  request: corpo(loginSchema),
  responses: {
    200: json(z.object({ token: z.string() }), "Login feito"),
    ...comErros(400),
    401: json(Erro, "Email ou senha inválidos"),
  },
});

// ---------- Projetos ----------

const P = "/projetos/{projetoId}";

rota({
  method: "get",
  path: "/projetos",
  tags: ["Projetos"],
  operationId: "listarProjetos",
  summary: "Lista os projetos de que o usuário é membro",
  responses: { 200: json(z.array(Projeto), "Projetos"), ...comErros(401) },
});

rota({
  method: "post",
  path: "/projetos",
  tags: ["Projetos"],
  operationId: "criarProjeto",
  summary: "Cria um projeto (quem cria vira DONO)",
  request: corpo(projetoSchema),
  responses: { 201: json(Projeto, "Projeto criado"), ...comErros(400, 401) },
});

rota({
  method: "get",
  path: P,
  tags: ["Projetos"],
  operationId: "buscarProjeto",
  summary: "Detalhes do projeto · LEITOR+",
  request: { params: projetoParamsSchema },
  responses: { 200: json(Projeto, "Projeto"), ...comErros(400, 401, 404) },
});

rota({
  method: "patch",
  path: P,
  tags: ["Projetos"],
  operationId: "atualizarProjeto",
  summary: "Atualiza o projeto · DONO",
  description: "`descricao: null` remove a descrição.",
  request: { params: projetoParamsSchema, ...corpo(projetoUpdateSchema) },
  responses: {
    200: json(Projeto, "Projeto atualizado"),
    ...comErros(400, 401, 403, 404),
  },
});

rota({
  method: "delete",
  path: P,
  tags: ["Projetos"],
  operationId: "deletarProjeto",
  summary: "Exclui o projeto com membros, tarefas e convites · DONO",
  request: { params: projetoParamsSchema },
  responses: { 204: semConteudo, ...comErros(400, 401, 403, 404) },
});

// ---------- Membros ----------

rota({
  method: "get",
  path: `${P}/membros`,
  tags: ["Membros"],
  operationId: "listarMembros",
  summary: "Lista os membros (dono primeiro) · LEITOR+",
  request: { params: projetoParamsSchema },
  responses: { 200: json(z.array(Membro), "Membros"), ...comErros(400, 401, 404) },
});

rota({
  method: "patch",
  path: `${P}/membros/{usuarioId}`,
  tags: ["Membros"],
  operationId: "alterarPapel",
  summary: "Muda o papel de um membro · DONO",
  description: "Só EDITOR ou LEITOR: a posse muda por transferência.",
  request: { params: membroParamsSchema, ...corpo(alterarPapelSchema) },
  responses: {
    200: { description: "Papel alterado" },
    ...comErros(400, 401, 403, 404, 409),
  },
});

rota({
  method: "delete",
  path: `${P}/membros/{usuarioId}`,
  tags: ["Membros"],
  operationId: "removerMembro",
  summary: "Remove um membro (DONO) ou sai do projeto (o próprio membro)",
  description:
    "O DONO não pode sair sem transferir a posse (409). Quem sai deixa de ser responsável pelas tarefas do projeto.",
  request: { params: membroParamsSchema },
  responses: { 204: semConteudo, ...comErros(400, 401, 403, 404, 409) },
});

rota({
  method: "post",
  path: `${P}/transferir`,
  tags: ["Membros"],
  operationId: "transferirPosse",
  summary: "Transfere a posse para outro membro · DONO",
  description: "O novo dono assume e o antigo continua como EDITOR.",
  request: { params: projetoParamsSchema, ...corpo(transferirSchema) },
  responses: { 204: semConteudo, ...comErros(400, 401, 403, 404, 409) },
});

// ---------- Convites ----------

rota({
  method: "post",
  path: `${P}/convites`,
  tags: ["Convites"],
  operationId: "criarConvite",
  summary: "Gera um link de convite de uso único (7 dias) · DONO",
  request: { params: projetoParamsSchema, ...corpo(criarConviteSchema) },
  responses: {
    201: json(ConviteCriado, "Convite criado"),
    ...comErros(400, 401, 403, 404),
  },
});

rota({
  method: "get",
  path: `${P}/convites`,
  tags: ["Convites"],
  operationId: "listarConvites",
  summary: "Lista os convites pendentes · DONO",
  request: { params: projetoParamsSchema },
  responses: {
    200: json(z.array(ConvitePendente), "Convites pendentes"),
    ...comErros(400, 401, 403, 404),
  },
});

rota({
  method: "delete",
  path: `${P}/convites/{conviteId}`,
  tags: ["Convites"],
  operationId: "revogarConvite",
  summary: "Revoga um convite · DONO",
  request: { params: conviteParamsSchema },
  responses: { 204: semConteudo, ...comErros(400, 401, 403, 404) },
});

rota({
  method: "post",
  path: "/convites/consultar",
  tags: ["Convites"],
  operationId: "consultarConvite",
  summary: "Mostra para qual projeto e papel o convite leva",
  description: "O token vai no corpo, não na URL, para não ficar em logs de acesso.",
  request: corpo(tokenSchema),
  responses: {
    200: json(
      z.object({
        projeto: z.object({ id: z.number(), nome: z.string() }),
        papel: Papel,
        expiraEm: z.iso.datetime(),
        jaMembro: z.boolean(),
      }),
      "Dados do convite",
    ),
    ...comErros(400, 401),
    404: json(Erro, "Convite inválido, usado, revogado ou expirado"),
  },
});

rota({
  method: "post",
  path: "/convites/aceitar",
  tags: ["Convites"],
  operationId: "aceitarConvite",
  summary: "Aceita o convite e entra no projeto",
  request: corpo(tokenSchema),
  responses: {
    201: json(z.object({ projetoId: z.number(), papel: Papel }), "Agora é membro"),
    ...comErros(400, 401),
    404: json(Erro, "Convite inválido, usado, revogado ou expirado"),
    409: json(Erro, "Já é membro (o convite não é consumido)"),
  },
});

// ---------- Tarefas ----------

rota({
  method: "get",
  path: "/tarefas",
  tags: ["Tarefas"],
  operationId: "minhasTarefas",
  summary: "Minhas tarefas: atribuídas a mim em todos os projetos",
  request: { query: minhasTarefasQuerySchema },
  responses: {
    200: { ...json(z.array(TarefaComProjeto), "Tarefas"), headers: totalHeader },
    ...comErros(400, 401),
  },
});

rota({
  method: "get",
  path: `${P}/tarefas`,
  tags: ["Tarefas"],
  operationId: "listarTarefas",
  summary: "Lista as tarefas do projeto · LEITOR+",
  description: "`responsavel` aceita `eu`, `ninguem` ou o ID de um membro.",
  request: { params: projetoParamsSchema, query: listarTarefasQuerySchema },
  responses: {
    200: { ...json(z.array(Tarefa), "Tarefas"), headers: totalHeader },
    ...comErros(400, 401, 404),
  },
});

rota({
  method: "post",
  path: `${P}/tarefas`,
  tags: ["Tarefas"],
  operationId: "criarTarefa",
  summary: "Cria uma tarefa · EDITOR+",
  description: "O responsável, se informado, precisa ser membro do projeto.",
  request: { params: projetoParamsSchema, ...corpo(tarefaSchema) },
  responses: { 201: json(Tarefa, "Tarefa criada"), ...comErros(400, 401, 403, 404) },
});

rota({
  method: "get",
  path: `${P}/tarefas/{tarefaId}`,
  tags: ["Tarefas"],
  operationId: "buscarTarefa",
  summary: "Detalhes da tarefa · LEITOR+",
  request: { params: tarefaParamsSchema },
  responses: { 200: json(Tarefa, "Tarefa"), ...comErros(400, 401, 404) },
});

rota({
  method: "patch",
  path: `${P}/tarefas/{tarefaId}`,
  tags: ["Tarefas"],
  operationId: "atualizarTarefa",
  summary: "Atualiza a tarefa · EDITOR+",
  description: "`responsavelId: null` remove o responsável.",
  request: { params: tarefaParamsSchema, ...corpo(tarefaUpdateSchema) },
  responses: {
    200: json(Tarefa, "Tarefa atualizada"),
    ...comErros(400, 401, 403, 404),
  },
});

rota({
  method: "delete",
  path: `${P}/tarefas/{tarefaId}`,
  tags: ["Tarefas"],
  operationId: "deletarTarefa",
  summary: "Exclui a tarefa · EDITOR+",
  request: { params: tarefaParamsSchema },
  responses: { 204: semConteudo, ...comErros(400, 401, 403, 404) },
});

// ---------- Documento ----------

export const especificacao = new OpenApiGeneratorV3(
  registry.definitions,
).generateDocument({
  openapi: "3.0.3",
  // Relativo: vale para a API local e para a de produção
  servers: [{ url: "/", description: "Esta API" }],
  info: {
    title: "API Tarefas",
    version: "2.0.0",
    license: { name: "ISC", url: "https://opensource.org/license/isc-license-txt" },
    description:
      "Tarefas colaborativas em projetos, com membros, papéis (DONO, EDITOR, LEITOR) e convites por link.\n\n" +
      "**Como testar:** cadastre-se em `POST /usuarios`, faça login em `POST /login`, " +
      "clique em **Authorize** e cole o token.\n\n" +
      "Quem não é membro de um projeto recebe **404** (o projeto não existe para ele); " +
      "membro sem o papel necessário recebe **403**.",
  },
  tags: [
    { name: "Autenticação", description: "Cadastro e login (rotas públicas)" },
    { name: "Projetos", description: "Projetos de que o usuário participa" },
    { name: "Membros", description: "Quem participa de cada projeto e com qual papel" },
    { name: "Convites", description: "Links de uso único para entrar num projeto" },
    { name: "Tarefas", description: "Tarefas dos projetos e as atribuídas a mim" },
  ],
});
