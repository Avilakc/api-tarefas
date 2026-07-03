import express from "express";
import usuarioRoutes from "./routes/usuario.routes.js";
import authRoutes from "./routes/auth.routes.js";
import tarefaRoutes from "./routes/tarefa.routes.js";

const app = express();

app.use(express.json());

app.get("/", (req, res) => {
  res.json({ status: "API rodando" });
});

app.use(usuarioRoutes);
app.use(authRoutes);
app.use(tarefaRoutes);

export default app;
