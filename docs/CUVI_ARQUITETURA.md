# CUVI — Central Unificada Visual e de Interfaces
**Projeto:** EdGastos  
**Versão inicial:** 0.1  
**Estado:** criado — em definição visual  
**Responsável pela aprovação visual:** usuário

## 1. Finalidade
O CUVI é a frente responsável por transformar a identidade visual oficial do EdGastos em um sistema visual documentado, consistente e tecnicamente reproduzível nas telas do aplicativo.

O CUVI complementa o CUCS, mas não substitui suas responsabilidades:
- **CUCS:** checagem, segurança e integridade.
- **CUVI:** identidade visual, padrões de interface, componentes visuais e fidelidade de reprodução.

## 2. Fonte oficial da identidade
A imagem da marca enviada pelo usuário nesta conversa é a referência visual inicial e obrigatória do CUVI.

Regras:
- Preservar o símbolo, o lettering, a composição, as cores, os degradês e o slogan exatamente conforme a marca aprovada.
- Não criar outra logo, não reinterpretar o símbolo e não substituir a identidade por uma alternativa.
- Não declarar códigos exatos de cor, família tipográfica ou medidas sem extração/verificação técnica e aprovação.
- A imagem enviada ainda precisa ser incorporada ao repositório como ativo oficial, mantendo o arquivo original sem alterações. Até isso ocorrer, não presumir um caminho ou nome de arquivo.

## 3. Registro de aprovação — ícone do aplicativo
- **Ativo aprovado:** o ícone do aplicativo exibido ao usuário na conversa de 19/12/2026.
- **Data informada de salvamento do original:** 15/12/2026.
- **Estado:** APROVADO formalmente pelo usuário em 19/12/2026.
- **Regra de preservação:** esta imagem específica é a referência oficial do ícone do aplicativo. Não redesenhar, reinterpretar, substituir por outra opção nem confundir com a logo/identidade da marca.
- **Uso futuro:** sempre que uma etapa do EdGastos exigir o ícone do aplicativo, consultar primeiro o ativo original aprovado em 15/12/2026.
- **Localização técnica do arquivo:** PENDENTE DE CONFIRMAÇÃO. O arquivo binário original ainda precisa ser incorporado ao repositório, sem alteração, e seu caminho definitivo registrado aqui. Não inventar nome ou caminho.
- **Rastreabilidade:** manter este registro de aprovação e atualizar esta seção assim que o arquivo original for anexado ao repositório.

## 4. Escopo
1. Consolidar o manual da identidade visual a partir da marca aprovada.
2. Extrair e registrar paleta, tipografia, proporções, margens e regras de aplicação.
3. Definir a arquitetura das telas padrão do aplicativo.
4. Criar componentes visuais reutilizáveis e responsivos.
5. Documentar regras de implementação para evitar CSS conflitante e reprodução improvisada.
6. Validar as telas em dispositivos móveis antes de qualquer aprovação.

## 5. Ordem de trabalho
### Fase 1 — Identidade da marca
- Registrar a imagem-mestra aprovada.
- Levantar os elementos visuais observáveis.
- Medir cores e proporções a partir do arquivo original.
- Identificar tipografia ou registrar alternativas apenas para aprovação.
- Produzir as regras de uso e as aplicações permitidas.

### Fase 2 — Sistema visual
- Definir cores semânticas e tokens.
- Definir tipografia, escalas, espaçamentos, raios, sombras e ícones.
- Definir cabeçalho, navegação, cartões, campos, botões, tabelas e estados.
- Documentar responsividade e acessibilidade.

### Fase 3 — Telas padrão
- Definir primeiro a tela principal interna e os modelos estruturais comuns.
- Depois definir padrões de consulta, lançamento, detalhes e relatórios.
- Não confundir telas padrão com abas/módulos funcionais.

### Fase 4 — Implementação e validação
- Implementar os componentes a partir dos padrões aprovados.
- Conferir visualmente no celular e em diferentes alturas de tela.
- Corrigir a origem de conflitos de estilo; não empilhar remendos.
- Uma tela só será considerada aprovada após validação visual do usuário. Deploy ou teste técnico, isoladamente, não equivalem a aprovação visual.

## 6. Limites e controle de mudanças
- O CUVI não altera a identidade aprovada por conveniência técnica.
- Toda mudança na marca ou em seus elementos exige aprovação expressa do usuário.
- Decisões ainda não confirmadas devem ser marcadas como **PENDENTES DE DEFINIÇÃO**, nunca apresentadas como aprovadas.
- Cada etapa deve registrar evidência, arquivo alterado, versão e estado de aprovação.

## 7. Primeiro marco
**Marco 1 — Identidade visual registrada:** iniciado, aguardando a incorporação do arquivo original da marca ao repositório e a extração técnica dos seus parâmetros.

**Critério de conclusão:** manual da marca atualizado com especificações verificadas e aprovadas pelo usuário, sem substituir ou redesenhar a identidade original.


## 8. Implementação técnica do ícone aprovado — 19/12/2026

A arte do ícone aprovada em 15/12/2026 foi recuperada da seção 14 do arquivo de referência `EdGastos_Identidade_Visual_Manual_Tecnico_v0.4(1).docx`, preservando o símbolo EG azul-marinho e verde, o gráfico crescente, a seta ascendente e o quadrado branco arredondado. A arte foi convertida para um SVG auto-contido em `assets/app-icon.svg`, com a imagem incorporada como dado interno, eliminando a dependência de uma imagem externa que poderia não ser carregada pelo gerador do ícone PWA.

O manifesto continua declarando o SVG como ícone `sizes: any`. O service worker foi atualizado para o cache `edgastos-shell-v2`, para que o navegador busque a versão nova do ativo em vez de reutilizar o cache anterior.

**Branch de trabalho:** `cuvi/primeira-etapa-icone-aprovado`.  
**Commits:** `95c2a6029374ea81af92227171bc9f783ab308f3` (SVG auto-contido) e `5af34ece3e587ee6395e0fb52a731869b2f2e31e` (cache v2).

**Estado:** implementação preparada na branch de trabalho; ainda não incorporada à `main` nem publicada no Firebase Hosting. A validação de instalação e atualização do ícone no Android real permanece pendente. Não declarar a etapa concluída até CI, deploy e confirmação no dispositivo.
