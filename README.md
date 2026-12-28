# Rachaí

App para dividir as compras de um rolê entre amigos. Você cria uma sala, manda o link no grupo e cada um lança o que comprou. O app calcula quem paga quem e gera o Pix com o valor certo.

Ninguém precisa criar conta.

![Lista de itens, lançamento e acerto de contas](docs/telas.png)

## O que dá para fazer

- Criar uma sala e convidar pelo WhatsApp ou por link
- Lançar itens e escolher quem divide: uma pessoa, algumas ou todas
- Dividir em partes iguais ou com um valor diferente para cada um
- Ver o acerto direto com quem comprou, já descontando o que um deve ao outro
- Cadastrar a chave Pix e gerar o copia e cola com o valor
- Marcar como pago e desfazer se marcou errado
- Voltar para a sala em outro aparelho com um link pessoal

## Tecnologias

| Parte | Escolha |
| --- | --- |
| Frontend | React, Vite e TypeScript |
| API | Hono no Cloudflare Workers |
| Banco | Cloudflare D1 (SQLite) |
| Testes | Vitest |

Site, API e banco ficam na Cloudflare, dentro do plano gratuito, e sobem em um deploy só.

## Decisões do projeto

**Dinheiro em centavos.** Todo valor é um número inteiro. Em uma divisão que não fecha, como R$ 100,00 para três, os centavos que sobram são distribuídos e a soma sempre bate com o total. O servidor refaz essa conta antes de gravar.

**Acesso sem login.** Ao entrar, cada pessoa recebe um token que fica no navegador. O banco guarda apenas o hash. O link pessoal leva o token depois do `#`, parte do endereço que não é enviada ao servidor. Quem tem o link de convite pode entrar na sala, por isso o código é aleatório e longo.

**Pagamento sem duplicar.** O pagamento só é gravado se a sala ainda estiver na versão que a pessoa viu. Dois toques seguidos em "Já paguei" registram uma vez só.

**Atualização automática.** Com a tela aberta, o app consulta a sala a cada 5 segundos. Se nada mudou, a API responde sem corpo e quase não consome a cota gratuita.

## Rodando localmente

Requer Node.js 22 ou mais recente.

```bash
npm install
npm run dev
```

O app abre em `http://localhost:5173`, com um banco local criado automaticamente.

Para rodar os testes:

```bash
npm test
```

## Deploy

Cada push na `main` roda os testes e publica o app pelo GitHub Actions. Para isso, o repositório precisa do secret `CLOUDFLARE_API_TOKEN`, com permissão de edição em Workers Scripts e D1 e de leitura em Account Settings.

O primeiro deploy cria o banco na conta da Cloudflare e aplica as migrations. O endereço do app aparece no log do deploy.

Também dá para publicar do próprio computador:

```bash
npx wrangler login
npm run deploy
```

## Estrutura

```
migrations/  tabelas do banco
shared/      cálculos, Pix e tipos usados pelo app e pela API
src/         telas e componentes
tests/       testes dos cálculos, do Pix e da API
worker/      API e entrega das páginas
```
