import { Router } from "express";
import { validar } from "../middlewares/validar.js";
import { loginSchema } from "../schemas/usuario.schema.js";
import { login } from "../controllers/auth.controller.js";

const router = Router();

router.post("/login", validar(loginSchema), login);

export default router;
