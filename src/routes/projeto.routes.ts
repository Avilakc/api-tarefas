import { Router } from "express";
import type { Papel } from "@prisma/client";
import { autenticar } from "../middlewares/autenticar.js";
import { validar } from "../middlewares/validar.js";
import { exigirPapel } from "../middlewares/exigirPapel.js";
import {
  projetoParamsSchema,
  projetoSchema,
  projetoUpdateSchema,
} from "../schemas/projeto.schema.js";
import {
  listarProjetos,
  criarProjeto,
  buscarProjeto,
  atualizarProjeto,
  deletarProjeto,
} from "../controllers/projeto.controller.js";

const router = Router();

/** Valida o :projetoId e exige o papel mínimo no projeto */
const noProjeto = (papel: Papel) => [
  validar(projetoParamsSchema, "params"),
  exigirPapel(papel),
];

router.use("/projetos", autenticar);

router.get("/projetos", listarProjetos);
router.post("/projetos", validar(projetoSchema), criarProjeto);

router.get("/projetos/:projetoId", noProjeto("LEITOR"), buscarProjeto);
router.patch(
  "/projetos/:projetoId",
  noProjeto("DONO"),
  validar(projetoUpdateSchema),
  atualizarProjeto,
);
router.delete("/projetos/:projetoId", noProjeto("DONO"), deletarProjeto);

export default router;
