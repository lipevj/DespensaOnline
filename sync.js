// Sincronização: o celular manda as alterações que fez (mesmo offline)
// e recebe de volta a despensa atualizada, com o que os outros celulares fizeram.
//
// Toda mudança de quantidade é um "+X" ou "-X" (nunca "agora são 5").
// Assim, se você e a Raquel tirarem um leite cada um, offline, o banco
// soma as duas saídas certinho quando os dois sincronizarem.
// Cada alteração tem um id único: se o celular reenviar, não duplica.
import { getSql, garantirTabelas, erroBanco } from "../lib/db.js";
import { exigirLogin } from "../lib/auth.js";

const txt = (v, max = 120) => String(v ?? "").trim().slice(0, max);
const numero = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const quando = v => { const d = new Date(v); return isNaN(d) || d > new Date(Date.now() + 864e5) ? new Date() : d; };

async function aplicar(sql, op) {
  const id = txt(op.id, 64);
  if (!id) throw new Error("op sem id");
  const quem = txt(op.quem, 40) || null;

  switch (op.tipo) {
    case "criar": {
      const p = op.produto || {};
      const nome = txt(p.nome);
      if (!txt(p.id, 64) || !nome) throw new Error("produto inválido");
      await sql`INSERT INTO produtos (id, nome, unidade, minimo)
        VALUES (${txt(p.id, 64)}, ${nome}, ${txt(p.unidade, 10) || "UN"}, ${numero(p.minimo) || 0})
        ON CONFLICT (id) DO NOTHING`;
      return;
    }
    case "mov": {
      const delta = numero(op.delta);
      if (!delta) throw new Error("quantidade inválida");
      // Um único comando: registra a movimentação e atualiza o estoque juntos.
      // Se essa movimentação já tinha chegado antes, não faz nada.
      await sql`WITH nova AS (
          INSERT INTO movimentacoes (id, produto_id, delta, origem, cupom_id, valor, quem, feito_em)
          VALUES (${id}, ${txt(op.produto_id, 64)}, ${delta}, ${txt(op.origem, 20) || "manual"},
                  ${txt(op.cupom_id, 64) || null}, ${numero(op.valor)}, ${quem}, ${quando(op.em)})
          ON CONFLICT (id) DO NOTHING
          RETURNING produto_id, delta
        )
        UPDATE produtos p SET qtd = GREATEST(0, p.qtd + nova.delta), atualizado_em = now()
        FROM nova WHERE p.id = nova.produto_id`;
      return;
    }
    case "editar": {
      const nome = txt(op.nome);
      if (!nome) throw new Error("nome vazio");
      await sql`UPDATE produtos SET nome = ${nome}, unidade = ${txt(op.unidade, 10) || "UN"},
        minimo = ${numero(op.minimo) || 0}, atualizado_em = now()
        WHERE id = ${txt(op.produto_id, 64)}`;
      return;
    }
    case "excluir":
      await sql`UPDATE produtos SET excluido = true, atualizado_em = now() WHERE id = ${txt(op.produto_id, 64)}`;
      return;
    case "depara": {
      const chave = txt(op.chave, 200);
      if (!chave) throw new Error("depara sem chave");
      await sql`INSERT INTO depara (chave, nome, unidade, ignorar)
        VALUES (${chave}, ${txt(op.nome) || null}, ${txt(op.unidade, 10) || null}, ${!!op.ignorar})
        ON CONFLICT (chave) DO UPDATE SET nome = EXCLUDED.nome, unidade = EXCLUDED.unidade,
          ignorar = EXCLUDED.ignorar, atualizado_em = now()`;
      return;
    }
    case "cupom": {
      const c = op.cupom || {};
      await sql`INSERT INTO cupons (id, chave, loja, total, quem, lido_em)
        VALUES (${txt(c.id, 64)}, ${txt(c.chave, 60) || null}, ${txt(c.loja, 120) || null},
                ${numero(c.total)}, ${quem}, ${quando(op.em)})
        ON CONFLICT DO NOTHING`;
      return;
    }
    default:
      throw new Error("tipo desconhecido: " + op.tipo);
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ erro: "Use POST." });
  if (!exigirLogin(req, res)) return;

  let sql;
  try {
    sql = getSql();
    await garantirTabelas();
  } catch (e) {
    return erroBanco(res, e);
  }

  const ops = Array.isArray(req.body?.ops) ? req.body.ops.slice(0, 500) : [];
  const falhas = [];
  for (const op of ops) {
    try {
      await aplicar(sql, op);
    } catch (e) {
      // Erro de conexão: para tudo e o celular tenta de novo depois.
      if (/fetch|network|ECONN|timeout/i.test(String(e?.message))) return erroBanco(res, e);
      falhas.push({ id: op?.id, erro: String(e?.message || e) });
    }
  }

  try {
    const produtos = await sql`SELECT id, nome, unidade, minimo, qtd FROM produtos
      WHERE NOT excluido ORDER BY nome`;
    const depara = await sql`SELECT chave, nome, unidade, ignorar FROM depara`;
    const cupons = await sql`SELECT chave FROM cupons WHERE chave IS NOT NULL`;

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      produtos: produtos.map(p => ({ ...p, minimo: Number(p.minimo), qtd: Number(p.qtd) })),
      depara: Object.fromEntries(depara.map(d => [d.chave, { nome: d.nome, unidade: d.unidade, ignorar: d.ignorar }])),
      cuponsLidos: cupons.map(c => c.chave),
      falhas,
    });
  } catch (e) {
    return erroBanco(res, e);
  }
}
