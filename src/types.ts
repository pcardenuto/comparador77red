export type BlockKind =
  | 'heading'
  | 'subheading'
  | 'paragraph'
  | 'sidebar'
  | 'list_item';

export interface ExtractedSentence {
  sid: string;
  index: number;
  en: string;
}

export interface ExtractedBlock {
  blockId: string;
  kind: BlockKind;
  column: 'full' | 'left' | 'right';
  sentences: ExtractedSentence[];
}

export interface PageExtraction {
  pdfPage: number;
  bookPage: number;
  runningHeader: string;
  blocks: ExtractedBlock[];
  totalSentences: number;
  prevTailContext: string;
  nextHeadContext: string;
}

export interface SentenceTranslation {
  sid: string;
  pt: string;
  literalPt: string;
  grammarNote: string;
  detectedTerms: string[];
}

export type LoreCategory =
  | 'Streetslang'
  | 'Lore & Facções'
  | 'Cyberware & Tech'
  | 'Expressão / Idiom';

export interface SlangOrLoreItem {
  term: string;
  category: LoreCategory;
  equivalentPt: string;
  explanation: string;
  relatedSid?: string;
}

export interface RpgRuleItem {
  acronymOrTerm: string;
  namePt: string;
  mechanicsExplanation: string;
  relatedSid?: string;
}

export interface TranslatedPageRecord {
  pdfPage: number;
  bookPage: number;
  modelUsed: string;
  translatedAt: string;
  integrityStatus: 'verified_1to1' | 'repaired_1to1' | 'seed_verified';
  verifiedCount: number;
  totalCount: number;
  pageOverviewPt: string;
  sentences: Record<string, SentenceTranslation>;
  slangAndLore: SlangOrLoreItem[];
  rpgRules: RpgRuleItem[];
}

export interface VocabEntry {
  id: string;
  type: 'sentence' | 'term';
  en: string;
  pt: string;
  literalOrCategory?: string;
  note?: string;
  bookPage: number;
  pdfPage: number;
  chapterLabel: string;
  savedAt: string;
}

export interface PageNote {
  pdfPage: number;
  bookPage: number;
  content: string;
  tags: string[];
  updatedAt: string;
}

export type TranslationStyleMode = 'rpg_hybrid' | 'adapted_pt' | 'literal_study';

export type GeminiModelOption =
  | 'gemini-4-hydrogen'
  | 'gemini-4-argon'
  | 'gemini-4-carbon'
  | 'gemini-3.5-flash-lite'
  | 'gemini-3.1-flash-lite';

export interface AppSettings {
  geminiApiKey: string;
  model: GeminiModelOption;
  fallbackOnRateLimit: boolean;
  translationStyle: TranslationStyleMode;
  autoTranslateOnNavigate: boolean;
  fontScale: number;
  fontFamily: 'serif' | 'sans';
  theme: 'cyber_dark' | 'paper_light';
  blindStudyMode: boolean;
  showPdfDrawer: boolean;
  ttsRate: number;
  gistToken: string;
  gistId: string;
  lastSyncedAt?: string;
}

export type ActiveModuleId =
  | 'dissector'
  | 'slang_lore'
  | 'rpg_rules'
  | 'vocab'
  | 'notes'
  | 'settings'
  | null;

export interface TocSection {
  id: string;
  titleEn: string;
  titlePt: string;
  pdfPage: number;
  bookPage: number;
  kind: 'story' | 'lore' | 'rules' | 'gear' | 'gm' | 'reference';
  children?: Array<{
    titleEn: string;
    titlePt: string;
    pdfPage: number;
    bookPage: number;
  }>;
}
