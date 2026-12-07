import { Router } from "express";
import { especificacao } from "./openapi.js";

// Swagger UI carregado do jsDelivr com versão fixa e hash de integridade
// (SRI): se o arquivo da CDN for alterado, o navegador se recusa a rodar.
// Servir os arquivos pelo pacote swagger-ui-express dependeria de leituras
// de disco que o bundle da função na Vercel não inclui.
const CDN = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.36.0";
const SRI = {
  css: "sha384-z/AtSaOHGn5MJ5auAHXUypohywlIWLBZo1jeGmhdpVIbCnFhxAH92cwdV41oyINc",
  js: "sha384-fUpRgC19yPykTqzdrUbdAg8NTiu16NEKf9U12J+IJWCg8/1mEI8f2+PEIz60Wyd+",
};

// CSP só desta página: libera a CDN e as imagens inline do Swagger UI.
// O script de inicialização vem de /docs/init.js, sem precisar de 'unsafe-inline'.
// A barra final importa: sem ela, o CSP autoriza só um arquivo com
// exatamente esse caminho, e não os arquivos dentro da pasta.
const CSP = [
  "default-src 'none'",
  `script-src 'self' ${CDN}/`,
  `style-src ${CDN}/`,
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

const HTML = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>API Tarefas · Documentação</title>
    <link rel="stylesheet" href="${CDN}/swagger-ui.css" integrity="${SRI.css}" crossorigin="anonymous" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="${CDN}/swagger-ui-bundle.js" integrity="${SRI.js}" crossorigin="anonymous"></script>
    <script src="/docs/init.js"></script>
  </body>
</html>`;

const INIT = `window.ui = SwaggerUIBundle({
  url: "/openapi.json",
  dom_id: "#swagger-ui",
  persistAuthorization: true,
  tryItOutEnabled: true,
});`;

const router = Router();

router.get("/openapi.json", (req, res) => {
  res.json(especificacao);
});

router.get("/docs", (req, res) => {
  res.set("Content-Security-Policy", CSP).type("html").send(HTML);
});

router.get("/docs/init.js", (req, res) => {
  res.type("js").send(INIT);
});

export default router;
