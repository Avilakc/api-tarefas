import { createHash, randomBytes } from "node:crypto";

/** Token aleatório de 256 bits, seguro para usar em URL */
export function gerarToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Hash do token para guardar no banco. SHA-256 basta (sem bcrypt): o token
 * já tem 256 bits de entropia, então não dá para adivinhar por força bruta,
 * e a busca precisa ser direta pelo hash.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
