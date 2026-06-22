import { Router } from "express";
import { criarUsuario } from "../controllers/usuario.controller.js";

const router = Router();

router.post("/usuarios", criarUsuario);

export default router;
