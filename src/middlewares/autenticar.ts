import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const autenticar: RequestHandler = (req, res, next) => {
  const [esquema, token] = req.headers.authorization?.split(" ") ?? [];

  if (esquema !== "Bearer" || !token) {
    res.status(401).json({ erro: "Token não fornecido" });
    return;
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (typeof payload === "string" || typeof payload.id !== "number") {
      throw new Error("Payload inválido");
    }

    req.usuarioId = payload.id;
    next();
  } catch {
    res.status(401).json({ erro: "Token inválido ou expirado" });
  }
};
