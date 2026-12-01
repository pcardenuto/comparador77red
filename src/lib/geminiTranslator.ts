import { GoogleGenAI } from '@google/genai';
import type {
  ExtractedSentence,
  GeminiModelOption,
  PageExtraction,
  RpgRuleItem,
  SentenceTranslation,
  SlangOrLoreItem,
  TranslatedPageRecord,
  TranslationStyleMode,
} from '../types';

const CHUNK_TRANSLATION_SCHEMA = {
  type: 'object',
  properties: {
    translations: {
      type: 'array',
      description: 'Exactly one 1:1 translation item for every input sid, in the same order.',
      items: {
        type: 'object',
        properties: {
          sid: {
            type: 'string',
            description: 'Must match the exact sid from the input list.',
          },
          pt: {
            type: 'string',
            description: 'Natural, faithful 1:1 Portuguese (PT-BR) translation of this exact sentence.',
          },
          literalPt: {
            type: 'string',
            description: 'Literal word-order / structural PT-BR gloss to help compare English construction.',
          },
          grammarNote: {
            type: 'string',
            description: 'Concise PT-BR note explaining idioms, phrasal verbs, slang, syntax, or cross-page continuation.',
          },
          detectedTerms: {
            type: 'array',
            items: { type: 'string' },
            description: 'Exact English slang, lore, or RPG terms appearing in this sentence (if any).',
          },
        },
        required: ['sid', 'pt', 'literalPt', 'grammarNote', 'detectedTerms'],
      },
    },
  },
  required: ['translations'],
};

const PAGE_ENRICHMENT_SCHEMA = {
  type: 'object',
  properties: {
    pageOverviewPt: {
      type: 'string',
      description: '1 to 2 concise sentences in PT-BR summarizing what happens or what rule is presented on this page.',
    },
    slangAndLore: {
      type: 'array',
      description: 'Streetslang, Cyberpunk lore references, factions, MegaCorps, cyberware, or idioms appearing on this page.',
      items: {
        type: 'object',
        properties: {
          term: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Streetslang', 'Lore & Facções', 'Cyberware & Tech', 'Expressão / Idiom'],
          },
          equivalentPt: { type: 'string' },
          explanation: { type: 'string' },
          relatedSid: { type: 'string' },
        },
        required: ['term', 'category', 'equivalentPt', 'explanation'],
      },
    },
    rpgRules: {
      type: 'array',
      description: 'Game mechanics, STATs, skills, acronyms (DV, SP, ROF, d10, Actions), or table rules found on this page.',
      items: {
        type: 'object',
        properties: {
          acronymOrTerm: { type: 'string' },
          namePt: { type: 'string' },
          mechanicsExplanation: { type: 'string' },
          relatedSid: { type: 'string' },
        },
        required: ['acronymOrTerm', 'namePt', 'mechanicsExplanation'],
      },
    },
  },
  required: ['pageOverviewPt', 'slangAndLore', 'rpgRules'],
};

function buildStyleInstruction(style: TranslationStyleMode): string {
  if (style === 'rpg_hybrid') {
    return `ESTILO HÍBRIDO PARA RPG (RECOMENDADO):
- Traduza a narrativa e as explicações para um Português Brasileiro (PT-BR) natural, elegante e fiel ao tom noir/cyberpunk de Mike Pondsmith.
- Mantenha termos técnicos essenciais de ficha/regra e gírias icônicas ancorados ao inglês quando ajudar o leitor que está com o livro físico em inglês aberto (ex.: "Netrunner", "Solo", "Fixer", "Medtech", "Edgerunner", "Cyberware", "Cyberdeck", "Meatspace", "Lifepath", "Black ICE", "Trauma Team", "Soulkiller", "Screamsheet", "Choomba", "DV", "ROF", "SP"). Quando traduzir um conceito técnico na primeira menção ou onde fizer sentido, você pode usar ancoragem leve ou manter o jargão consagrado.`;
  }
  if (style === 'adapted_pt') {
    return `ESTILO ADAPTADO EM PT-BR:
- Traduza e adapte tudo com fluidez para o Português Brasileiro, incluindo gírias e jargões, preservando apenas nomes próprios de personagens, corporações e marcas.`;
  }
  return `ESTILO DIDÁTICO / ESTUDO DO IDIOMA:
- Priorize uma tradução bem próxima da construção do inglês original, facilitando mapear cada cláusula e vocabulário 1:1.`;
}

