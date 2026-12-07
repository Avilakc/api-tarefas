import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../app.js";
import { servidor } from "./helpers.js";
import { especificacao } from "../docs/openapi.js";

interface Camada {
  route?: { path: string; methods: Record<string, boolean> };
  handle?: { stack?: Camada[] };
}

/** Lê as rotas registradas no Express, no formato "get /projetos/:projetoId" */
function rotasDoExpress(pilha: Camada[]): string[] {
  return pilha.flatMap((camada) => {
    if (camada.route) {
      const { path, methods } = camada.route;
      return Object.keys(methods).map((metodo) => `${metodo} ${path}`);
    }
    return camada.handle?.stack ? rotasDoExpress(camada.handle.stack) : [];
  });
}

const FORA_DA_DOCUMENTACAO = ["get /", "get /openapi.json", "get /docs", "get /docs/init.js"];

describe("Documentação OpenAPI", () => {
  it("Documenta exatamente as rotas que existem na API", () => {
    const pilha = (app as unknown as { router: { stack: Camada[] } }).router.stack;
    const implementadas = rotasDoExpress(pilha)
      .filter((rota) => !FORA_DA_DOCUMENTACAO.includes(rota))
      .sort();

    const documentadas = Object.entries(especificacao.paths ?? {})
      .flatMap(([caminho, operacoes]) =>
        Object.keys(operacoes ?? {}).map(
          (metodo) => `${metodo} ${caminho.replace(/\{(\w+)\}/g, ":$1")}`,
        ),
      )
      .sort();

    expect(documentadas).toEqual(implementadas);
  });

  it("Segue as regras de lint do padrão OpenAPI", () => {
    const operacoes = Object.values(especificacao.paths ?? {}).flatMap((caminho) =>
      Object.values(caminho ?? {}),
    ) as { operationId?: string; security?: unknown[] }[];
    const ids = operacoes.map((op) => op.operationId);

    expect(especificacao.servers?.length).toBeGreaterThan(0);
    expect(especificacao.info.license?.name).toBeTruthy();
    expect(especificacao.tags?.every((tag) => tag.description)).toBe(true);
    // Toda operação tem nome único e segurança explícita ([] = rota pública)
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    expect(operacoes.every((op) => Array.isArray(op.security))).toBe(true);
  });

  it("Serve a especificação em /openapi.json", async () => {
    const resposta = await request(servidor).get("/openapi.json");

    expect(resposta.status).toBe(200);
    expect(resposta.body.openapi).toBe("3.0.3");
  });

  it("Serve o Swagger UI em /docs com CSP própria e SRI", async () => {
    const resposta = await request(servidor).get("/docs");

    expect(resposta.status).toBe(200);
    expect(resposta.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(resposta.text).toMatch(/integrity="sha384-/);
  });
});
