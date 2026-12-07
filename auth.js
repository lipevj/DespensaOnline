// PIN da casa: definido na Vercel na variável APP_PIN.
// Quem acerta o PIN recebe um "crachá" (token) que fica salvo no celular.
// Se você trocar o PIN, todos os celulares precisam entrar de novo.
import crypto from "crypto";

const segredo = () => `${process.env.APP_PIN || ""}|${process.env.DATABASE_URL || process.env.POSTGRES_URL || ""}`;

export const pinConfigurado = () => !!process.env.APP_PIN;

export function gerarToken() {
  return crypto.createHmac("sha256", segredo()).update("despensa-v2").digest("hex");
}

export function pinCorreto(pin) {
  const a = Buffer.from(String(pin || ""));
  const b = Buffer.from(String(process.env.APP_PIN || ""));
  return a.length === b.length && b.length > 0 && crypto.timingSafeEqual(a, b);
}

export function autorizado(req) {
  if (!pinConfigurado()) return false;
  const t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const ok = gerarToken();
  return t.length === ok.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(ok));
}

export function exigirLogin(req, res) {
  if (autorizado(req)) return true;
  res.status(401).json({ erro: "Entre com o PIN da casa." });
  return false;
}
