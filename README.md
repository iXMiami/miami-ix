# Miami iX: site miamiix.one

Site da Miami iX: estrutura de vendas de uma grande corporação para negócios high ticket, com a Mia.

- **Site no ar:** https://miamiix.one (Netlify, projeto `miamiixai`, publicado via CLI)
- **Time de IA, marca e segundo cérebro:** repositório privado [`iXMiami/miami-ix-claude`](https://github.com/iXMiami/miami-ix-claude)

## O que tem aqui

| Pasta / arquivo | O que é |
|---|---|
| `index.html` | Home (hero 3D, filme, Mia) |
| `about/` | Página Sobre (Marcos Vorn) |
| `client/` | Portal de clientes (Supabase; só chave pública no código) |
| `privacy/`, `terms/` | Política de privacidade e termos |
| `hero3d.js`, `net.js`, `vendor/` | Animação 3D (three.js) |
| `mia-voice.js`, `mia-stage.js`, `mia-avatar.jpg` | Mia (voz e chat) |
| `film/` | Filme e pôster da home |
| `AGENTS.md` | Guia rápido para ferramentas de IA (Claude, Grok Build, Cursor) |
| `docs/` | Identidade visual, decisões e notas |

## O que ainda falta aqui
O site usa 4 funções do Netlify (`/api/chat`, `/api/eleven-session`, `/api/voice-session`, `/api/weather`) e 1 edge function, além das regras de redirecionamento e cabeçalhos (`netlify.toml` / `_redirects`). O código-fonte delas não fica visível no site publicado: está na pasta do projeto no Mac/iCloud do Marcos. Quando essa pasta for liberada, entra em `netlify/` aqui.

Chaves de API nunca entram neste repositório: ficam nas variáveis de ambiente do Netlify.

## Origem
Cópia fiel do que estava publicado em miamiix.one em 03/12/2026. Regras do site: sempre em inglês (URLs e pastas), ver a skill `miami-ix-conceito` no repo `miami-ix-claude`.

## Central de projetos
Índice de todos os projetos do Marcos, regras de trabalho e histórico: [iXMiami/ixmiami-hub](https://github.com/iXMiami/ixmiami-hub).
