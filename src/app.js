import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import usuarioRoutes from "./routes/usuario.routes.js";
import authRoutes from "./routes/auth.routes.js";
import tarefaRoutes from "./routes/tarefa.routes.js";

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173", // endereço do Vite em desenvolvimento
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100,
  message: { erro: "Muitas requisições, tente novamente em 15 minutos" },
});

app.use(limiter);

app.use(express.json());

app.get("/", (req, res) => {
  res.json({ status: "API rodando" });
});

app.use(usuarioRoutes);
app.use(authRoutes);
app.use(tarefaRoutes);

export default app;
