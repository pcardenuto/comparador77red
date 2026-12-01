# Cyberpunk RED — Leitor & Comparador Bilíngue 1:1 (EN ⇄ PT-BR)

Leitor editorial e comparador 1:1 página por página projetado para acompanhar a leitura do livro físico de **Cyberpunk RED**, eliminando alucinações de tradução e decodificando gírias (*Streetslang*), referências de *lore* e mecânicas do sistema Interlock sob demanda.

## Destaques da Arquitetura

1. **Extração Determinística 1:1 (Zero Alucinação no Original):**
   - O texto em inglês nunca é reescrito pela IA. O extrator espacial (`src/lib/pdfExtractor.ts`) reconstrói as 2 colunas do livro, *drop-caps*, hifenizações de fim de linha e numeração real do rodapé impresso, travando cada sentença com um `sid` imutável.
2. **Tradução + Revisão Sob Demanda por Página (`@google/genai`):**
   - Ao abrir uma página nova, apenas as sentenças daquela página (com contexto somente-leitura das bordas vizinhas) são enviadas via **JSON Schema estrito**, com verificador pós-geração que repara automaticamente qualquer sentença faltante.
   - Uma vez traduzida, a página fica salva permanentemente em cache no **IndexedDB**.
3. **Interface Cyber-Editorial Limpa + 6 Módulos Sob Demanda:**
   - **🔬 Dissecador 1:1 & Pronúncia (TTS):** Tradução híbrida fluida vs. estrutura literal, gramática/idiomatismos e áudio em inglês.
   - **⚡ Radar Streetslang & Lore:** Gírias de Night City, corporações, facções e expressões culturais detectadas na página + Dicionário Geral.
   - **🎲 Guia Contextual de Regras RPG:** Siglas e mecânicas da página (`DV`, `SP`, `ROF`, `HUM`, *Actions*).
   - **⭐ Meu Vocabulário & Anki:** Modo Flashcard interativo + exportação `.csv` compatível com Anki.
   - **📝 Notas de Mesa por Página:** Anotações de campanha/mestre salvas automaticamente por página do livro físico.
   - **⚙️ Motor IA, PDF Offline & Nuvem (GitHub Gist):** Sincronização entre Mac, celular e tablet sem precisar de servidor backend.

---

## Como rodar localmente no seu Mac

```bash
npm install
npm run dev
```

*(No modo local, o arquivo PDF em `local-assets/cpr-corebook.pdf` — protegido pelo `.gitignore` — é carregado automaticamente).*

---

## Acesso Online (GitHub Pages — Celular, Tablet e PC)

🔗 **App Publicado:** https://pcardenuto.github.io/comparador77red/

O projeto já inclui `.gitignore` configurado (nenhum PDF protegido por direitos autorais nem chave de API é enviado ao repositório) e workflow automático do **GitHub Pages** (`.github/workflows/deploy.yml`).

### Como usar em qualquer aparelho:
1. Acesse https://pcardenuto.github.io/comparador77red/ no seu celular, tablet ou computador.
2. Na primeira abertura no aparelho, selecione seu arquivo PDF uma única vez (ele ficará salvo offline no `IndexedDB` daquele navegador).
3. No módulo **⚙️ Configurações & Nuvem**, insira sua chave da API Gemini e (opcionalmente) um token de **GitHub Gist** para sincronizar páginas traduzidas, vocabulário e notas entre todos os seus aparelhos!
