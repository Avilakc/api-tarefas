// Campos que os middlewares adicionam ao Request do Express.
// Arquivo .ts (não .d.ts) importado em app.ts para que qualquer compilação
// que parta do app (como o build da Vercel) enxergue estes tipos.
declare global {
  namespace Express {
    interface Request {
      /** Preenchido por `autenticar` a partir do token JWT */
      usuarioId: number;
      /** Dados já validados (e convertidos) por `validar` */
      validado: Partial<Record<"body" | "query" | "params", unknown>>;
    }
  }
}

export {};
