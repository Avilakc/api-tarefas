import { Router } from "express";
import { autenticar } from "../middlewares/autenticar.js";
import {
  listarTarefas,
  buscarTarefa,
  criarTarefa,
  atualizarTarefa,
  deletarTarefa,
} from "../controllers/tarefa.controller.js";

const router = Router();

router.get("/tarefas", autenticar, listarTarefas);
router.get("/tarefas/:id", autenticar, buscarTarefa);
router.post("/tarefas", autenticar, criarTarefa);
router.put("/tarefas/:id", autenticar, atualizarTarefa);
router.delete("/tarefas/:id", autenticar, deletarTarefa);

export default router;
