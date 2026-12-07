import { pinConfigurado, pinCorreto, gerarToken } from "../lib/auth.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ erro: "Use POST." });
  if (!pinConfigurado()) {
    return res.status(500).json({ erro: "PIN não configurado. Crie a variável APP_PIN na Vercel (veja o COMO-PUBLICAR)." });
  }
  const pin = (req.body && req.body.pin) || "";
  if (!pinCorreto(pin)) {
    await new Promise(r => setTimeout(r, 800)); // atrapalha quem tenta adivinhar
    return res.status(401).json({ erro: "PIN incorreto." });
  }
  return res.status(200).json({ token: gerarToken() });
}
