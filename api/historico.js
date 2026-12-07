// Histórico e gastos: últimas movimentações e quanto foi gasto no mês
import { getSql, garantirTabelas, erroBanco } from "../lib/db.js";
import { exigirLogin } from "../lib/auth.js";

export default async function handler(req, res) {
  if (!exigirLogin(req, res)) return;
  try {
    const sql = getSql();
    await garantirTabelas();

    const movs = await sql`SELECT m.feito_em, m.delta, m.origem, m.quem, m.valor,
        p.nome, p.unidade, c.loja
      FROM movimentacoes m
      JOIN produtos p ON p.id = m.produto_id
      LEFT JOIN cupons c ON c.id = m.cupom_id
      ORDER BY m.feito_em DESC LIMIT 60`;

    const meses = await sql`SELECT to_char(date_trunc('month', lido_em AT TIME ZONE 'America/Sao_Paulo'), 'YYYY-MM') AS mes,
        count(*)::int AS cupons, coalesce(sum(total), 0) AS total
      FROM cupons
      GROUP BY 1 ORDER BY 1 DESC LIMIT 6`;

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      movimentacoes: movs.map(m => ({ ...m, delta: Number(m.delta), valor: m.valor == null ? null : Number(m.valor) })),
      meses: meses.map(m => ({ ...m, total: Number(m.total) })),
    });
  } catch (e) {
    return erroBanco(res, e);
  }
}
