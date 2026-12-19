# EdGastos — Manual Técnico e de Identidade Visual
**Versão:** 0.5 — auditoria de 15/12/2026  
**Repositório:** `Edgarmello45/edgastos` | **Branch:** `main`  
**Produção:** https://edgastos-cd138.web.app/

## 1. Decisões oficiais que não podem ser alteradas sem aprovação
- A direção de marca aprovada é a **opção 1**. A opção 2 não foi aprovada.
- A construção da marca deve preservar o E reto, sem curvas, e o G com gráfico de crescimento integrado; a seta ascendente faz parte do próprio desenho do G.
- O arquivo de referência no repositório é `assets/edgastos-marca-oficial.png`. Não recriar a marca por texto, não trocar por alternativa e não reutilizar `logo-edgastos.png` (arquivo incorreto excluído da árvore atual).
- Paleta recuperada do manual visual aprovado: azul-marinho `#082B4C`, verde `#008F45`, verde vivo `#19B83A`, branco `#FFFFFF` e verde-claro `#EAF5EE`.
- Composição da tela: faixas curvas/degradês superiores e inferiores; área central clara; marca centralizada; campos de acesso limpos; botão principal em degradê verde; rodapé azul-marinho curvo com filete verde e gráfico de crescimento.
- Nome com “Ed” em azul-marinho e “Gastos” em verde; slogan da marca: **“Controle • Planeje • Realize”**. Rodapé institucional: **“Seu controle financeiro sempre com você.”**
- A referência visual indicada pelo usuário é a **imagem 3 do storyboard/manual da marca**. A fidelidade final deve ser aprovada contra essa referência, não contra versões improvisadas.
- O storyboard previa uma abertura/carregamento de aproximadamente 5 segundos antes do login. Esse fluxo ainda não está implementado.

## 2. Acesso e pessoas autorizadas
- O app foi concebido para controle financeiro pessoal.
- Decisão expressa do usuário: **Davi deve ter o mesmo acesso que o usuário**, incluindo aplicativo, Firebase e dados financeiros.
- O código atual ainda não implementa uma lista restrita de usuários/UIDs para esse acesso. O cadastro aberto por e-mail e senha não é um mecanismo suficiente para garantir que somente as pessoas autorizadas entrem. Não inserir dados financeiros reais até fechar esse controle.

## 3. Estado técnico conferido em 15/12/2026
| Área | Resultado |
|---|---|
| GitHub Actions / Firebase Hosting | Deploy do commit `5260593` concluído com sucesso; execução #7 |
| Arquivo oficial da marca | Presente em `assets/edgastos-marca-oficial.png` |
| Tela de login | HTML presente; caminho da imagem corrigido; fidelidade visual ainda depende de conferência no aparelho contra a imagem 3 |
| Painel | Módulos/atalhos aparecem; somente Uber tem implementação funcional parcial |
| Firebase Authentication | Integração de e-mail/senha no código; configuração real do provedor e teste de conta ainda pendentes |
| CUCS | Primeira camada implementada neste ciclo; testes automatizados adicionados. Não é certificação de segurança |
| Persistência Uber | Ainda usa `localStorage`; não sincroniza com Firebase |
| Firestore / regras | Não há implementação de Firestore nem regras versionadas no repositório |
| Outros módulos | Veículo, Pessoal, Casa, Cartões e Resumo geral ainda são placeholders |
| Biometria | Não implementada |
| Instalação PWA / ícone do aparelho | Ainda não implementada |
| Abertura de 5 segundos | Ainda não implementada |

## 4. CUCS — Central Unificada de Checagem
A CUCS passou a ter código compartilhado em `js/core/cucs.mjs`, integrado ao estado de autenticação e à validação da jornada Uber.

Checagens da primeira camada:
1. Configuração do Firebase.
2. Existência de sessão autenticada.
3. Conectividade detectada pelo navegador.
4. Disponibilidade de armazenamento local.
5. Estado da persistência remota.
6. Estado da revisão das regras de autorização.
7. Integridade da jornada Uber: data, horários, odômetro e valores.

**Limite importante:** persistência remota e regras de autorização continuam marcadas como pendentes. A CUCS sinaliza essas lacunas; não cria regras do Firebase, não prova isolamento de dados e não substitui testes de segurança. O resultado global só poderá ser considerado aprovado depois da integração do banco, das regras por usuário e dos testes de acesso permitido/negado.

