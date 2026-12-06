import { Router } from "express";
import { validar } from "../middlewares/validar.js";
import { usuarioSchema } from "../schemas/usuario.schema.js";
import { criarUsuario } from "../controllers/usuario.controller.js";

const router = Router();

router.post("/usuarios", validar(usuarioSchema), criarUsuario);

export default router;
