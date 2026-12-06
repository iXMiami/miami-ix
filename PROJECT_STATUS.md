# PROJECT_STATUS: Miami iX (miamiix.one)

Atualizado em 2026-12-05 por Claude Code, a pedido do Marcos (MIAMI SYNC). Os fatos abaixo foram conferidos nesta data, só com leitura no Netlify e no site no ar.

> **Atualização 2026-12-05 (decisão do Marcos):** a fonte completa do site no ar, com a v100b e a v102 não publicada, agora fica num repositório privado próprio de produção, e é lá que está a referência operacional. Este repositório público continua como cópia parcial de 03/12, não é a origem do deploy e a visibilidade dele não mudou. As pendências 1 e 2 abaixo estão resolvidas.

## Identificação

- Projeto: site institucional da Miami iX, com a Mia (chat e voz), o portal de clientes e a página de pagamento.
- Objetivo: Miami iX, Digital Structures for High-Ticket Businesses. O site é a estrutura de entrada para negócios high-ticket nos Estados Unidos.
- Tecnologias: site estático sem build, Netlify (4 functions, 1 edge function, Forms e Blobs), three.js, OpenAI e ElevenLabs para a Mia, Supabase para o portal.
- Idioma do site: inglês nas URLs e pastas. PT e ES são idiomas secundários.

## Produção (no ar)

- URL: https://miamiix.one
- Netlify: o projeto se chama **`miamiixai`**. Não existe projeto `miamiix`. O deploy é feito pela CLI, sem repositório ligado.
- Versão no ar: **v100b, "payment token page referrer fix"**, publicada em 04/12/2026 às 22:55 UTC.
- Conferência: os arquivos do site no ar (`index.html`, `payment/`, `mia-voice.js`, `mia-stage.js`) batem byte a byte com a pasta v100b. A única exceção é o formulário do `index.html`, que o Netlify Forms reescreve na publicação. O `version.txt` publicado diz `99` e não identifica a versão.

## Onde está o código (estado em 2026-12-05)

| Local | O que é | Git |
|---|---|---|
| Este repositório (`iXMiami/miami-ix`, público, `main`) | Cópia parcial de 03/12/2026: home, about, client, privacy, terms e film | sim |
| iCloud `MiamiiX/Miami iX/Deploys/miami-ix-site-v100b-payment-fix/` | **Fonte completa da versão no ar**: site, `netlify/` e `netlify.toml` | não |
| iCloud `MiamiiX/Miami iX/Deploys/miami-ix-deploy-setup-v100b/` | Montagem usada para publicar a v100b (`site/`, `netlify/`, `netlify.toml`, `package.json`, `node_modules`) | não |
| iCloud `MiamiiX/Miami iX/Deploys/miami-ix-site-v102-mia-closing/` e `miami-ix-deploy-setup-v102/` | v102 da Mia, **montada e não publicada** | não |
| iCloud `MiamiiX/Miami iX/Deploys/` (v99, v100, v101-rascunho) | Versões anteriores preservadas | não |

O que falta neste repositório em relação ao que está no ar:

- As functions do Netlify: `chat`, `eleven-session`, `voice-session` e `weather`.
- A edge function `payment-admin-gate`.
- As libs `mia-guard`, `mia-voice-prompt` e `miami-now`.
- O `netlify.toml`, com 30 redirects e 9 regras de cabeçalho.
- O `404.html` e o `version.txt`.
- As páginas `payment/`, `desk/`, `faq/`, `brief/`, `global/`, `guias/`, `social/` e `sponsors/`, além das páginas de nicho: aesthetics, agencies, automotive, clinics, contractors, insurance, real-estate e solar.
- As imagens OG, os favicons e o filme v8.
- O `index.html` daqui é diferente do que está no ar.

## v100b × v102

O site é idêntico nas duas versões. Só mudam dois arquivos, ambos da Mia:

- `netlify/functions/chat.mjs` (o prompt do chat)
- `netlify/lib/mia-voice-prompt.mjs` (o prompt de voz)

A v102 acrescenta aos dois prompts a regra de fechamento da Mia (CLOSING DISCIPLINE, do Marcos, 05/12/2026) e ajusta a apresentação e a pronúncia de "iX" na voz. O texto completo da regra fica nesses arquivos e na memória privada da marca, não aqui, porque este repositório é público.

Nos arquivos de montagem, só mudam os artefatos gerados em `.netlify/`, além de um `.gitignore` novo na v102.

## Decisões preservadas

- Publicação só com o ok explícito do Marcos, sempre pela pasta de montagem (`deploy-setup`) com `--skip-functions-cache`. As instruções estão no `LEIA-ME.txt`. Publicar direto da pasta do site deixa o `@netlify/blobs` de fora e derruba a Mia (erro 502).
- Toda pasta publicada é copiada, e nunca movida, para `Deploys/`.
- Chaves de API ficam só nas variáveis de ambiente do Netlify. O código lê tudo de `process.env`, e nenhuma chave aparece nos arquivos conferidos.
- A v102 **não** deve ser publicada sem ordem do Marcos.

## Pendências

1. **Decisão do Marcos:** qual repositório vai guardar a fonte completa do site no ar (functions, prompts da Mia e o portão de pagamento). Este repositório é público.
2. Levar a fonte da v100b para o repositório decidido, sem `node_modules`, `.netlify/` ou `.env`.
3. Decidir se a v102 vai ao ar.
4. O `version.txt` deveria refletir a versão publicada.

## Onde o próximo agente continua

1. Leia este arquivo e o `LEIA-ME.txt` de `Deploys/miami-ix-deploy-setup-v100b/`.
2. A fonte de verdade da versão no ar é `Deploys/miami-ix-site-v100b-payment-fix/` até o Marcos decidir a pendência 1. Não edite essa pasta. Para trabalhar, copie para uma pasta nova de versão.
3. Não publique e não mexa no Netlify sem a ordem do Marcos.
