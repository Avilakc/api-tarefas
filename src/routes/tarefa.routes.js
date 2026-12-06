import { Router } from "express";
import { autenticar } from "../middlewares/autenticar.js";
import { validar } from "../middlewares/validar.js";
import {
  idParamSchema,
  listarTarefasQuerySchema,
  tarefaSchema,
  tarefaUpdateSchema,
} from "../schemas/tarefa.schema.js";
import {
  listarTarefas,
  buscarTarefa,
  criarTarefa,
  atualizarTarefa,
  deletarTarefa,
} from "../controllers/tarefa.controller.js";

const router = Router();
const validarId = validar(idParamSchema, "params");

router.use("/tarefas", autenticar);

router.get("/tarefas", validar(listarTarefasQuerySchema, "query"), listarTarefas);
router.get("/tarefas/:id", validarId, buscarTarefa);
router.post("/tarefas", validar(tarefaSchema), criarTarefa);
router.put("/tarefas/:id", validarId, validar(tarefaUpdateSchema), atualizarTarefa);
router.delete("/tarefas/:id", validarId, deletarTarefa);

export default router;
