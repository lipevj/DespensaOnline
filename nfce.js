// Visita a página da SEFAZ (link do QR Code) e devolve os itens do cupom.
import { parseNfce } from "../lib/parse.js";
import { exigirLogin } from "../lib/auth.js";
import { getSql, garantirTabelas } from "../lib/db.js";

export const chaveDoLink = link => (String(link).match(/\d{44}/) || [null])[0];

export default async function handler(req, res) {
  if (!exigirLogin(req, res)) return;
  const link = (req.query.url || "").toString().trim();

  let url;
  try {
    url = new URL(link);
  } catch {
    return res.status(400).json({ erro: "Link inválido. Leia o QR Code do cupom de novo." });
  }

  // Segurança: só aceita sites do governo
  if (!/^https?:$/.test(url.protocol) || !url.hostname.endsWith(".gov.br")) {
    return res.status(400).json({ erro: "Esse QR Code não é de uma nota fiscal (NFC-e)." });
  }

  try {
    const resp = await fetch(url.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "pt-BR,pt;q=0.9",
      },
      redirect: "follow",
    });
    if (!resp.ok) {
      return res.status(502).json({ erro: `A SEFAZ respondeu com erro (${resp.status}). Tente de novo em instantes.`, tentarDeNovo: true });
    }

    const buffer = await resp.arrayBuffer();
    const charset = /charset=([^;]+)/i.exec(resp.headers.get("content-type") || "")?.[1]?.trim().toLowerCase() || "utf-8";
    let html;
    try { html = new TextDecoder(charset).decode(buffer); } catch { html = new TextDecoder("utf-8").decode(buffer); }

    const dados = parseNfce(html);
    if (!dados.itens.length) {
      return res.status(422).json({
        erro: `Não consegui ler os produtos na página da SEFAZ (${url.hostname}). Esse estado pode usar um layout diferente.`,
      });
    }

    // Avisa se esse cupom já foi lançado antes
    const chave = chaveDoLink(link);
    let jaLido = false;
    if (chave) {
      try {
        await garantirTabelas();
        const r = await getSql()`SELECT 1 FROM cupons WHERE chave = ${chave} LIMIT 1`;
        jaLido = r.length > 0;
      } catch { /* sem banco: segue sem a checagem */ }
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ ...dados, chave, jaLido });
  } catch (e) {
    return res.status(502).json({ erro: "Não consegui acessar a SEFAZ agora. Tente de novo.", tentarDeNovo: true });
  }
}
