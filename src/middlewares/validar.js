export function validar(schema, origem = "body") {
  return (req, res, next) => {
    const resultado = schema.safeParse(req[origem]);

    if (!resultado.success) {
      const erros = resultado.error.issues.map((issue) => issue.message);
      return res.status(400).json({ erro: erros });
    }

    req.validado = { ...req.validado, [origem]: resultado.data };
    next();
  };
}
