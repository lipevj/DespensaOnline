-- Estrutura do banco da Despensa (Postgres / Neon).
-- Você NÃO precisa rodar isso: o app cria as tabelas sozinho no primeiro acesso.
-- Está aqui só pra referência e pra você montar suas próprias consultas.

CREATE TABLE IF NOT EXISTS produtos (
  id            text PRIMARY KEY,
  nome          text NOT NULL,
  unidade       text NOT NULL DEFAULT 'UN',
  minimo        numeric NOT NULL DEFAULT 0,      -- avisa na lista de compras abaixo disso
  qtd           numeric NOT NULL DEFAULT 0,      -- estoque atual (soma das movimentações)
  excluido      boolean NOT NULL DEFAULT false,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cupons (
  id       text PRIMARY KEY,
  chave    text UNIQUE,                          -- chave de 44 dígitos da NFC-e
  loja     text,
  total    numeric,
  quem     text,
  lido_em  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS movimentacoes (
  id          text PRIMARY KEY,                  -- gerado no celular (evita duplicar no reenvio)
  produto_id  text NOT NULL REFERENCES produtos(id),
  delta       numeric NOT NULL,                  -- + entrada / - saída
  origem      text NOT NULL,                     -- manual | ajuste | cupom
  cupom_id    text REFERENCES cupons(id),
  valor       numeric,                           -- valor pago (itens de cupom)
  quem        text,
  feito_em    timestamptz NOT NULL DEFAULT now() -- hora em que aconteceu (mesmo se foi offline)
);

CREATE TABLE IF NOT EXISTS depara (                -- "nomes aprendidos" dos cupons
  chave         text PRIMARY KEY,                  -- nome como vem no cupom
  nome          text,                              -- nome na despensa
  unidade       text,
  ignorar       boolean NOT NULL DEFAULT false,    -- ex: sacola
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- Exemplos de consultas úteis:

-- Quanto de cada produto vocês usaram nos últimos 30 dias
-- SELECT p.nome, -sum(m.delta) AS consumido, p.unidade
-- FROM movimentacoes m JOIN produtos p ON p.id = m.produto_id
-- WHERE m.delta < 0 AND m.feito_em > now() - interval '30 days'
-- GROUP BY p.nome, p.unidade ORDER BY consumido DESC;

-- Gasto por loja no ano
-- SELECT loja, count(*) AS cupons, sum(total) AS total
-- FROM cupons WHERE lido_em >= date_trunc('year', now())
-- GROUP BY loja ORDER BY total DESC;