function getAllSentences(extraction: PageExtraction): ExtractedSentence[] {
  const all: ExtractedSentence[] = [];
  for (const b of extraction.blocks) {
    for (const s of b.sentences) {
      all.push(s);
    }
  }
  return all;
}

export async function translateAndVerifyPage1to1(params: {
  apiKey: string;
  model: GeminiModelOption;
  style: TranslationStyleMode;
  extraction: PageExtraction;
  onProgress?: (stage: string) => void;
}): Promise<TranslatedPageRecord> {
  const { apiKey, model, style, extraction, onProgress } = params;
  if (!apiKey.trim()) {
    throw new Error('Configure sua chave da Gemini API no módulo de Configurações (⚙️) para traduzir novas páginas.');
  }

  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
  const flatSentences = getAllSentences(extraction);

  if (flatSentences.length === 0) {
    return {
      pdfPage: extraction.pdfPage,
      bookPage: extraction.bookPage,
      modelUsed: model,
      translatedAt: new Date().toISOString(),
      integrityStatus: 'verified_1to1',
      verifiedCount: 0,
      totalCount: 0,
      pageOverviewPt: 'Página visual / ilustração de página inteira sem blocos de texto extraíveis.',
      sentences: {},
      slangAndLore: [],
      rpgRules: [],
    };
  }

  const systemInstruction = `Você é um tradutor editorial especialista em Cyberpunk RED (R. Talsorian Games) e linguista comparativo EN ⇄ PT-BR.
REGRAS INVIOLÁVEIS DE INTEGRIDADE 1:1:
1. Você receberá uma lista JSON de sentenças imutáveis extraídas da Página ${extraction.bookPage} do livro físico (PDF #${extraction.pdfPage}).
2. JAMAIS invente fatos, jamais resuma, jamais funda duas sentenças e jamais pule nenhum "sid".
3. Para CADA objeto de entrada {"sid", "en"}, devolva EXATAMENTE um objeto correspondente com o MESMO "sid".
4. Se a primeira ou a última sentença da página estiver cortada ao meio por quebra de página física, traduza APENAS as palavras presentes naquela "sid", usando os campos de contexto vizinho (READ_ONLY_PREV_PAGE_TAIL / READ_ONLY_NEXT_PAGE_HEAD) apenas para acertar o sentido gramatical e concordância.
${buildStyleInstruction(style)}`;

  // Chunk into batches of 18 sentences so every single sentence gets maximum attention and fast parallel execution
  const CHUNK_SIZE = 18;
  const chunks: ExtractedSentence[][] = [];
  for (let i = 0; i < flatSentences.length; i += CHUNK_SIZE) {
    chunks.push(flatSentences.slice(i, i + CHUNK_SIZE));
  }

  onProgress?.(
    `Traduzindo ${flatSentences.length} sentenças 1:1 (${chunks.length} ${chunks.length === 1 ? 'bloco' : 'blocos paralelos'})...`
  );

  const sentenceMap: Record<string, SentenceTranslation> = {};

  const translateChunk = async (chunk: ExtractedSentence[], chunkIdx: number) => {
    const promptPayload = {
      bookPage: extraction.bookPage,
      pdfPage: extraction.pdfPage,
      chapterHeader: extraction.runningHeader || 'Cyberpunk RED Corebook',
      READ_ONLY_PREV_PAGE_TAIL_DO_NOT_TRANSLATE:
        chunkIdx === 0 ? extraction.prevTailContext : chunk[0] ? '' : '',
      READ_ONLY_NEXT_PAGE_HEAD_DO_NOT_TRANSLATE:
        chunkIdx === chunks.length - 1 ? extraction.nextHeadContext : '',
      sentencesToTranslate1to1: chunk.map((s) => ({ sid: s.sid, en: s.en })),
    };

    const interaction = await ai.interactions.create({
      model,
      system_instruction: systemInstruction,
      input: JSON.stringify(promptPayload),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CHUNK_TRANSLATION_SCHEMA,
      },
    });

    const rawText = interaction.output_text || '{"translations":[]}';
    const parsed = JSON.parse(rawText) as { translations: SentenceTranslation[] };
    for (const item of parsed.translations || []) {
      if (item && item.sid && item.pt?.trim()) {
        sentenceMap[item.sid] = {
          sid: item.sid,
          pt: item.pt.trim(),
          literalPt: (item.literalPt || item.pt).trim(),
          grammarNote: (item.grammarNote || '').trim(),
          detectedTerms: Array.isArray(item.detectedTerms) ? item.detectedTerms : [],
        };
      }
    }
  };

  // Run sentence chunks + page-level Streetslang/Lore/Rules radar in parallel!
  const enrichmentPromise = (async () => {
    const fullPageText = flatSentences.map((s) => `[${s.sid}] ${s.en}`).join('\n');
    const interaction = await ai.interactions.create({
      model,
      system_instruction: `Você é um especialista no universo Cyberpunk RED (lore de 2013–2045, Streetslang de Night City, expressões idiomáticas em inglês e regras do sistema Interlock). Analise o texto exato desta página e extraia:
1) Um resumo curto (1-2 frases em PT-BR) do que esta página apresenta.
2) Os termos mais relevantes de Streetslang, Lore/Facções/Corporações, Cyberware/Tech e Expressões Idiomáticas difíceis presentes NESTA página, explicando o contexto real no universo Cyberpunk RED para quem não conhece as referências.
3) As mecânicas de jogo, siglas (DV, ROF, SP, STATs, Actions, dados) ou regras de RPG mencionadas NESTA página (se for página puramente ficcional sem regras, retorne array vazio em rpgRules).`,
      input: `Página do Livro: ${extraction.bookPage} (${extraction.runningHeader})\n\n${fullPageText}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PAGE_ENRICHMENT_SCHEMA,
      },
    });
    const raw = interaction.output_text || '{}';
    return JSON.parse(raw) as {
      pageOverviewPt?: string;
      slangAndLore?: SlangOrLoreItem[];
      rpgRules?: RpgRuleItem[];
    };
  })();

  await Promise.all(chunks.map((c, idx) => translateChunk(c, idx)));
  const enrichment = await enrichmentPromise;

  // Deterministic 1:1 Verification & Micro-Repair Pass!
  const missingSentences = flatSentences.filter(
    (s) => !sentenceMap[s.sid] || !sentenceMap[s.sid].pt.trim()
  );

  let integrityStatus: 'verified_1to1' | 'repaired_1to1' = 'verified_1to1';

  if (missingSentences.length > 0) {
    onProgress?.(
      `Revisão 1:1 detectou ${missingSentences.length} sentença(s) pendente(s). Executando reparo cirúrgico...`
    );
    await translateChunk(missingSentences, 0);
    integrityStatus = 'repaired_1to1';
  }

  const verifiedCount = flatSentences.filter((s) => Boolean(sentenceMap[s.sid]?.pt)).length;

  return {
    pdfPage: extraction.pdfPage,
    bookPage: extraction.bookPage,
    modelUsed: model,
    translatedAt: new Date().toISOString(),
    integrityStatus,
    verifiedCount,
    totalCount: flatSentences.length,
    pageOverviewPt:
      enrichment.pageOverviewPt ||
      `Página ${extraction.bookPage} traduzida e alinhada sentença por sentença (1:1).`,
    sentences: sentenceMap,
    slangAndLore: enrichment.slangAndLore || [],
    rpgRules: enrichment.rpgRules || [],
  };
}

export async function testGeminiConnection(apiKey: string, model: GeminiModelOption): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
  const res = await ai.interactions.create({
    model,
    input: 'Responda apenas: OK // NETARCH ONLINE',
    store: false,
  });
  return (res.output_text || 'OK').trim();
}
