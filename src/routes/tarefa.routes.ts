import { Router } from "express";
import { validar } from "../middlewares/validar.js";
import { exigirPapel } from "../middlewares/exigirPapel.js";
import { projetoParamsSchema } from "../schemas/projeto.schema.js";
import {
  listarTarefasQuerySchema,
  minhasTarefasQuerySchema,
  tarefaParamsSchema,
  tarefaSchema,
  tarefaUpdateSchema,
} from "../schemas/tarefa.schema.js";
import {
  listarTarefas,
  buscarTarefa,
  criarTarefa,
  atualizarTarefa,
  deletarTarefa,
  minhasTarefas,
} from "../controllers/tarefa.controller.js";

const router = Router();

const projeto = validar(projetoParamsSchema, "params");
const tarefa = validar(tarefaParamsSchema, "params");


// "Minhas tarefas": atribuídas a mim em todos os projetos
router.get("/tarefas", validar(minhasTarefasQuerySchema, "query"), minhasTarefas);

// Ler: qualquer membro. Criar, editar e apagar: EDITOR ou DONO
router.get(
  "/projetos/:projetoId/tarefas",
  projeto,
  exigirPapel("LEITOR"),
  validar(listarTarefasQuerySchema, "query"),
  listarTarefas,
);
router.get("/projetos/:projetoId/tarefas/:tarefaId", tarefa, exigirPapel("LEITOR"), buscarTarefa);
router.post(
  "/projetos/:projetoId/tarefas",
  projeto,
  exigirPapel("EDITOR"),
  validar(tarefaSchema),
  criarTarefa,
);
router.patch(
  "/projetos/:projetoId/tarefas/:tarefaId",
  tarefa,
  exigirPapel("EDITOR"),
  validar(tarefaUpdateSchema),
  atualizarTarefa,
);
router.delete(
  "/projetos/:projetoId/tarefas/:tarefaId",
  tarefa,
  exigirPapel("EDITOR"),
  deletarTarefa,
);

export default router;
