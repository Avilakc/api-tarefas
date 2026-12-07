import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import "./types/express.js";
import { env } from "./config/env.js";
import { autenticar } from "./middlewares/autenticar.js";
import { rotaNaoEncontrada, tratarErros } from "./middlewares/erros.js";
import usuarioRoutes from "./routes/usuario.routes.js";
import authRoutes from "./routes/auth.routes.js";
import tarefaRoutes from "./routes/tarefa.routes.js";
import projetoRoutes from "./routes/projeto.routes.js";
import membroRoutes from "./routes/membro.routes.js";
import docsRoutes from "./docs/docs.routes.js";

const app = express();

// Em produção a API fica atrás de um proxy (Vercel): sem isso o rate limit
// vê o IP do proxy e todos os usuários dividem o mesmo limite.
app.set("trust proxy", 1);

app.use(helmet());

app.use(
  cors({
    origin: env.CORS_ORIGINS,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["X-Total-Count"],
  }),
);

const pularEmTestes = () => env.NODE_ENV === "test";

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 100,
  skip: pularEmTestes,
  message: { erro: "Muitas requisições, tente novamente em 15 minutos" },
});

const limiterAuth = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skip: pularEmTestes,
  message: { erro: "Muitas tentativas, tente novamente em 15 minutos" },
});

app.use(limiter);
app.use("/login", limiterAuth);
app.use("/usuarios", limiterAuth);

app.use(express.json());

app.get("/", (req, res) => {
  res.json({ status: "API rodando", docs: "/docs" });
});

app.use(docsRoutes);
app.use(usuarioRoutes);
app.use(authRoutes);
// Daqui em diante tudo exige login (cadastro e login ficam acima)
app.use(["/projetos", "/tarefas", "/convites"], autenticar);

app.use(tarefaRoutes);
app.use(projetoRoutes);
app.use(membroRoutes);

app.use(rotaNaoEncontrada);
app.use(tratarErros);

export default app;
