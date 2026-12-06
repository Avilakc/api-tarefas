import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function autenticar(req, res, next) {
  const [esquema, token] = req.headers.authorization?.split(" ") ?? [];

  if (esquema !== "Bearer" || !token) {
    return res.status(401).json({ erro: "Token não fornecido" });
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    req.usuarioId = payload.id;
    next();
  } catch {
    return res.status(401).json({ erro: "Token inválido ou expirado" });
  }
}
