# CUVI — Registro de decisões e execução

## Primeira etapa: ícone do aplicativo

**Status da decisão:** APROVADO PELO RESPONSÁVEL PELO PROJETO  
**Data do registro:** 19/12/2026  
**Escopo:** ícone que foi apresentado ao responsável e aprovado expressamente na conversa.

### Decisão vinculante

O ícone apresentado foi aprovado. Essa aprovação deve ser preservada como referência oficial. Não é permitido redesenhar, substituir, reinterpretar, alterar cores, proporções ou elementos sem autorização expressa do responsável pelo projeto.

Toda aprovação futura de etapa, tela, identidade visual, comportamento ou funcionalidade deve ser registrada no CUVI antes de ser considerada decisão oficial de projeto.

### Estado técnico verificado no repositório

Na branch `main` do repositório `Edgarmello45/edgastos` foram encontrados:

- `manifest.webmanifest`: já existe e declara o nome EdGastos e o modo standalone.
- `service-worker.js`: já existe e implementa instalação/cache básico.
- `index.html`: já referencia o manifesto e `/assets/app-icon.svg`.
- `assets/app-icon.svg`: existe, mas incorpora a imagem `edgastos-marca-oficial.png`.
- `js/app.js`: não foi encontrada nele a chamada de registro do service worker.

**Conclusão técnica:** há uma base PWA parcial no EdGastos, mas isso não comprova que a instalação esteja operacional. Também não foi possível confirmar, apenas pela inspeção do repositório, que o arquivo de ícone atualmente referenciado seja exatamente a arte aprovada nesta etapa.

### Critérios obrigatórios para concluir esta etapa

1. Obter e versionar o arquivo original exato do ícone aprovado, sem recriá-lo ou substituí-lo por aproximação.
2. Configurar os arquivos de ícone nos tamanhos e formatos exigidos pelos navegadores Android/PWA, preservando a arte aprovada.
3. Corrigir e validar o manifesto e as referências do HTML.
4. Garantir o registro do service worker em contexto seguro (HTTPS) e testar instalação, abertura standalone e atualização.
5. Publicar a versão de teste e validar no Android real.
6. Só marcar como concluído após confirmação de instalação e abertura no dispositivo.

### Regra de integridade

A aprovação visual não equivale a implementação, publicação ou instalação. Cada uma dessas fases deve ter evidência própria. Não declarar a etapa concluída enquanto os critérios acima não forem verificados.

---
Este arquivo registra a decisão aprovada e o diagnóstico inicial. Não altera a branch principal nem publica uma versão do aplicativo.
