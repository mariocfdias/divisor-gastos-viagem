# 011 — Exportar e compartilhar o fechamento

> **Status:** backlog · **Depende de:** nada · **Custo estimado:** baixo (CSV e texto) a médio (PDF)

## Contexto

No fim da viagem, o resultado precisa sair do app: mandar no grupo do WhatsApp, conferir na planilha,
guardar o comprovante do acerto. Hoje a única saída é screenshot.

Três formatos, três usos distintos — e o mais valioso é o mais barato de fazer.

## User stories

- Como organizador, quero mandar o resumo no grupo em texto, para todo mundo ver sem abrir nada.
- Como organizador, quero baixar um CSV para conferir na planilha.
- Como organizador, quero um PDF do fechamento para arquivar.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-011-01 | Um botão gera o resumo em **texto** com totais, saldos e transferências do acerto. |
| RF-011-02 | O texto pode ser copiado ou enviado pela API nativa de compartilhamento do celular. |
| RF-011-03 | Um botão exporta os gastos em **CSV**. |
| RF-011-04 | O CSV inclui: data/hora, descrição, valor, pagador, tipo de pagamento e a lista de quem dividiu. |
| RF-011-05 | Um botão gera um **PDF** com resumo, saldos, acerto e a lista completa de gastos. |
| RF-011-06 | O nome do arquivo inclui o nome da viagem e a data da exportação. |

## Regras de negócio

- **CSV para o Excel brasileiro:** separador `;`, decimal com vírgula, codificação UTF-8 **com BOM**.
  Sem o BOM, o Excel abre "João" como "JoÃ£o" e o usuário conclui que o app está quebrado. Valores
  numéricos, não formatados como moeda, para permitir cálculo na planilha.
- **Texto pensado para WhatsApp:** curto, sem tabela (que quebra no celular), usando `*negrito*` do
  próprio WhatsApp. Modelo:

  ```
  *Nossa Viagem* — fechamento

  Total: R$ 2.430,00 · 5 pessoas · média R$ 486,00

  *Saldos*
  Ana: +R$ 240,00
  Bruno: −R$ 140,00
  ...

  *Acerto*
  Bruno paga R$ 140,00 → Ana
  Carlos paga R$ 100,00 → Ana
  ```

- **Compartilhamento nativo** via `navigator.share`, com cópia para a área de transferência como
  alternativa onde a API não existe (desktop, iOS antigo).
- **PDF gerado no cliente** — evita dependência de servidor e mantém o dado no device. Custo:
  biblioteca no bundle; carregar sob demanda (import dinâmico), não no carregamento inicial.
- **Todos os formatos incluem apenas a viagem ativa.**

## Fora de escopo

- Exportar para Google Sheets / Excel nativo.
- Importar gastos de arquivo.
- Envio automático por e-mail.
- Relatório com gráficos — depende de [012](012-categorias-e-graficos.md).

## Critérios de aceite

**CA-01** Quando aciono compartilhar, então recebo o texto do fechamento pronto para colar no
WhatsApp.
**CA-02** Quando abro o CSV exportado no Excel em português, então acentos e valores aparecem
corretamente, e as colunas ficam separadas.
**CA-03** Dado um gasto rateado entre 3 pessoas, então a linha do CSV lista as 3.
**CA-04** Quando gero o PDF, então ele contém resumo, saldos, acerto e todos os gastos.
**CA-05** Dado que a viagem chama "Chapada 2026", então o arquivo baixado tem o nome da viagem e a
data.
