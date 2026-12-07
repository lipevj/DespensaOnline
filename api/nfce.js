// Visita a página da SEFAZ (link do QR Code) e devolve os itens do cupom.
import { parseNfce } from "../lib/parse.js";
import { exigirLogin } from "../lib/auth.js";
import { getSql, garantirTabelas } from "../lib/db.js";

const CABECALHOS = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36",
  "Accept": "text/html,application/xhtml+xml",
  "Accept-Language": "pt-BR,pt;q=0.9",
};

// Acha redirecionamento feito pela própria página (não pelo servidor)
function proximoRedirect(html, base) {
  const m = /<meta[^>]+http-equiv=["']?refresh["']?[^>]*content=["'][^"']*url=([^"'>]+)/i.exec(html)
    || /(?:window\.)?location(?:\.href)?\s*=\s*["']([^"']+)["']/i.exec(html)
    || /location\.replace\(\s*["']([^"']+)["']/i.exec(html);
  if (!m) return null;
  try {
    const u = new URL(m[1].replace(/&amp;/g, "&").trim(), base);
    return u.hostname.endsWith(".gov.br") ? u.toString() : null;
  } catch { return null; }
}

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
    // Busca a página; se ela redirecionar via HTML (meta refresh / script), segue até 3 vezes
    let atual = url.toString(), html = "", status = 0;
    for (let i = 0; i < 4; i++) {
      const resp = await fetch(atual, { headers: CABECALHOS, redirect: "follow" });
      status = resp.status;
      if (!resp.ok) {
        return res.status(502).json({ erro: `A SEFAZ respondeu com erro (${resp.status}). Tente de novo em instantes.`, tentarDeNovo: true });
      }
      const buffer = await resp.arrayBuffer();
      const charset = /charset=([^;]+)/i.exec(resp.headers.get("content-type") || "")?.[1]?.trim().toLowerCase() || "utf-8";
      try { html = new TextDecoder(charset).decode(buffer); } catch { html = new TextDecoder("utf-8").decode(buffer); }
      const prox = proximoRedirect(html, resp.url || atual);
      if (!prox || html.includes("tabResult")) break;
      atual = prox;
    }

    const dados = parseNfce(html);
    if (!dados.itens.length) {
      // Mostra um pedaço do que veio, pra saber o que a SEFAZ respondeu
      const titulo = (/<title[^>]*>([^<]*)/i.exec(html)?.[1] || "").replace(/\s+/g, " ").trim();
      const texto = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().slice(0, 220);
      console.log("NFC-e sem itens", { host: url.hostname, status, titulo, texto });
      return res.status(422).json({
        erro: `Não consegui ler os produtos na página da SEFAZ (${url.hostname}). A página respondeu: "${titulo || "sem título"}" — ${texto || "(vazia)"}`,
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
