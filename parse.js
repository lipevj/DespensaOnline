// Lê o HTML da página pública da NFC-e (SEFAZ) e devolve a lista de itens.
// Funciona com o layout padrão usado pela maioria dos estados
// (SP, RS, PR, SC, GO, DF, BA, PE e outros que usam o portal padrão).
import * as cheerio from "cheerio";

// "2,500" -> 2.5  |  "1.234,56" -> 1234.56
export function num(txt) {
  if (!txt) return 0;
  const limpo = String(txt).replace(/[^\d,.-]/g, "");
  if (!limpo) return 0;
  const normal = limpo.includes(",")
    ? limpo.replace(/\./g, "").replace(",", ".")
    : limpo;
  const n = parseFloat(normal);
  return Number.isFinite(n) ? n : 0;
}

const semRotulo = (txt, rotulo) =>
  String(txt || "").replace(rotulo, "").replace(/\s+/g, " ").trim();

export function parseNfce(html) {
  const $ = cheerio.load(html);
  const itens = [];

  $("#tabResult tr").each((_, tr) => {
    const linha = $(tr);
    const nome = linha.find(".txtTit").first().text().replace(/\s+/g, " ").trim();
    if (!nome) return;

    itens.push({
      nome,
      codigo: semRotulo(linha.find(".RCod").text(), /\(?\s*C[óo]digo:?\s*/i).replace(/\)\s*$/, "").trim(),
      qtd: num(semRotulo(linha.find(".Rqtd").text(), /Qtde\.?:?/i)),
      unidade: semRotulo(linha.find(".RUN").text(), /UN:?/i).toUpperCase() || "UN",
      valorUnit: num(semRotulo(linha.find(".RvlUnit").text(), /Vl\.?\s*Unit\.?:?/i)),
      valorTotal: num(linha.find(".valor").first().text()),
    });
  });

  const loja = $("#u20").first().text().replace(/\s+/g, " ").trim()
    || $(".txtTopo").first().text().replace(/\s+/g, " ").trim();
  const total = num($(".totalNumb.txtMax").first().text());

  return { loja, total, itens };
}
