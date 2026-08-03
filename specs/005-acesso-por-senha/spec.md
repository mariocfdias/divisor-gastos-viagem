# 005 — Acesso por senha compartilhada

## Contexto

O app fica numa URL pública. Sem nenhuma proteção, qualquer pessoa que descubra o endereço vê — e
edita — os gastos da viagem. Ao mesmo tempo, cadastro individual com e-mail e senha seria mais
fricção do que o app inteiro: o grupo tem 5 pessoas que se conhecem e vão usar isso por duas semanas.

A escolha é uma **senha única compartilhada com o grupo** (ver
[ADR-004](../000-visao-geral.md#adr-004--senha-única-compartilhada-não-contas-de-usuário)), definida
em variável de ambiente, verificada no servidor e trocada por um cookie de sessão assinado.

## O que esta proteção faz e o que não faz

Escrito explicitamente porque uma spec que promete mais segurança do que entrega é pior que uma sem
segurança nenhuma.

**Protege contra:** alguém que topa com a URL por acaso; buscadores indexando a lista de gastos;
curioso que recebeu o link sem contexto.

**Não protege contra:**
- **Quem tem a senha.** Todos do grupo têm acesso total: ler, editar e apagar qualquer gasto.
- **Quem saiu do grupo.** O acesso continua válido até a senha ser trocada (o que desloga todo mundo).
- **Atacante determinado.** Senha única, fácil de lembrar, sem segundo fator.
- **Ataque de força bruta distribuído.** Ver a limitação do rate limit abaixo.
- **Quem tem acesso ao servidor ou ao banco.** Os dados não são criptografados em repouso.

Isso é proporcional ao conteúdo protegido: uma lista de gastos de viagem entre amigos. Se o dado
fosse sensível, a decisão precisaria ser outra.

## User stories

- Como membro do grupo, quero digitar uma senha fácil de lembrar e não precisar digitar de novo a
  cada acesso.
- Como organizador, quero que quem não tem a senha não veja nada.
- Como organizador, quero poder trocar a senha e derrubar todas as sessões.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-005-01 | Toda página e toda rota de API exigem sessão válida, exceto `/login`, `POST /api/auth/login` e os assets estáticos. |
| RF-005-02 | Acessar uma página protegida sem sessão redireciona para `/login`. |
| RF-005-03 | Acessar uma rota de API sem sessão retorna `401` em JSON, sem redirecionar. |
| RF-005-04 | O redirecionamento preserva o destino original e volta para ele após o login. |
| RF-005-05 | `POST /api/auth/login` com a senha correta cria a sessão e responde sucesso. |
| RF-005-06 | Senha incorreta responde `401` com mensagem genérica, sem revelar detalhes. |
| RF-005-07 | A sessão é um cookie `httpOnly`, `sameSite=lax`, `secure` em produção, válido por 30 dias. |
| RF-005-08 | O token de sessão é assinado; token adulterado ou expirado é tratado como ausente. |
| RF-005-09 | `POST /api/auth/logout` apaga o cookie. |
| RF-005-10 | A senha é comparada em **tempo constante**. |
| RF-005-11 | Após 10 tentativas erradas do mesmo IP em 15 minutos, novas tentativas são recusadas com `429`. |
| RF-005-12 | Trocar `SESSION_SECRET` invalida todas as sessões existentes. |
| RF-005-13 | A senha nunca aparece em log, resposta de API ou bundle do cliente. |
| RF-005-14 | Se `APP_PASSWORD` ou `SESSION_SECRET` não estiverem definidos, o login falha com erro de configuração — nunca liberando o acesso. |
| RF-005-15 | Há um botão de sair acessível dentro do app. |

## Regras de negócio

**Sessão (RF-005-07, RF-005-08)** — JWT HS256 assinado com `SESSION_SECRET` via `jose`, no cookie
`dgv_session`. Payload mínimo: apenas emissão e expiração; não há identidade a guardar. O
`middleware.ts` roda no runtime Edge, então a verificação usa `jose` (Web Crypto) e não `node:crypto`.

**Comparação em tempo constante (RF-005-10)** — comparação byte a byte com acumulador de diferenças,
sempre percorrendo o comprimento inteiro. Comparação com `===` vazaria, pelo tempo de resposta, o
tamanho do prefixo correto. O risco real é baixo em rede, mas o custo de fazer certo é de dez linhas.

**Rate limit (RF-005-11)** — contador em memória por IP, janela deslizante de 15 minutos.

> **Limitação assumida:** em ambiente serverless (Vercel) o contador vive na instância. Várias
> instâncias significam vários contadores independentes, e uma instância nova zera o estado. Isso
> atrasa um ataque de força bruta vindo de um IP só, mas **não** detém um distribuído. Bloqueio real
> exigiria armazenamento compartilhado (o próprio banco, ou um Redis) e fica registrado aqui como
> dívida consciente, a ser paga se o app deixar de ser um projeto entre amigos.

**Configuração ausente (RF-005-14)** — falha fechada. Sem `APP_PASSWORD` ou `SESSION_SECRET`, o
login retorna `500` de configuração. É o oposto de "sem senha configurada, entra todo mundo", que é
como apps vazam dados.

**Escopo da sessão** — a sessão autoriza o app inteiro. Não há papéis nem permissões por tela.

## Fora de escopo

- Contas individuais, papéis, permissões e auditoria — [`backlog/014`](../backlog/014-login-por-pessoa.md).
- Recuperação de senha (a senha é uma env var; "recuperar" é olhar a configuração do deploy).
- Segundo fator, OAuth, magic link.
- Criptografia dos dados em repouso.
- Rate limit distribuído — dívida registrada acima.

## Critérios de aceite

**CA-01 — Página protegida**
Dado que não tenho sessão
Quando acesso `/gastos`
Então sou redirecionado para `/login`

**CA-02 — API protegida**
Dado que não tenho sessão
Quando chamo `GET /api/expenses`
Então recebo `401` em JSON, sem redirect

**CA-03 — Login correto**
Quando envio a senha correta em `POST /api/auth/login`
Então recebo sucesso e o cookie `dgv_session` é definido como `httpOnly`

**CA-04 — Login incorreto**
Quando envio a senha errada
Então recebo `401` com mensagem genérica
E nenhum cookie é definido

**CA-05 — Volta ao destino**
Dado que tentei acessar `/acerto` sem sessão
Quando faço login
Então sou levado para `/acerto`, não para a home

**CA-06 — Token adulterado**
Dado um cookie de sessão com a assinatura alterada
Quando acesso uma rota protegida
Então sou tratado como não autenticado

**CA-07 — Expiração**
Dado um token com data de expiração no passado
Então sou tratado como não autenticado

**CA-08 — Troca de segredo**
Dado que tenho sessão válida
Quando `SESSION_SECRET` é alterado e o servidor reinicia
Então minha sessão deixa de ser aceita

**CA-09 — Rate limit**
Dadas 10 tentativas erradas do mesmo IP em 15 minutos
Quando tento pela 11ª vez
Então recebo `429`, mesmo que a senha esteja correta

**CA-10 — Configuração ausente**
Dado que `APP_PASSWORD` não está definido
Quando tento fazer login com qualquer senha
Então recebo erro de configuração e **não** sou autenticado

**CA-11 — Logout**
Dado que estou autenticado
Quando aciono sair
Então o cookie é apagado e volto para `/login`
