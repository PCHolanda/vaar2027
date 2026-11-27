# VAAR 2027 — Painel de habilitação dos municípios

Painel estático com o resultado da **complementação-VAAR 2027 do Fundeb**, conforme a
**Portaria FNDE nº 1.068, de 25/11/2026** (DOU nº 223, 27/11/2026, Seção 1, p. 24–161).

- 5.596 entes (5.569 municípios, 26 estados e o DF), habilitados ou não
- Filtro por estado (com nome) e lista das cidades do estado escolhido, busca por município/código IBGE, situação, tipo de ente e segmento comercial
- Gráficos por UF e por condicionalidade não cumprida
- Lista ordenável com exportação em CSV
- Filtros ficam na URL (ex.: `?uf=AM&cidade=1302603`)

## Estrutura
| Arquivo | Conteúdo |
|---|---|
| `index.html` | Página |
| `app.css` / `app.js` | Estilos, cálculos, gráficos e tabela |
| `dash.js` | Mini-runtime de filtros e desenho |
| `d3.min.js` | D3 v7 (local, sem CDN) |
| `data/vaar2027_entes.json` | Dados extraídos do Anexo Único da portaria |

## Segmentos comerciais
Classificação derivada da justificativa oficial de cada ente:
- **Não habilitado – Saeb (II/III)**: falhou na participação no Saeb, na redução das desigualdades ou não evoluiu
- **Não habilitado – gestão (I/V)**: falhou só em seleção técnica de diretores e/ou currículo BNCC
- **Habilitado – sem evolução em aprendizagem**: habilitado só pela evolução no atendimento
- **Habilitado – evoluiu em aprendizagem**

## Rodar localmente
    npx serve .        # ou: python -m http.server

## Publicar na Vercel
Importe o repositório em vercel.com (Add New → Project), Framework Preset **Other**, sem build.
Ou, pela CLI: `npx vercel --prod`.

> A portaria não traz valores em R$. Os valores do VAAR 2027 por ente saem na portaria
> interministerial MEC/MF de estimativas do Fundeb.
