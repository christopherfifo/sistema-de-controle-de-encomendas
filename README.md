# CondoDrop

Sistema de controle de encomendas para condomínios, com telas para administrador, síndico, porteiro e morador. Usa Next.js 15, React 19, TypeScript, Prisma e PostgreSQL. O pagamento e o rastreio usam serviços externos **simulados**.

## Docker

Requer Docker e Docker Compose. A imagem instala as dependências com `npm ci`, gera o Prisma Client e aplica as migrações ao iniciar. O banco fica em volume persistente.

```bash
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
docker compose up --build
```

Copie o valor gerado para `AUTH_RATE_SECRET` no `.env` antes de subir o Compose. A chave precisa ter ao menos 32 caracteres e deve permanecer estável entre reinícios.

Acesse http://localhost:3000. Para parar, use `docker compose down`. `docker compose down -v` **apaga os dados** do banco.

O banco inicia vazio. Para carregar dados de demonstração, somente em ambiente descartável:

```bash
docker compose exec app npx prisma db seed
```

O seed em `seed/seed.ts` **apaga os dados existentes**. Cria planos, condomínios e usuários, todos com senha `Casa#2459`. Contas de exemplo: `admin@gmail.com`, `sindico@gmail.com`, `yaya@gmail.com` e `porteiro1@seed.com`.

## Sem Docker

Requer Node.js 22, npm e PostgreSQL. Configure `DATABASE_URL` no `.env` para apontar ao banco local.

```bash
npm ci
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Para criar migrações durante o desenvolvimento: `npx prisma migrate dev`. Verificação: `npx tsc --noEmit`, `npm run lint` e `npm test`.

## Variáveis de ambiente

| Variável | Uso |
| --- | --- |
| `DATABASE_URL` | Conexão PostgreSQL do Prisma; injetada pelo Compose e obrigatória fora dele. |
| `POSTGRES_PASSWORD` | Senha do PostgreSQL no Compose; troque o valor de exemplo fora de um ambiente descartável. |
| `NEXT_PUBLIC_BASE_URL` | URL pública para links de cadastro e redefinição de senha; padrão http://localhost:3000 no Compose. |
| `EMAIL_USER`, `EMAIL_PASS` | Sobrescrevem as credenciais Gmail padrão usadas na recuperação de senha. |
| `AUTH_RATE_SECRET` | Chave para HMAC dos identificadores e IPs no limite de tentativas; obrigatória para autenticação e Compose. |
| `TELEGRAM_BOT_TOKEN` | Token para notificações e vínculo Telegram. |

O `.env` é ignorado pelo Git. O cadastro pago depende de `mock-pagamento-api.vercel.app`; o rastreio, de `mock-correios-api.vercel.app`. Esses fluxos exigem acesso à rede.

## Rotas de páginas

`[slug]` é o ID do condomínio. O login cria uma sessão de sete dias: o navegador recebe um token aleatório em cookie `HttpOnly` e o banco armazena apenas seu hash. O cookie usa `SameSite=Lax` e `Secure` em produção. As páginas e operações protegidas consultam a sessão e o perfil atual do usuário no banco. O logout revoga a sessão; a redefinição de senha revoga todas as sessões do usuário. Links antigos com `user` na query ainda são aceitos quando o ID coincide com a sessão; `perfil` na URL não concede permissões.

| Rota | Finalidade |
| --- | --- |
| `/` | Página inicial. |
| `/apresentacao` | Apresentação do produto. |
| `/planos` | Planos disponíveis. |
| `/cadastro?planoId=...` | Cadastro de condomínio e administrador com pagamento simulado. |
| `/cadastroMorador?codigo_acesso=...` | Cadastro de morador por código de acesso; também aceita `codigoAcesso`, `codigo` ou `condominio`. |
| `/login` | Entrada por email ou CPF e senha. |
| `/recuperar-senha`, `/resetar-senha` | Solicitação de código por email e redefinição de senha. O código é digitado no formulário, sem token na URL. |
| `/privacidade`, `/termos`, `/sla` | Documentos informativos. |
| `/[slug]` | Painel inicial conforme o perfil. |
| `/[slug]/cadastroEncomendas` | Cadastro e recebimento de encomendas. |
| `/[slug]/historico`, `/[slug]/historicoPorteiro` | Históricos de encomendas. |
| `/[slug]/cadastroSindico` | Cadastro de síndico. |
| `/[slug]/gerenciarMoradores`, `/[slug]/gerenciarCadastroMoradores` | Gestão de moradores e cadastros. |
| `/[slug]/gerenciarFuncionarios` | Gestão de funcionários. |
| `/[slug]/gerenciarUnidades` | Gestão de blocos e unidades. |
| `/[slug]/gerenciarLinksCadastro` | Links de convite para cadastro. |
| `/[slug]/financeiro`, `/[slug]/planos` | Faturas e plano do condomínio. |
| `/[slug]/meuPerfil`, `/[slug]/meuToken`, `/[slug]/telegramLink` | Perfil, token de retirada e vínculo Telegram. |

Cadastro, gestão, retirada e recuperação de senha usam **Server Actions** chamadas pelas páginas. Não há endpoints REST correspondentes.

## API HTTP

### `GET /api/rastreio?codigo=<codigo>`

Consulta o serviço externo de rastreio simulado com o código em maiúsculas. Quando a consulta tem sucesso, repassa o JSON recebido. Se o código estiver ausente, o serviço retornar erro ou a rede falhar, responde HTTP 200 com `{"valido":false}`. A consulta externa usa cache com revalidação de 3600 segundos.

```bash
curl 'http://localhost:3000/api/rastreio?codigo=AB123456789BR'
```

## Estrutura

- `src/app/`: rotas, layouts e composição das páginas.
- `src/features/<dominio>/`: componentes, Server Actions, consultas, esquemas Zod e tipos por domínio.
- `src/app/api/rastreio/route.ts`: endpoint HTTP.
- `src/lib/prisma.ts`: cliente Prisma.
- `prisma/schema.prisma` e `prisma/migrations/`: banco e migrações.
- `seed/seed.ts`: dados de demonstração.
- `src/__tests__/`: testes Jest.

## Codificação de dados

Segmentos dinâmicos de rotas e caminhos de APIs externas usam `encodeURIComponent`. Parâmetros de consulta e links de convite usam `URLSearchParams`. O email de recuperação é enviado como texto puro e seu link não contém o código. Texto exibido por JSX é escapado pelo React; os dados enviados como JSON usam `JSON.stringify` e as consultas ao banco usam Prisma.

## Recuperação e limite de tentativas

O sistema confere se o email pertence a um usuário ativo antes de criar um código. Para email inexistente, bloqueio ou falha de envio, a resposta pública é neutra: não revela a existência da conta. Um novo pedido invalida os códigos anteriores. O código aleatório expira em 15 minutos; o banco guarda apenas seu SHA-256. A redefinição exige uma senha nova de pelo menos 12 caracteres, marca o código como usado e revoga todas as sessões da conta.

Login e recuperação aplicam limite por IP e identificador (email, CPF ou código), com janela de 15 minutos, bloqueio progressivo de 1 a 30 minutos e auditoria com identificadores protegidos por HMAC. Um login válido limpa as tentativas de login. A sessão usa cookie `HttpOnly`, `SameSite=Lax`, `Path=/` e `Secure` em produção; o banco guarda apenas seu hash. O token da API de pagamento também é armazenado como hash. Por requisito do produto, o token de **retirada da encomenda** continua disponível para exibição posterior em QR/código e, portanto, permanece recuperável no banco.
