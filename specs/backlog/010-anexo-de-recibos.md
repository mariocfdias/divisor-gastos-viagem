# 010 — Anexo de recibos

> **Status:** backlog · **Depende de:** armazenamento de arquivos · **Custo estimado:** médio (a
> infraestrutura é o custo, não a UI)

## Contexto

"Esse jantar foi R$ 340 ou R$ 430?" — a foto da nota resolve a discussão em dois segundos. Guardar o
comprovante junto do gasto também ajuda a conferir a fatura do cartão depois da viagem.

O obstáculo não é a interface: é onde guardar o arquivo. O banco atual (SQLite/Turso) não é lugar
para binário, e a Vercel não tem disco persistente.

## User stories

- Como participante, quero fotografar a nota no momento do lançamento.
- Como participante, quero abrir a foto ao consultar um gasto antigo.
- Como organizador, quero conferir a fatura do cartão contra os comprovantes.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-010-01 | O formulário de gasto permite anexar uma imagem pela câmera ou pela galeria. |
| RF-010-02 | Um gasto aceita até 3 anexos. |
| RF-010-03 | A imagem é comprimida no cliente antes do upload (lado maior ≤ 1600px, JPEG de qualidade ~0,8). |
| RF-010-04 | O item da lista indica visualmente que o gasto tem anexo. |
| RF-010-05 | Tocar no anexo abre a imagem em tela cheia, com zoom. |
| RF-010-06 | É possível remover um anexo. |
| RF-010-07 | O upload mostra progresso e permite cancelar. |
| RF-010-08 | Excluir o gasto remove os anexos do armazenamento. |
| RF-010-09 | Os arquivos não são publicamente acessíveis: exigem a mesma sessão do app. |

## Regras de negócio

- **Compressão no cliente é obrigatória** (RF-010-03). Foto de celular moderno tem 4–8 MB; sem
  comprimir, o upload em rede de viagem falha e a cota de armazenamento estoura em uma semana. Após
  a compressão, sobra ~200–400 KB.
- **Limites:** 10 MB por arquivo antes da compressão; apenas `image/jpeg`, `image/png` e
  `image/webp`, validados **no servidor** por conteúdo, não pela extensão.
- **Armazenamento:** objeto (Vercel Blob, S3, R2), não banco. O banco guarda só a referência:
  `expense_attachments(id, expense_id, storage_key, mime, size_bytes, created_at)`.
- **Acesso protegido (RF-010-09):** servir por rota autenticada ou por URL assinada de vida curta.
  URL pública e imprevisível não basta — link vaza em screenshot, histórico e compartilhamento.
- **Órfãos:** falha de upload pode deixar objeto sem referência. Prever rotina de limpeza — o
  problema clássico e sempre esquecido de anexo.
- **Privacidade:** nota fiscal contém dado pessoal. O deploy passa a lidar com um tipo de dado mais
  sensível que uma lista de valores, o que reforça a limitação já registrada em
  [ADR-004](../000-visao-geral.md#adr-004--senha-única-compartilhada-não-contas-de-usuário).

## Fora de escopo

- OCR para preencher valor automaticamente (feature à parte, dependente desta).
- PDF como anexo.
- Anexo em outros lugares além do gasto.

## Critérios de aceite

**CA-01** Quando anexo uma foto de 6 MB, então o que sobe é a versão comprimida, abaixo de 1 MB.
**CA-02** Dado um gasto com anexo, então a lista mostra o indicador de anexo.
**CA-03** Quando abro o anexo, então vejo a imagem em tela cheia com zoom.
**CA-04** Quando excluo o gasto, então os arquivos deixam de existir no armazenamento.
**CA-05** Dado que estou deslogado, quando acesso a URL do arquivo, então recebo 401.
**CA-06** Quando tento anexar um `.exe` renomeado para `.jpg`, então o servidor recusa.
