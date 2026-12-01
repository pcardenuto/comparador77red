import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppSettings,
  PageNote,
  TranslatedPageRecord,
  VocabEntry,
} from '../types';

interface CprComparatorDB extends DBSchema {
  pdfStore: {
    key: string;
    value: {
      id: string;
      fileName: string;
      data: ArrayBuffer;
      savedAt: string;
    };
  };
  pagesCache: {
    key: number;
    value: TranslatedPageRecord;
  };
  vocabDeck: {
    key: string;
    value: VocabEntry;
  };
  pageNotes: {
    key: number;
    value: PageNote;
  };
}

const DB_NAME = 'cpr_1to1_comparator_db_v2';
const SETTINGS_KEY = 'cpr_1to1_settings_v2';

export const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  model: 'gemini-4-hydrogen',
  fallbackOnRateLimit: true,
  translationStyle: 'rpg_hybrid',
  autoTranslateOnNavigate: false,
  fontScale: 1.04,
  fontFamily: 'serif',
  theme: 'cyber_dark',
  blindStudyMode: false,
  showPdfDrawer: false,
  ttsRate: 0.94,
  gistToken: '',
  gistId: '',
};

let dbPromise: Promise<IDBPDatabase<CprComparatorDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<CprComparatorDB>(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('pdfStore')) {
          db.createObjectStore('pdfStore', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('pagesCache')) {
          db.createObjectStore('pagesCache', { keyPath: 'pdfPage' });
        }
        if (!db.objectStoreNames.contains('vocabDeck')) {
          db.createObjectStore('vocabDeck', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('pageNotes')) {
          db.createObjectStore('pageNotes', { keyPath: 'pdfPage' });
        }
      },
    });
  }
  return dbPromise;
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(next: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export async function savePdfBinary(fileName: string, data: ArrayBuffer): Promise<void> {
  const db = await getDb();
  await db.put('pdfStore', {
    id: 'primary_corebook',
    fileName,
    data,
    savedAt: new Date().toISOString(),
  });
}

export async function loadPdfBinary(): Promise<{ fileName: string; data: ArrayBuffer } | null> {
  const db = await getDb();
  const entry = await db.get('pdfStore', 'primary_corebook');
  if (!entry) return null;
  return { fileName: entry.fileName, data: entry.data };
}

export async function getCachedPage(pdfPage: number): Promise<TranslatedPageRecord | undefined> {
  const db = await getDb();
  return db.get('pagesCache', pdfPage);
}

export async function getAllCachedPages(): Promise<TranslatedPageRecord[]> {
  const db = await getDb();
  return db.getAll('pagesCache');
}

export async function saveCachedPage(record: TranslatedPageRecord): Promise<void> {
  const db = await getDb();
  await db.put('pagesCache', record);
}

export async function getAllVocab(): Promise<VocabEntry[]> {
  const db = await getDb();
  const list = await db.getAll('vocabDeck');
  return list.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function upsertVocabEntry(entry: VocabEntry): Promise<void> {
  const db = await getDb();
  await db.put('vocabDeck', entry);
}

export async function removeVocabEntry(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('vocabDeck', id);
}

export async function getPageNote(pdfPage: number): Promise<PageNote | undefined> {
  const db = await getDb();
  return db.get('pageNotes', pdfPage);
}

export async function getAllPageNotes(): Promise<PageNote[]> {
  const db = await getDb();
  const list = await db.getAll('pageNotes');
  return list
    .filter((n) => n.content.trim().length > 0)
    .sort((a, b) => a.pdfPage - b.pdfPage);
}

export async function savePageNote(note: PageNote): Promise<void> {
  const db = await getDb();
  if (!note.content.trim()) {
    await db.delete('pageNotes', note.pdfPage);
    return;
  }
  await db.put('pageNotes', note);
}

export interface FullStudySnapshot {
  version: 2;
  exportedAt: string;
  pages: TranslatedPageRecord[];
  vocab: VocabEntry[];
  notes: PageNote[];
}

export async function buildStudySnapshot(): Promise<FullStudySnapshot> {
  const [pages, vocab, notes] = await Promise.all([
    getAllCachedPages(),
    getAllVocab(),
    getAllPageNotes(),
  ]);
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    pages,
    vocab,
    notes,
  };
}

export async function restoreStudySnapshot(snapshot: FullStudySnapshot): Promise<{
  pagesCount: number;
  vocabCount: number;
  notesCount: number;
}> {
  const db = await getDb();
  const tx = db.transaction(['pagesCache', 'vocabDeck', 'pageNotes'], 'readwrite');
  for (const p of snapshot.pages || []) {
    await tx.objectStore('pagesCache').put(p);
  }
  for (const v of snapshot.vocab || []) {
    await tx.objectStore('vocabDeck').put(v);
  }
  for (const n of snapshot.notes || []) {
    if (n.content?.trim()) {
      await tx.objectStore('pageNotes').put(n);
    }
  }
  await tx.done;
  return {
    pagesCount: snapshot.pages?.length || 0,
    vocabCount: snapshot.vocab?.length || 0,
    notesCount: snapshot.notes?.length || 0,
  };
}

export async function syncToGithubGist(
  token: string,
  existingGistId?: string
): Promise<{ gistId: string; syncedAt: string }> {
  const snapshot = await buildStudySnapshot();
  const payload = {
    description: 'Cyberpunk RED 1:1 Comparator — Sincronização Multi-Dispositivo (Privado)',
    public: false,
    files: {
      'cyberpunk_red_1to1_sync.json': {
        content: JSON.stringify(snapshot, null, 2),
      },
    },
  };

  const url = existingGistId
    ? `https://api.github.com/gists/${existingGistId.trim()}`
    : 'https://api.github.com/gists';
  const method = existingGistId ? 'PATCH' : 'POST';

  const res = await fetch(url, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Falha no GitHub Gist (${res.status}). Verifique seu Personal Access Token (escopo gist).`);
  }

  const data = await res.json();
  return {
    gistId: data.id,
    syncedAt: new Date().toISOString(),
  };
}

export async function pullFromGithubGist(
  token: string,
  gistId: string
): Promise<{ pagesCount: number; vocabCount: number; notesCount: number }> {
  const res = await fetch(`https://api.github.com/gists/${gistId.trim()}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token.trim() ? { Authorization: `Bearer ${token.trim()}` } : {}),
    },
  });

  if (!res.ok) {
    throw new Error(`Não foi possível baixar o Gist (${res.status}).`);
  }

  const data = await res.json();
  const fileObj = data.files?.['cyberpunk_red_1to1_sync.json'];
  if (!fileObj) {
    throw new Error('Arquivo cyberpunk_red_1to1_sync.json não encontrado neste Gist.');
  }

  let rawJson = fileObj.content;
  if (fileObj.truncated && fileObj.raw_url) {
    const rawRes = await fetch(fileObj.raw_url);
    rawJson = await rawRes.text();
  }

  const snapshot = JSON.parse(rawJson) as FullStudySnapshot;
  return restoreStudySnapshot(snapshot);
}

export function downloadAnkiCsv(vocab: VocabEntry[]): void {
  const header = ['Frente_EN', 'Verso_PT_BR', 'Notas_e_Contexto', 'Referencia_Livro'];
  const rows = vocab.map((v) => [
    `"${v.en.replace(/"/g, '""')}"`,
    `"${v.pt.replace(/"/g, '""')}"`,
    `"${[v.literalOrCategory, v.note].filter(Boolean).join(' — ').replace(/"/g, '""')}"`,
    `"Livro p. ${v.bookPage} (PDF #${v.pdfPage}) • ${v.chapterLabel.replace(/"/g, '""')}"`,
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cyberpunk_red_anki_vocab_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
