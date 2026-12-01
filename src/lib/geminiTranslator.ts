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

const UNIFIED_PAGE_SCHEMA = {
  type: 'object',
  properties: {
    pageOverviewPt: {
      type: 'string',
      description: '1 to 2 concise sentences in PT-BR summarizing what happens or what rule is presented on this page.',
    },
    translations: {
      type: 'array',
      description: 'Exactly one 1:1 translation item for every input sid, in the exact same order.',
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
            description: 'Literal structural PT-BR gloss (for short 1-3 word phrases, repeat pt).',
          },
          grammarNote: {
            type: 'string',
            description: 'Concise PT-BR note explaining idioms, phrasal verbs, slang, or syntax. Return empty string "" for simple self-explanatory sentences.',
          },
          detectedTerms: {
            type: 'array',
            items: { type: 'string' },
            description: 'Exact English slang, lore, or RPG terms appearing in this sentence (empty array if none).',
          },
        },
        required: ['sid', 'pt', 'literalPt', 'grammarNote', 'detectedTerms'],
      },
    },
    slangAndLore: {
      type: 'array',
      description: 'Up to 8 key Streetslang terms, Cyberpunk lore references, factions, MegaCorps, cyberware, or idioms appearing on this page.',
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
      description: 'Game mechanics, STATs, skills, acronyms (DV, SP, ROF, d10, Actions), or table rules found on this page (empty array if pure narrative).',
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
  required: ['pageOverviewPt', 'translations', 'slangAndLore', 'rpgRules'],
};

const REPAIR_SCHEMA = {
  type: 'object',
  properties: {
    translations: UNIFIED_PAGE_SCHEMA.properties.translations,
  },
  required: ['translations'],
};

function buildStyleInstruction(style: TranslationStyleMode): string {
  if (style === 'rpg_hybrid') {
    return `ESTILO HÍBRIDO PARA RPG (RECOMENDADO):
- Traduza a narrativa e as explicações para um Português Brasileiro (PT-BR) natural, elegante e fiel ao tom noir/cyberpunk de Mike Pondsmith.
- Mantenha termos técnicos essenciais de ficha/regra e gírias icônicas ancorados ao inglês quando ajudar o leitor que está com o livro físico em inglês aberto (ex.: "Netrunner", "Solo", "Fixer", "Medtech", "Edgerunner", "Cyberware", "Cyberdeck", "Meatspace", "Lifepath", "Black ICE", "Trauma Team", "Soulkiller", "Screamsheet", "Choomba", "DV", "ROF", "SP").`;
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

function isRateLimitError(err: unknown): { is429: boolean; waitSeconds: number } {
  const msg = err instanceof Error ? err.message : String(err);
  const is429 =
    msg.includes('429') ||
    /rate limit/i.test(msg) ||
    /RESOURCE_EXHAUSTED/i.test(msg) ||
    /quota/i.test(msg);

  if (!is429) return { is429: false, waitSeconds: 0 };

  const matchSec = msg.match(/retry in\s+(\d+(?:\.\d+)?)\s*s/i);
  const parsed = matchSec ? Math.ceil(parseFloat(matchSec[1])) + 1 : 12;
  return { is429: true, waitSeconds: Math.min(Math.max(parsed, 4), 65) };
}

export class TranslationAbortedError extends Error {
  constructor() {
    super('Tradução cancelada pelo usuário.');
    this.name = 'TranslationAbortedError';
  }
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new TranslationAbortedError();
  }
}

async function sleepWithCountdown(
  seconds: number,
  prefixMsg: string,
  onProgress?: (stage: string) => void,
  signal?: AbortSignal
): Promise<void> {
  for (let rem = seconds; rem > 0; rem--) {
    throwIfAborted(signal);
    onProgress?.(`${prefixMsg} (${rem}s)...`);
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }, 1000);
      const onAbort = () => {
        clearTimeout(timer);
        reject(new TranslationAbortedError());
      };
      signal?.addEventListener('abort', onAbort, { once: true });
    });
  }
}

