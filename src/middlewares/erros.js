export function rotaNaoEncontrada(req, res) {
  res.status(404).json({ erro: "Rota não encontrada" });
}

// eslint-disable-next-line no-unused-vars
export function tratarErros(err, req, res, next) {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ erro: "JSON inválido" });
  }

  if (err.code === "P2025") {
    return res.status(404).json({ erro: "Recurso não encontrado" });
  }

  console.error(err);
  res.status(500).json({ erro: "Erro interno do servidor" });
}
