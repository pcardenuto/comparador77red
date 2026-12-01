import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Loader2,
  Moon,
  RefreshCw,
  Sparkles,
  Square,
  Sun,
} from 'lucide-react';

import type {
  ActiveModuleId,
  AppSettings,
  ExtractedSentence,
  PageExtraction,
  PageNote,
  SlangOrLoreItem,
  TranslatedPageRecord,
  VocabEntry,
} from './types';
import { BASE_STREETSLANG_DICTIONARY, findChapterForPdfPage } from './data/cyberpunkIndex';
import { extractPage1to1 } from './lib/pdfExtractor';
import { TranslationAbortedError, translateAndVerifyPage1to1 } from './lib/geminiTranslator';
import {
  getAllCachedPages,
  getAllPageNotes,
  getAllVocab,
  getCachedPage,
  getPageNote,
  loadPdfBinary,
  loadSettings,
  removeVocabEntry,
  saveCachedPage,
  savePageNote,
  savePdfBinary,
  saveSettings,
  upsertVocabEntry,
} from './lib/storage';
import { PdfDrawer } from './components/PdfDrawer';
import { TocModal } from './components/TocModal';
import { ModularDock } from './components/ModularDock';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(true);

  const [currentPdfPage, setCurrentPdfPage] = useState<number>(5); // Book Page 4 (Introduction)
  const [bookPageInput, setBookPageInput] = useState<string>('4');

  const [extraction, setExtraction] = useState<PageExtraction | null>(null);
  const [extractingPage, setExtractingPage] = useState(false);

  const [pageRecord, setPageRecord] = useState<TranslatedPageRecord | null>(null);
  const [cachedPagesSet, setCachedPagesSet] = useState<Set<number>>(new Set());

  const [translating, setTranslating] = useState(false);
  const [translateProgress, setTranslateProgress] = useState('');

  const [hoveredSid, setHoveredSid] = useState<string | null>(null);
  const [selectedSid, setSelectedSid] = useState<string | null>(null);
  const [highlightedTermFilter, setHighlightedTermFilter] = useState('');

  const [activeModule, setActiveModule] = useState<ActiveModuleId>(null);
  const [tocOpen, setTocOpen] = useState(false);

  const [vocabList, setVocabList] = useState<VocabEntry[]>([]);
  const [currentNote, setCurrentNote] = useState('');
  const [allNotes, setAllNotes] = useState<PageNote[]>([]);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const readerScrollRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const autoAttemptedPageRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  // Apply theme, font scale, font family, and blind study classes to document
  useEffect(() => {
    document.body.classList.toggle('theme-paper', settings.theme === 'paper_light');
    document.body.classList.toggle('blind-study', settings.blindStudyMode);
    document.documentElement.style.setProperty('--reading-scale', `${settings.fontScale}rem`);
    document.documentElement.style.setProperty(
      '--reading-font',
      settings.fontFamily === 'serif' ? 'var(--font-serif)' : 'var(--font-sans)'
    );
  }, [settings.theme, settings.blindStudyMode, settings.fontScale, settings.fontFamily]);

  const refreshMetadataStores = useCallback(async () => {
    const [allCached, vocab, notes] = await Promise.all([
      getAllCachedPages(),
      getAllVocab(),
      getAllPageNotes(),
    ]);
    setCachedPagesSet(new Set(allCached.map((p) => p.pdfPage)));
    setVocabList(vocab);
    setAllNotes(notes);
    const activeCached = await getCachedPage(currentPdfPage);
    setPageRecord(activeCached || null);
  }, [currentPdfPage]);

  // Initial boot: seed local verified pages (if in local dev), load PDF from IndexedDB or /__local_pdf
  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        // 1. Check dev-only seed cache (ignored in GitHub Pages where /__local_seed returns 404)
        try {
          const seedRes = await fetch('./__local_seed');
          if (seedRes.ok && seedRes.headers.get('content-type')?.includes('application/json')) {
            const seedMap = (await seedRes.json()) as Record<string, TranslatedPageRecord>;
            for (const key of Object.keys(seedMap)) {
              const rec = seedMap[key];
              const existing = await getCachedPage(rec.pdfPage);
              if (!existing) {
                await saveCachedPage(rec);
              }
            }
          }
        } catch {
          // Normal when running static GitHub Pages build
        }

        // 2. Load PDF from IndexedDB first, or fallback to dev /__local_pdf
        const storedPdf = await loadPdfBinary();
        if (storedPdf && storedPdf.data.byteLength > 1000) {
          const copy = storedPdf.data.slice(0);
          const doc = await pdfjsLib.getDocument({ data: new Uint8Array(copy) }).promise;
          if (mounted) {
            setPdfDoc(doc);
            setPdfFileName(storedPdf.fileName);
          }
        } else {
          try {
            const devPdfRes = await fetch('./__local_pdf');
            if (devPdfRes.ok && devPdfRes.headers.get('content-type')?.includes('pdf')) {
              const buf = await devPdfRes.arrayBuffer();
              await savePdfBinary('cpr-corebook-cyberpunk-red-v122.pdf', buf);
              const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise;
              if (mounted) {
                setPdfDoc(doc);
                setPdfFileName('cpr-corebook-cyberpunk-red-v122.pdf');
              }
            }
          } catch {
            // Static build on new device: user will select PDF once
          }
        }

        const [allCached, vocab, notes] = await Promise.all([
          getAllCachedPages(),
          getAllVocab(),
          getAllPageNotes(),
        ]);
        if (mounted) {
          setCachedPagesSet(new Set(allCached.map((p) => p.pdfPage)));
          setVocabList(vocab);
          setAllNotes(notes);
        }
      } finally {
        if (mounted) setLoadingPdf(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const handleUploadPdf = useCallback(
    async (file: File) => {
      setLoadingPdf(true);
      try {
        const buf = await file.arrayBuffer();
        await savePdfBinary(file.name, buf);
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise;
        setPdfDoc(doc);
        setPdfFileName(file.name);
        showToast(`PDF "${file.name}" (${doc.numPages} págs) salvo offline neste dispositivo!`);
      } catch {
        showToast('Erro ao abrir o arquivo PDF. Verifique se é um PDF válido.');
      } finally {
        setLoadingPdf(false);
      }
    },
    [showToast]
  );

  // Extract 1:1 deterministic text + load cached translation & note whenever currentPdfPage changes
  useEffect(() => {
    if (!pdfDoc) return;
    // Cancel any running translation from a previous page
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    autoAttemptedPageRef.current = null;

    let cancelled = false;
    setExtractingPage(true);

    (async () => {
      try {
        const [ext, cached, note] = await Promise.all([
          extractPage1to1(pdfDoc, currentPdfPage),
          getCachedPage(currentPdfPage),
          getPageNote(currentPdfPage),
        ]);
        if (cancelled) return;

        setExtraction(ext);
        setBookPageInput(String(ext.bookPage));
        setPageRecord(cached || null);
        setCurrentNote(note?.content || '');

        const firstSent = ext.blocks[0]?.sentences[0] || null;
        setSelectedSid(firstSent ? firstSent.sid : null);
        readerScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      } finally {
        if (!cancelled) setExtractingPage(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPdfPage]);

  const stopPageTranslation = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setTranslating(false);
    setTranslateProgress('');
    showToast('Tradução interrompida.');
  }, [showToast]);

  const runPageTranslation = useCallback(
    async (forceRetranslate = false) => {
      if (!extraction) return;
      if (!forceRetranslate && pageRecord) return;

      if (!settings.geminiApiKey.trim()) {
        setActiveModule('settings');
        showToast('Adicione sua chave da Gemini API nas Configurações (⚙️) para traduzir esta página!');
        return;
      }

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const targetPdfPage = extraction.pdfPage;

      setTranslating(true);
      setTranslateProgress('Iniciando tradução e verificação 1:1...');
      try {
        const record = await translateAndVerifyPage1to1({
          apiKey: settings.geminiApiKey,
          model: settings.model,
          fallbackOnRateLimit: settings.fallbackOnRateLimit,
          style: settings.translationStyle,
          extraction,
          onProgress: (stage) => {
            if (!controller.signal.aborted) setTranslateProgress(stage);
          },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        await saveCachedPage(record);
        if (currentPdfPage === targetPdfPage) {
          setPageRecord(record);
        }
        setCachedPagesSet((prev) => new Set(prev).add(record.pdfPage));
        showToast(
          `Página ${record.bookPage} traduzida (${record.verifiedCount}/${record.totalCount} sentenças 1:1 • ${record.modelUsed})!`
        );
      } catch (err) {
        if (err instanceof TranslationAbortedError || controller.signal.aborted) {
          return;
        }
        showToast(err instanceof Error ? err.message : 'Erro ao traduzir página com Gemini.');
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setTranslating(false);
          setTranslateProgress('');
        }
      }
    },
    [
      extraction,
      pageRecord,
      settings.geminiApiKey,
      settings.model,
      settings.fallbackOnRateLimit,
      settings.translationStyle,
      currentPdfPage,
      showToast,
    ]
  );

  // Auto-translate AT MOST ONCE per page turn if enabled and uncached (never infinite-loops on error/cancel)
  useEffect(() => {
    if (
      settings.autoTranslateOnNavigate &&
      settings.geminiApiKey.trim() &&
      extraction &&
      extraction.pdfPage === currentPdfPage &&
      !extractingPage &&
      !pageRecord &&
      !translating &&
      extraction.totalSentences > 0 &&
      autoAttemptedPageRef.current !== currentPdfPage
    ) {
      autoAttemptedPageRef.current = currentPdfPage;
      runPageTranslation(false);
    }
  }, [
    settings.autoTranslateOnNavigate,
    settings.geminiApiKey,
    extraction,
    currentPdfPage,
    extractingPage,
    pageRecord,
    translating,
    runPageTranslation,
  ]);

  // Keyboard shortcuts (Left/Right arrows to flip pages when not typing, Esc to close drawers)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        if (tocOpen) setTocOpen(false);
        else if (activeModule) setActiveModule(null);
        return;
      }

      if (isTyping || !pdfDoc) return;
      if (e.key === 'ArrowLeft' && currentPdfPage > 1) {
        setCurrentPdfPage((p) => p - 1);
      } else if (e.key === 'ArrowRight' && currentPdfPage < pdfDoc.numPages) {
        setCurrentPdfPage((p) => p + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pdfDoc, currentPdfPage, tocOpen, activeModule]);

  const chapterMeta = useMemo(() => findChapterForPdfPage(currentPdfPage), [currentPdfPage]);
  const bookPage = extraction?.bookPage ?? Math.max(0, currentPdfPage - 1);

  const flatSentencesMap = useMemo(() => {
    const map = new Map<string, ExtractedSentence>();
    if (!extraction) return map;
    for (const b of extraction.blocks) {
      for (const s of b.sentences) {
        map.set(s.sid, s);
      }
    }
    return map;
  }, [extraction]);

  const selectedSentence = selectedSid ? flatSentencesMap.get(selectedSid) || null : null;
  const selectedTranslation =
    selectedSid && pageRecord ? pageRecord.sentences[selectedSid] || null : null;

  // Build regex for subtle inline term highlighting on the current page
  const termRegex = useMemo(() => {
    const terms = new Set<string>();
    for (const item of pageRecord?.slangAndLore || []) {
      const clean = item.term.split('/')[0].replace(/\(.*?\)/g, '').trim();
      if (clean.length >= 4) terms.add(clean);
    }
    for (const item of BASE_STREETSLANG_DICTIONARY) {
      const clean = item.term.split('/')[0].replace(/\(.*?\)/g, '').trim();
      if (clean.length >= 4) terms.add(clean);
    }
    const sorted = Array.from(terms).sort((a, b) => b.length - a.length);
    if (sorted.length === 0) return null;
    return new RegExp(`\\b(${sorted.map(escapeRegExp).join('|')})\\b`, 'gi');
  }, [pageRecord]);

  const renderEnglishWithTerms = (sent: ExtractedSentence) => {
    if (!termRegex) return sent.en;
    const parts = sent.en.split(termRegex);
    if (parts.length === 1) return sent.en;

    return parts.map((part, idx) => {
      if (idx % 2 === 1) {
        return (
          <span
            key={idx}
            className="inline-term"
            title={`Inspecionar termo: ${part}`}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedSid(sent.sid);
              setHighlightedTermFilter(part);
              setActiveModule('slang_lore');
            }}
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  const handleBookPageJump = (rawVal: string) => {
    if (!pdfDoc) return;
    const parsed = parseInt(rawVal, 10);
    if (Number.isNaN(parsed)) return;
    // Book Page N corresponds to PDF Page N + 1 (clamped 1..numPages)
    const targetPdf = parsed <= 0 ? 1 : Math.min(pdfDoc.numPages, parsed + 1);
    setCurrentPdfPage(targetPdf);
  };

  const handleToggleModule = (mod: Exclude<ActiveModuleId, null>) => {
    setActiveModule((prev) => (prev === mod ? null : mod));
  };

  const handleSaveSentenceVocab = async () => {
    if (!selectedSentence) return;
    const entry: VocabEntry = {
      id: `sent_${selectedSentence.sid}`,
      type: 'sentence',
      en: selectedSentence.en,
      pt: selectedTranslation?.pt || '(Traduza a página para preencher o verso em PT-BR)',
      literalOrCategory: selectedTranslation?.literalPt,
      note: selectedTranslation?.grammarNote,
      bookPage,
      pdfPage: currentPdfPage,
      chapterLabel: chapterMeta.chapter.titlePt,
      savedAt: new Date().toISOString(),
    };
    await upsertVocabEntry(entry);
    setVocabList(await getAllVocab());
    showToast('Sentença 1:1 salva no Meu Vocabulário!');
  };

  const handleSaveTermVocab = async (item: SlangOrLoreItem) => {
    const entry: VocabEntry = {
      id: `term_${item.term.toLowerCase().replace(/\s+/g, '_')}`,
      type: 'term',
      en: item.term,
      pt: item.equivalentPt,
      literalOrCategory: item.category,
      note: item.explanation,
      bookPage,
      pdfPage: currentPdfPage,
      chapterLabel: chapterMeta.chapter.titlePt,
      savedAt: new Date().toISOString(),
    };
    await upsertVocabEntry(entry);
    setVocabList(await getAllVocab());
    showToast(`"${item.term}" salvo no Meu Vocabulário!`);
  };

  const handleRemoveVocab = async (id: string) => {
    await removeVocabEntry(id);
    setVocabList(await getAllVocab());
  };

  const handleChangeNote = async (val: string) => {
    setCurrentNote(val);
    await savePageNote({
      pdfPage: currentPdfPage,
      bookPage,
      content: val,
      tags: [],
      updatedAt: new Date().toISOString(),
    });
    setAllNotes(await getAllPageNotes());
  };

  return (
    <div className="cpr-app">
      {/* SINGLE CLEAN EDITORIAL TOPBAR */}
      <header className="cpr-topbar">
        <div className="topbar-left">
          <span className="brand-mark">RED // 1:1</span>

          {pdfDoc && (
            <button
              className="chapter-trigger-btn"
              onClick={() => setTocOpen(true)}
              title="Abrir Sumário Completo ( Capítulos, Roles e Regras )"
            >
              <BookOpen size={14} color="var(--accent-red)" style={{ flexShrink: 0 }} />
              <span className="chapter-trigger-label">
                {chapterMeta.sub ? `${chapterMeta.chapter.titlePt.split('—')[0].trim()} › ${chapterMeta.sub.titlePt}` : chapterMeta.chapter.titlePt}
              </span>
            </button>
          )}
        </div>

        {pdfDoc && (
          <div className="topbar-center">
            <div className="page-nav-pill">
              <button
                className="icon-btn"
                disabled={currentPdfPage <= 1}
                onClick={() => setCurrentPdfPage((p) => Math.max(1, p - 1))}
                title="Página anterior (Seta ←)"
              >
                <ChevronLeft size={16} />
              </button>

              <form
                className="book-page-field"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleBookPageJump(bookPageInput);
                }}
              >
                <span>Livro p.</span>
                <input
                  type="text"
                  inputMode="numeric"
                  className="book-page-input"
                  value={bookPageInput}
                  onChange={(e) => setBookPageInput(e.target.value)}
                  onBlur={() => handleBookPageJump(bookPageInput)}
                  aria-label="Número da página impressa no livro físico"
                />
                <span className="pdf-page-sub" title={`Página ${currentPdfPage} de ${pdfDoc.numPages} no arquivo PDF`}>
                  (PDF #{currentPdfPage})
                </span>
              </form>

              <button
                className="icon-btn"
                disabled={currentPdfPage >= pdfDoc.numPages}
                onClick={() => setCurrentPdfPage((p) => Math.min(pdfDoc.numPages, p + 1))}
                title="Próxima página (Seta →)"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* 1:1 STATUS OR TRANSLATE CTA */}
            {translating ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button className="btn-primary-translate" disabled>
                  <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                  <span>Traduzindo...</span>
                </button>
                <button
                  className="icon-btn"
                  style={{ border: '1px solid var(--accent-red)', color: 'var(--accent-red)', padding: '5px 10px' }}
                  onClick={stopPageTranslation}
                  title="Interromper tradução imediatamente"
                >
                  <Square size={12} fill="currentColor" />
                  <span>Parar</span>
                </button>
              </div>
            ) : pageRecord ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span className="status-verified-pill" title="Todas as sentenças em inglês foram extraídas deterministicamente e verificadas 1:1">
                  <CheckCircle2 size={13} />
                  <span>1:1 ({pageRecord.verifiedCount}/{pageRecord.totalCount})</span>
                </span>
                <button
                  className="icon-btn"
                  onClick={() => runPageTranslation(true)}
                  title="Re-traduzir e revisar esta página com o modelo Gemini atual"
                >
                  <RefreshCw size={13} />
                </button>
              </div>
            ) : (
              <button
                className="btn-primary-translate"
                onClick={() => runPageTranslation(false)}
                disabled={!extraction || extraction.totalSentences === 0}
              >
                <Sparkles size={14} />
                <span>Traduzir Página 1:1</span>
              </button>
            )}
          </div>
        )}

        <div className="topbar-right">
          {pdfDoc && (
            <>
              <button
                className={`icon-btn ${settings.showPdfDrawer ? 'active' : ''}`}
                onClick={() => updateSettings({ showPdfDrawer: !settings.showPdfDrawer })}
                title="Mostrar/ocultar fac-símile visual da página do PDF"
              >
                <FileText size={15} />
                <span className="hide-xs">PDF</span>
              </button>

              <button
                className={`icon-btn ${settings.blindStudyMode ? 'active' : ''}`}
                onClick={() => {
                  const next = !settings.blindStudyMode;
                  updateSettings({ blindStudyMode: next });
                  showToast(
                    next
                      ? 'Modo Treino ativo: passe o mouse sobre a frase para revelar o PT-BR!'
                      : 'Tradução PT-BR sempre visível.'
                  );
                }}
                title="Modo Treino: desfocar PT-BR até passar o mouse"
              >
                {settings.blindStudyMode ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </>
          )}

          <button
            className="icon-btn"
            onClick={() =>
              updateSettings({
                theme: settings.theme === 'cyber_dark' ? 'paper_light' : 'cyber_dark',
              })
            }
            title="Alternar tema escuro Cyber-Editorial / Papel claro"
          >
            {settings.theme === 'cyber_dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      {/* MAIN STAGE */}
      <div className="cpr-stage">
        {/* OPTIONAL COLLAPSIBLE PDF FACSIMILE DRAWER */}
        {pdfDoc && settings.showPdfDrawer && (
          <PdfDrawer
            pdfDoc={pdfDoc}
            pdfPage={currentPdfPage}
            bookPage={bookPage}
            onClose={() => updateSettings({ showPdfDrawer: false })}
          />
        )}

        {/* CENTER 1:1 READER */}
        <main className="reader-viewport" ref={readerScrollRef}>
          {loadingPdf ? (
            <div style={{ padding: 64, textAlign: 'center', color: 'var(--text-secondary)' }}>
              Carregando motor de leitura 1:1...
            </div>
          ) : !pdfDoc ? (
            /* MULTI-DEVICE ONBOARDING WHEN OPENED ON NEW PHONE/TABLET VIA GITHUB PAGES */
            <div style={{ maxWidth: 600, margin: '56px auto', padding: '0 20px' }}>
              <div className="mod-card" style={{ padding: 28, gap: 14, borderTop: '2px solid var(--accent-red)' }}>
                <div className="brand-mark" style={{ alignSelf: 'flex-start' }}>
                  CYBERPUNK RED // LEITOR 1:1
                </div>
                <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem' }}>
                  Bem-vindo ao seu Comparador 1:1 Multi-Dispositivo
                </h1>
                <p style={{ fontSize: '0.88rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                  Para manter seu repositório do GitHub 100% seguro e respeitar direitos autorais, o PDF do livro não fica público na web — ele fica salvo <strong>offline apenas no banco local (IndexedDB) do seu aparelho</strong>.
                </p>
                <label
                  className="btn-primary-translate"
                  style={{ padding: '10px 18px', fontSize: '0.86rem', alignSelf: 'flex-start', cursor: 'pointer' }}
                >
                  <FileUp size={16} />
                  <span>Selecionar cpr-corebook-cyberpunk-red.pdf (1 única vez)</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadPdf(f);
                    }}
                  />
                </label>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  Dica: Você também pode abrir o módulo <strong>⚙️ Configurações &amp; Nuvem</strong> à direita para conectar sua chave Gemini e sincronizar páginas já traduzidas via GitHub Gist!
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* STICKY MINIMAL COLUMN HEADER */}
              <div className="reader-sticky-bar">
                <div className="reader-col-label">
                  <span>
                    <span className="col-dot en" />
                    ORIGINAL • INGLÊS (LIVRO P. {bookPage})
                  </span>
                  <span>{extraction?.totalSentences || 0} sentenças imutáveis</span>
                </div>
                <div className="reader-col-label">
                  <span>
                    <span className="col-dot pt" />
                    PORTUGUÊS BR • COMPARAÇÃO 1:1
                  </span>
                  <span>Clique na frase p/ dissecar ou ouvir</span>
                </div>
              </div>

              {/* PAGE EXECUTIVE SUMMARY WHEN TRANSLATED */}
              {pageRecord?.pageOverviewPt && (
                <div className="page-summary-strip">
                  <div className="page-summary-card">
                    <div>
                      <strong style={{ color: 'var(--text-primary)', marginRight: 6 }}>
                        Síntese da Página {bookPage}:
                      </strong>
                      {pageRecord.pageOverviewPt}
                    </div>
                  </div>
                </div>
              )}

              {/* TRANSLATION PROGRESS BANNER */}
              {translating && (
                <div className="page-summary-strip">
                  <div
                    className="page-summary-card"
                    style={{ borderLeftColor: 'var(--accent-cyan)', color: 'var(--accent-cyan)', alignItems: 'center' }}
                  >
                    <span>⚡ {translateProgress || 'Traduzindo e revisando sentenças 1:1 com Gemini...'}</span>
                    <button
                      className="icon-btn"
                      style={{ border: '1px solid var(--border-strong)', color: 'var(--text-primary)', padding: '4px 10px' }}
                      onClick={stopPageTranslation}
                    >
                      <Square size={11} fill="currentColor" />
                      <span>Parar</span>
                    </button>
                  </div>
                </div>
              )}

              {/* PROMPT CARD IF UNTRANSLATED */}
              {!pageRecord && !translating && extraction && extraction.totalSentences > 0 && (
                <div className="untranslated-card" style={{ maxWidth: 1264, margin: '18px auto 8px auto' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                    Página {bookPage} extraída deterministicamente ({extraction.totalSentences} sentenças prontas para tradução 1:1)
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    O texto original em inglês abaixo já está limpo e travado contra alucinações. Clique no botão para traduzir e revisar apenas esta página sob demanda (ela ficará salva permanentemente no cache local).
                  </p>
                  <button className="btn-primary-translate" onClick={() => runPageTranslation(false)}>
                    <Sparkles size={14} />
                    <span>Traduzir e Revisar Página {bookPage} Agora</span>
                  </button>
                </div>
              )}

              {/* EMPTY / ARTWORK PAGE */}
              {extraction && extraction.blocks.length === 0 && !extractingPage && (
                <div className="untranslated-card" style={{ maxWidth: 820, margin: '36px auto', alignItems: 'center', textAlign: 'center' }}>
                  <div style={{ fontWeight: 600 }}>Página de Arte / Ilustração Inteira (Livro p. {bookPage})</div>
                  <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                    Esta página não possui blocos de texto corrido extraíveis. Abra o painel de Fac-símile PDF para visualizar a arte original!
                  </p>
                  <button
                    className="icon-btn active"
                    style={{ border: '1px solid var(--border-strong)', padding: '6px 14px' }}
                    onClick={() => updateSettings({ showPdfDrawer: true })}
                  >
                    <FileText size={14} />
                    <span>Visualizar Arte no PDF</span>
                  </button>
                </div>
              )}

              {/* UNIFIED HORIZONTALLY ALIGNED 1:1 BLOCK ROWS */}
              <div className="bilingual-rows-container">
                {extraction?.blocks.map((block) => (
                  <div key={block.blockId} className={`bilingual-row kind-${block.kind}`}>
                    {/* LEFT CELL: IMMUTABLE ENGLISH */}
                    <div className="bilingual-cell cell-en">
                      {block.sentences.map((sent) => {
                        const isHovered = hoveredSid === sent.sid;
                        const isSelected = selectedSid === sent.sid;
                        return (
                          <span
                            key={sent.sid}
                            className={`sent-span ${isHovered ? 'is-hovered' : ''} ${isSelected ? 'is-selected' : ''}`}
                            onMouseEnter={() => setHoveredSid(sent.sid)}
                            onMouseLeave={() => setHoveredSid(null)}
                            onClick={() => {
                              setSelectedSid(sent.sid);
                              setActiveModule('dissector');
                            }}
                          >
                            {renderEnglishWithTerms(sent)}{' '}
                          </span>
                        );
                      })}
                    </div>

                    {/* RIGHT CELL: SYNCHRONIZED 1:1 PORTUGUESE */}
                    <div className="bilingual-cell cell-pt">
                      {pageRecord ? (
                        block.sentences.map((sent) => {
                          const tr = pageRecord.sentences[sent.sid];
                          const isHovered = hoveredSid === sent.sid;
                          const isSelected = selectedSid === sent.sid;
                          return (
                            <span
                              key={sent.sid}
                              className={`sent-span ${isHovered ? 'is-hovered' : ''} ${isSelected ? 'is-selected' : ''}`}
                              onMouseEnter={() => setHoveredSid(sent.sid)}
                              onMouseLeave={() => setHoveredSid(null)}
                              onClick={() => {
                                setSelectedSid(sent.sid);
                                setActiveModule('dissector');
                              }}
                            >
                              {tr ? tr.pt : '—'}{' '}
                            </span>
                          );
                        })
                      ) : (
                        <span className="untranslated-line-ghost">
                          Aguardando tradução sob demanda da página {bookPage}...
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* CLEAN BOTTOM PAGE TURN FOOTER */}
              {extraction && (
                <div
                  style={{
                    maxWidth: 1320,
                    margin: '28px auto 0 auto',
                    padding: '16px 28px',
                    borderTop: '1px solid var(--border-hairline)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <button
                    className="icon-btn"
                    style={{ border: '1px solid var(--border-strong)', padding: '7px 14px' }}
                    disabled={currentPdfPage <= 1}
                    onClick={() => setCurrentPdfPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={15} />
                    <span>Página Anterior ({Math.max(0, bookPage - 1)})</span>
                  </button>

                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    Livro p. {bookPage} • PDF {currentPdfPage}/{pdfDoc.numPages}
                  </span>

                  <button
                    className="icon-btn active"
                    style={{ padding: '7px 14px' }}
                    disabled={currentPdfPage >= pdfDoc.numPages}
                    onClick={() => setCurrentPdfPage((p) => Math.min(pdfDoc.numPages, p + 1))}
                  >
                    <span>Próxima Página ({bookPage + 1})</span>
                    <ChevronRight size={15} />
                  </button>
                </div>
              )}
            </>
          )}
        </main>

        {/* MODULAR EXTRA-TOOLS RAIL & DRAWER */}
        <ModularDock
          activeModule={activeModule}
          onToggleModule={handleToggleModule}
          onCloseDrawer={() => setActiveModule(null)}
          bookPage={bookPage}
          pdfPage={currentPdfPage}
          chapterLabel={chapterMeta.chapter.titlePt}
          pdfLoadedName={pdfFileName}
          selectedSentence={selectedSentence}
          selectedTranslation={selectedTranslation}
          highlightedTermFilter={highlightedTermFilter}
          onClearTermFilter={() => setHighlightedTermFilter('')}
          pageRecord={pageRecord}
          vocabList={vocabList}
          onSaveSentenceVocab={handleSaveSentenceVocab}
          onSaveTermVocab={handleSaveTermVocab}
          onRemoveVocab={handleRemoveVocab}
          currentNote={currentNote}
          allNotes={allNotes}
          onChangeNote={handleChangeNote}
          onJumpToPdfPage={(p) => setCurrentPdfPage(p)}
          settings={settings}
          onUpdateSettings={updateSettings}
          onUploadPdfFile={handleUploadPdf}
          onDataRestored={refreshMetadataStores}
          onToast={showToast}
        />
      </div>

      {/* FULL TABLE OF CONTENTS MODAL */}
      {tocOpen && (
        <TocModal
          currentPdfPage={currentPdfPage}
          cachedPdfPages={cachedPagesSet}
          onSelectPdfPage={(p) => setCurrentPdfPage(p)}
          onClose={() => setTocOpen(false)}
        />
      )}

      {/* TOAST NOTIFICATION */}
      {toast && <div className="cpr-toast">{toast}</div>}
    </div>
  );
}

export default App;