async function callWithFreeTierGuard<T>(params: {
  primaryModel: GeminiModelOption;
  fallbackOnRateLimit: boolean;
  onProgress?: (stage: string) => void;
  signal?: AbortSignal;
  execute: (modelToUse: GeminiModelOption) => Promise<{ data: T; modelUsed: GeminiModelOption }>;
}): Promise<{ data: T; modelUsed: GeminiModelOption }> {
  const { primaryModel, fallbackOnRateLimit, onProgress, signal, execute } = params;

  const fallbackChain: GeminiModelOption[] = [primaryModel];
  if (fallbackOnRateLimit) {
    if (primaryModel !== 'gemini-3.5-flash-lite') fallbackChain.push('gemini-3.5-flash-lite');
    if (primaryModel !== 'gemini-3.1-flash-lite') fallbackChain.push('gemini-3.1-flash-lite');
  }

  let lastErr: unknown = null;

  for (let i = 0; i < fallbackChain.length; i++) {
    throwIfAborted(signal);
    const candidateModel = fallbackChain[i];
    try {
      if (i > 0) {
        onProgress?.(
          `Limite de 5 req/min atingido no modelo principal — alternando para ${candidateModel} (cota gratuita maior)...`
        );
      }
      const res = await execute(candidateModel);
      throwIfAborted(signal);
      return res;
    } catch (err) {
      if (err instanceof TranslationAbortedError || signal?.aborted) {
        throw new TranslationAbortedError();
      }
      lastErr = err;
      const rl = isRateLimitError(err);
      if (!rl.is429) throw err;
    }
  }

  for (let attempt = 1; attempt <= 2; attempt++) {
    throwIfAborted(signal);
    const rl = isRateLimitError(lastErr);
    const waitSec = rl.waitSeconds || 12;
    await sleepWithCountdown(
      waitSec,
      '⏳ Aguardando renovação automática do minuto gratuito (Free Tier)',
      onProgress,
      signal
    );
    throwIfAborted(signal);
    onProgress?.('Retomando tradução 1:1 da página...');
    try {
      const targetModel = fallbackOnRateLimit ? 'gemini-3.5-flash-lite' : primaryModel;
      const res = await execute(targetModel);
      throwIfAborted(signal);
      return res;
    } catch (err) {
      if (err instanceof TranslationAbortedError || signal?.aborted) {
        throw new TranslationAbortedError();
      }
      lastErr = err;
      if (!isRateLimitError(err).is429) throw err;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error('Limite de requisições gratuitas por minuto atingido temporariamente. Aguarde alguns segundos e tente novamente.');
}

export async function translateAndVerifyPage1to1(params: {
  apiKey: string;
  model: GeminiModelOption;
  fallbackOnRateLimit?: boolean;
  style: TranslationStyleMode;
  extraction: PageExtraction;
  onProgress?: (stage: string) => void;
  signal?: AbortSignal;
}): Promise<TranslatedPageRecord> {
  const {
    apiKey,
    model,
    fallbackOnRateLimit = true,
    style,
    extraction,
    onProgress,
    signal,
  } = params;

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
1. Você receberá todas as sentenças imutáveis extraídas da Página ${extraction.bookPage} do livro físico (PDF #${extraction.pdfPage}).
2. JAMAIS invente fatos, jamais resuma, jamais funda duas sentenças e jamais pule nenhum "sid".
3. Para CADA objeto de entrada {"sid", "en"}, devolva EXATAMENTE um objeto correspondente em "translations" com o MESMO "sid".
4. Se a primeira ou a última sentença da página estiver cortada ao meio por quebra de página física, traduza APENAS as palavras presentes naquela "sid", usando os campos de contexto vizinho (READ_ONLY_PREV_PAGE_TAIL / READ_ONLY_NEXT_PAGE_HEAD) apenas para acertar o sentido gramatical e concordância.
5. Além das traduções 1:1, preencha "pageOverviewPt", "slangAndLore" (gírias Streetslang, facções, corporações, cyberware e expressões idiomáticas da página) e "rpgRules" (siglas e mecânicas de jogo presentes na página, ou [] se for narrativa pura).
${buildStyleInstruction(style)}`;

  // SINGLE UNIFIED API REQUEST FOR THE ENTIRE PAGE (1 Page = 1 Request!)
  onProgress?.(`Traduzindo e revisando ${flatSentences.length} sentenças em 1 requisição unificada...`);

  const unifiedPayload = {
    bookPage: extraction.bookPage,
    pdfPage: extraction.pdfPage,
    chapterHeader: extraction.runningHeader || 'Cyberpunk RED Corebook',
    READ_ONLY_PREV_PAGE_TAIL_DO_NOT_TRANSLATE: extraction.prevTailContext,
    READ_ONLY_NEXT_PAGE_HEAD_DO_NOT_TRANSLATE: extraction.nextHeadContext,
    sentencesToTranslate1to1: flatSentences.map((s) => ({ sid: s.sid, en: s.en })),
  };

  const { data: unifiedResult, modelUsed } = await callWithFreeTierGuard({
    primaryModel: model,
    fallbackOnRateLimit,
    onProgress,
    signal,
    execute: async (activeModel) => {
      const interaction = await ai.interactions.create({
        model: activeModel,
        system_instruction: systemInstruction,
        input: JSON.stringify(unifiedPayload),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: UNIFIED_PAGE_SCHEMA,
        },
      });

      const rawText = interaction.output_text || '{}';
      const parsed = JSON.parse(rawText) as {
        pageOverviewPt?: string;
        translations?: SentenceTranslation[];
        slangAndLore?: SlangOrLoreItem[];
        rpgRules?: RpgRuleItem[];
      };
      return { data: parsed, modelUsed: activeModel };
    },
  });

  const sentenceMap: Record<string, SentenceTranslation> = {};
  for (const item of unifiedResult.translations || []) {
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

  // Deterministic 1:1 Verification & Micro-Repair Pass (only runs if the model skipped any sid)
  const missingSentences = flatSentences.filter(
    (s) => !sentenceMap[s.sid] || !sentenceMap[s.sid].pt.trim()
  );

  let integrityStatus: 'verified_1to1' | 'repaired_1to1' = 'verified_1to1';

  if (missingSentences.length > 0) {
    onProgress?.(
      `Revisão 1:1 detectou ${missingSentences.length} sentença(s) pendente(s). Reparo cirúrgico...`
    );
    const { data: repairResult } = await callWithFreeTierGuard({
      primaryModel: modelUsed,
      fallbackOnRateLimit,
      onProgress,
      signal,
      execute: async (activeModel) => {
        const interaction = await ai.interactions.create({
          model: activeModel,
          system_instruction: systemInstruction,
          input: JSON.stringify({
            bookPage: extraction.bookPage,
            sentencesToTranslate1to1: missingSentences.map((s) => ({ sid: s.sid, en: s.en })),
          }),
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: REPAIR_SCHEMA,
          },
        });
        const parsed = JSON.parse(interaction.output_text || '{"translations":[]}') as {
          translations: SentenceTranslation[];
        };
        return { data: parsed, modelUsed: activeModel };
      },
    });

    for (const item of repairResult.translations || []) {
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
    integrityStatus = 'repaired_1to1';
  }

  const verifiedCount = flatSentences.filter((s) => Boolean(sentenceMap[s.sid]?.pt)).length;

  return {
    pdfPage: extraction.pdfPage,
    bookPage: extraction.bookPage,
    modelUsed,
    translatedAt: new Date().toISOString(),
    integrityStatus,
    verifiedCount,
    totalCount: flatSentences.length,
    pageOverviewPt:
      unifiedResult.pageOverviewPt ||
      `Página ${extraction.bookPage} traduzida e alinhada sentença por sentença (1:1).`,
    sentences: sentenceMap,
    slangAndLore: unifiedResult.slangAndLore || [],
    rpgRules: unifiedResult.rpgRules || [],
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