Testes automatizados: `tests/cucs.test.mjs`. A publicação deve executar os testes antes do deploy.

## 5. Módulo Uber — regras confirmadas
- Quilometragem por odômetro: início e fim.
- Ganhos registrados como valores brutos, separados em Uber, 99 e particulares.
- Cálculos: distância, duração, bruto total, bruto por km e bruto por hora.
- Gastos de manutenção durante o trabalho fazem parte do escopo; lava-jato foi explicitamente excluído.
- Histórico atual é salvo no armazenamento local do navegador. Não é banco remoto nem backup.

## 6. Segurança e prevenção dos obstáculos anteriores
- A falha inicial de publicação foi causada pela ausência do secret de service account no GitHub Actions. O secret foi configurado pelo usuário e o deploy #7 foi concluído com sucesso. Nunca copiar o JSON privado para o repositório ou para mensagens.
- A configuração cliente do Firebase não é uma chave privada, mas sua API key deve ter restrições adequadas; autenticação não substitui regras de autorização.
- O repositório GitHub é público. A pasta `docs/**` foi adicionada à lista de exclusão do Firebase Hosting para evitar servir os manuais técnicos no site.
- Não usar `localStorage` para tratar histórico financeiro como sincronizado/seguro.
- Não anunciar versão pronta antes de testar login, autorização, regras de banco, persistência, falhas de rede e aparência no celular.

## 7. Critérios para liberação
- Conta restrita aos usuários autorizados (usuário e Davi).
- Firebase Authentication testado com contas autorizadas.
- Firestore e regras por UID implementados e testados com acesso permitido e negado.
- Histórico Uber migrado para persistência remota segura, sem perda dos dados locais.
- CUCS chamada por todos os módulos e cobrindo erros reais de leitura/gravação.
- Testes automatizados aprovados no CI.
- Conferência visual da tela no aparelho contra a imagem 3 do storyboard.
- Biometria, PWA/ícone e demais módulos implementados e testados antes de declarar o app completo.

## 8. Próximas pendências
1. Fechar identidade visual após conferência real da tela no celular.
2. Definir UIDs/e-mails autorizados para o usuário e Davi e remover cadastro público irrestrito.
3. Configurar Firestore e regras de segurança por usuário autorizado.
4. Migrar o histórico Uber com estratégia de preservação dos dados locais.
5. Expandir a CUCS para operações reais de persistência e autorização em todos os módulos.
6. Implementar os módulos restantes, biometria, PWA e fluxo de abertura.


## 9. AT — auditoria do ícone Android (19/12/2026)

A auditoria técnica foi executada sobre a branch `android/apk-primeira-compilacao`, commit `4ac04917958224706b7c8d5d2a7d02a68f711681`. O workflow Android `50529773296` concluiu com sucesso a preparação, geração de ícones nativos, sincronização Capacitor, compilação APK e inspeção do ícone dentro do APK. O APK extraído contém os recursos launcher raster em múltiplas densidades, XML adaptativo, foreground e background. A imagem extraída do pacote mostra a arte EG e não o ícone branco vazio.

**Causa raiz corrigida:** `assets/app-icon.svg` incorpora a imagem aprovada em WebP; o preparador anterior não reconhecia esse formato. `scripts/prepare-android.mjs` agora decodifica WebP e gera os PNGs de trabalho usados pelo Capacitor.

**Achado impeditivo para atualização:** comparação de certificados de dois APKs debug gerados em execuções GitHub diferentes revelou fingerprints SHA-256 distintos. São assinaturas Android Debug efêmeras, portanto não há garantia de atualização por cima da instalação existente. O artefato atual é apenas debug e não deve ser distribuído como atualização compatível.

**Pendências:** (1) keystore de release persistente, armazenado como segredo do GitHub Actions e nunca versionado; (2) lockfile `package-lock.json` para builds reproduzíveis; (3) APK release; (4) comparação de fingerprint entre builds e teste de atualização sem desinstalar; (5) confirmação visual no Samsung.

**Parecer:** correção do ícone no pacote Android APROVADA tecnicamente; distribuição/atualização Android permanece PENDENTE. Preservar Application ID `com.edgastos.app`. Não remover a instalação para mascarar divergência de assinatura. O relatório detalhado está em `docs/AT_ICON_ANDROID_2026-12-19.md`.
