import { Router } from "express";
import { autenticar } from "../middlewares/autenticar.js";
import { validar } from "../middlewares/validar.js";
import { exigirPapel } from "../middlewares/exigirPapel.js";
import { projetoParamsSchema } from "../schemas/projeto.schema.js";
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
  alterarPapel,
  listarMembros,
  removerMembro,
  transferirPosse,
} from "../controllers/membro.controller.js";
import {
  aceitarConvite,
  consultarConvite,
  criarConvite,
  listarConvites,
  revogarConvite,
} from "../controllers/convite.controller.js";

const router = Router();

const projeto = validar(projetoParamsSchema, "params");
const membro = validar(membroParamsSchema, "params");
const convite = validar(conviteParamsSchema, "params");

router.use(["/projetos", "/convites"], autenticar);

// Membros
router.get("/projetos/:projetoId/membros", projeto, exigirPapel("LEITOR"), listarMembros);
router.patch(
  "/projetos/:projetoId/membros/:usuarioId",
  membro,
  exigirPapel("DONO"),
  validar(alterarPapelSchema),
  alterarPapel,
);
// LEITOR+ para permitir sair do projeto; remover outra pessoa exige DONO (no controller)
router.delete(
  "/projetos/:projetoId/membros/:usuarioId",
  membro,
  exigirPapel("LEITOR"),
  removerMembro,
);
router.post(
  "/projetos/:projetoId/transferir",
  projeto,
  exigirPapel("DONO"),
  validar(transferirSchema),
  transferirPosse,
);

// Convites do projeto (só o dono)
router.get("/projetos/:projetoId/convites", projeto, exigirPapel("DONO"), listarConvites);
router.post(
  "/projetos/:projetoId/convites",
  projeto,
  exigirPapel("DONO"),
  validar(criarConviteSchema),
  criarConvite,
);
router.delete(
  "/projetos/:projetoId/convites/:conviteId",
  convite,
  exigirPapel("DONO"),
  revogarConvite,
);

// Quem recebeu o link
router.post("/convites/consultar", validar(tokenSchema), consultarConvite);
router.post("/convites/aceitar", validar(tokenSchema), aceitarConvite);

export default router;
