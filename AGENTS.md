A governança carregada na sessão do operador prevalece sobre este arquivo em prévia, assinatura e publicação. Não copie essa governança para cá.

# Guia para agentes de IA (Claude, Grok Build, Cursor, Codex)

**Projeto:** site da Miami iX (miamiix.one), empresa do Marcos (dono da conta iXMiami). Fale com ele em português brasileiro; o site é sempre em inglês (URLs e pastas em inglês, ex. `/client/`).

## Antes de mexer
Leia o conceito e as regras de linguagem no repositório privado `iXMiami/miami-ix-claude` (`CLAUDE.md` e `.claude/skills/miami-ix-conceito/`). Resumo: a Miami iX monta a estrutura de vendas de uma grande corporação para negócios high ticket; não é "empresa de agentes de IA"; sem preço, sem número de agentes.

## Onde está cada coisa
- `index.html`: home (CSS e JS inline), `about/`, `privacy/`, `terms/`.
- `client/`: portal de clientes (Supabase, só chave publishable).
- `hero3d.js`, `net.js`, `vendor/three.module.min.js`: animação 3D.
- `mia-voice.js`, `mia-stage.js`: a Mia (chama `/api/chat`, `/api/voice-session`, `/api/eleven-session`, `/api/weather`, funções do Netlify).
- `film/`: filme da home.
- `docs/identidade-visual.md`: cores, fontes, logo. O visual é identidade: manter Michroma, rede e organograma.
- `docs/decisoes-e-notas.md`: histórico. Registre o que decidir.

## Regras
- Site estático, sem build. As funções `/api/*` ainda não estão neste repo (pendente, ver README).
- Produção: miamiix.one no Netlify (`miamiixai`). Não publique sem ok do Marcos.
- Nunca coloque chaves de API ou senhas no repositório; elas ficam nas variáveis do Netlify.
