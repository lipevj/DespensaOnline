# Minha Despensa v2: como publicar na Vercel

São 3 etapas: subir os arquivos, criar o banco e definir o PIN da casa. Leva uns 10 minutos.

## 1. Subir o projeto

**Pelo GitHub (sem instalar nada):**

1. Em https://github.com, clique em **New repository**, dê o nome `despensa` e clique em **Create repository**.
2. Clique em **uploading an existing file** e arraste **todo o conteúdo desta pasta** (arquivos e as pastas `api` e `lib`). Clique em **Commit changes**.
3. Na Vercel, clique em **Add New… → Project**, escolha `despensa` e clique em **Deploy**.

O app vai abrir, mas ainda vai reclamar do banco e do PIN. É normal: as próximas etapas resolvem.

> Se você já tinha publicado a versão 1: suba os arquivos novos no mesmo repositório, substituindo os antigos.

## 2. Criar o banco de dados (Neon)

1. No painel da Vercel, abra o projeto `despensa` e vá na aba **Storage**.
2. Clique em **Create Database** (ou **Browse Marketplace**) e escolha **Neon** (Serverless Postgres).
3. Escolha o plano **Free** e a região **São Paulo** (ou a mais próxima disponível). Confirme.
4. Na tela seguinte, confirme a conexão com o projeto `despensa`.

A Vercel cria a variável `DATABASE_URL` sozinha. **Você não precisa rodar nenhum SQL**: as tabelas são criadas no primeiro acesso. O arquivo `schema.sql` mostra a estrutura, caso você queira consultar o banco pelo painel do Neon.

## 3. Definir o PIN da casa

1. No projeto, vá em **Settings → Environment Variables**.
2. Crie uma variável com **Key** = `APP_PIN` e **Value** = o PIN que vocês vão usar (de preferência **6 dígitos ou mais**).
3. Clique em **Save**.

## 4. Publicar de novo (pra pegar o banco e o PIN)

Vá na aba **Deployments**, clique nos `⋯` da publicação mais recente e escolha **Redeploy**.

Pronto! Abra o link no celular, digite o PIN e seu nome.

## Instalar como app no celular

- **Android (Chrome):** menu `⋮` → **Adicionar à tela inicial** / **Instalar app**.
- **iPhone (Safari):** botão de compartilhar → **Adicionar à Tela de Início**.

Instalado, ele abre como um app normal e funciona offline.

## Como funciona o offline

- Tudo que vocês fizerem sem internet (tirar, pôr, criar produto, ler cupom) fica guardado no celular. O selo no topo mostra `📴 Offline · 3 pendentes`.
- Quando a internet volta, o app envia tudo sozinho e o selo vira `✓ Sincronizado`. Tocar no selo força a sincronização.
- **Cupom no mercado sem sinal:** leia o QR Code normalmente. O cupom fica em "Cupons lidos" e os produtos são buscados quando conectar. Aí é só tocar em **Conferir**.
- Se você e a Raquel tirarem o mesmo produto offline, as duas saídas são somadas, nada se perde.
- **Única exceção:** a primeira vez que entra num celular (com o PIN) precisa de internet.

## Bom saber

- **Trocar o PIN:** mude o `APP_PIN` na Vercel e faça Redeploy. Todos os celulares vão pedir o PIN novo.
- **Atualizações do app:** depois de publicar uma versão nova, o celular pega a atualização na segunda vez que abrir o app.
- **Estados:** a leitura do cupom segue o layout padrão da página da SEFAZ (SP e a maioria dos estados). Se algum der "layout diferente", mande o link do cupom que eu ajusto.
- **Gastos e histórico** (aba Mais) precisam de internet para carregar.
