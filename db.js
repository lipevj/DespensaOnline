// Conexão com o banco (Neon Postgres, instalado pela Vercel).
// A Vercel coloca o endereço do banco na variável DATABASE_URL sozinha.
import { neon } from "@neondatabase/serverless";

let _sql = null;
let _pronto = null;

export function getSql() {
  if (globalThis.__TEST_SQL__) return globalThis.__TEST_SQL__; // usado só nos testes
  if (!_sql) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("SEM_BANCO");
    _sql = neon(url);
  }
  return _sql;
}

// Cria as tabelas na primeira vez (não precisa rodar nenhum SQL na mão)
export async function garantirTabelas() {
  if (_pronto) return _pronto;
  const sql = getSql();
  _pronto = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS produtos (
      id            text PRIMARY KEY,
      nome          text NOT NULL,
      unidade       text NOT NULL DEFAULT 'UN',
      minimo        numeric NOT NULL DEFAULT 0,
      qtd           numeric NOT NULL DEFAULT 0,
      excluido      boolean NOT NULL DEFAULT false,
      criado_em     timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS cupons (
      id       text PRIMARY KEY,
      chave    text UNIQUE,
      loja     text,
      total    numeric,
      quem     text,
      lido_em  timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS movimentacoes (
      id          text PRIMARY KEY,
      produto_id  text NOT NULL REFERENCES produtos(id),
      delta       numeric NOT NULL,
      origem      text NOT NULL,
      cupom_id    text REFERENCES cupons(id),
      valor       numeric,
      quem        text,
      feito_em    timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS mov_feito_em ON movimentacoes (feito_em DESC)`;
    await sql`CREATE TABLE IF NOT EXISTS depara (
      chave         text PRIMARY KEY,
      nome          text,
      unidade       text,
      ignorar       boolean NOT NULL DEFAULT false,
      atualizado_em timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { _pronto = null; throw e; });
  return _pronto;
}

export function erroBanco(res, e) {
  if (e && e.message === "SEM_BANCO") {
    return res.status(500).json({ erro: "Banco de dados não configurado. Instale o Neon no painel da Vercel (veja o COMO-PUBLICAR)." });
  }
  console.error(e);
  return res.status(500).json({ erro: "Erro no banco de dados. Tente de novo." });
}
