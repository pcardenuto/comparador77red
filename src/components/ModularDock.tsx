import { useEffect, useState } from 'react';
import {
  Bookmark,
  Cloud,
  Dices,
  Download,
  FileUp,
  Microscope,
  NotebookPen,
  RotateCcw,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type {
  ActiveModuleId,
  AppSettings,
  ExtractedSentence,
  PageNote,
  RpgRuleItem,
  SentenceTranslation,
  SlangOrLoreItem,
  TranslatedPageRecord,
  VocabEntry,
} from '../types';
import { BASE_RPG_RULES, BASE_STREETSLANG_DICTIONARY } from '../data/cyberpunkIndex';
import {
  buildStudySnapshot,
  downloadAnkiCsv,
  pullFromGithubGist,
  restoreStudySnapshot,
  syncToGithubGist,
  type FullStudySnapshot,
} from '../lib/storage';
import { testGeminiConnection } from '../lib/geminiTranslator';

interface ModularDockProps {
  activeModule: ActiveModuleId;
  onToggleModule: (mod: Exclude<ActiveModuleId, null>) => void;
  onCloseDrawer: () => void;

  bookPage: number;
  pdfPage: number;
  chapterLabel: string;
  pdfLoadedName: string | null;

  selectedSentence: ExtractedSentence | null;
  selectedTranslation: SentenceTranslation | null;
  highlightedTermFilter: string;
  onClearTermFilter: () => void;

  pageRecord: TranslatedPageRecord | null;
  vocabList: VocabEntry[];
  onSaveSentenceVocab: () => void;
  onSaveTermVocab: (item: SlangOrLoreItem) => void;
  onRemoveVocab: (id: string) => void;

  currentNote: string;
  allNotes: PageNote[];
  onChangeNote: (val: string) => void;
  onJumpToPdfPage: (pdfPage: number) => void;

  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUploadPdfFile: (file: File) => void;
  onDataRestored: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function ModularDock({
  activeModule,
  onToggleModule,
  onCloseDrawer,
  bookPage,
  pdfPage,
  chapterLabel,
  pdfLoadedName,
  selectedSentence,
  selectedTranslation,
  highlightedTermFilter,
  onClearTermFilter,
  pageRecord,
  vocabList,
  onSaveSentenceVocab,
  onSaveTermVocab,
  onRemoveVocab,
  currentNote,
  allNotes,
  onChangeNote,
  onJumpToPdfPage,
  settings,
  onUpdateSettings,
  onUploadPdfFile,
  onDataRestored,
  onToast,
}: ModularDockProps) {
  const [slangTab, setSlangTab] = useState<'page' | 'dictionary'>('page');
  const [slangQuery, setSlangQuery] = useState('');
  const [flashcardMode, setFlashcardMode] = useState(false);
  const [flippedIds, setFlippedIds] = useState<Set<string>>(new Set());
  const [testingApi, setTestingApi] = useState(false);
  const [syncingGist, setSyncingGist] = useState(false);

  useEffect(() => {
    if (highlightedTermFilter) {
      setSlangQuery(highlightedTermFilter);
    }
  }, [highlightedTermFilter]);

  const speakText = (text: string) => {
    if (!text || !('speechSynthesis' in window)) {
      onToast('Síntese de voz indisponível neste navegador.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = settings.ttsRate;
    window.speechSynthesis.speak(utter);
  };

  const pageSlangItems: SlangOrLoreItem[] = pageRecord?.slangAndLore || [];
  const pageRuleItems: RpgRuleItem[] = pageRecord?.rpgRules || [];

  const filteredDictionary = BASE_STREETSLANG_DICTIONARY.filter((d) => {
    const q = slangQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      d.term.toLowerCase().includes(q) ||
      d.equivalentPt.toLowerCase().includes(q) ||
      d.explanation.toLowerCase().includes(q)
    );
  });

  const handleExportBackupJson = async () => {
    const snap = await buildStudySnapshot();
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cyberpunk_red_1to1_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Backup completo (.json) exportado com sucesso!');
  };

  const handleImportBackupJson = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as FullStudySnapshot;
      const counts = await restoreStudySnapshot(parsed);
      await onDataRestored();
      onToast(
        `Restaurado: ${counts.pagesCount} págs, ${counts.vocabCount} itens de vocabulário, ${counts.notesCount} notas!`
      );
    } catch {
      onToast('Arquivo JSON inválido.');
    }
  };

  return (
    <>
      {activeModule && (
        <aside className="module-drawer" aria-label="Painel Modular Extra-Tools">
          <div className="module-drawer-header">
            <div className="module-drawer-title">
              {activeModule === 'dissector' && (
                <>
                  <Microscope size={16} color="var(--accent-cyan)" />
                  <span>Dissecador 1:1 &amp; Áudio</span>
                </>
              )}
              {activeModule === 'slang_lore' && (
                <>
                  <Zap size={16} color="var(--accent-amber)" />
                  <span>Radar Streetslang &amp; Lore</span>
                </>
              )}
              {activeModule === 'rpg_rules' && (
                <>
                  <Dices size={16} color="var(--accent-red)" />
                  <span>Guia Contextual de Regras</span>
                </>
              )}
              {activeModule === 'vocab' && (
                <>
                  <Bookmark size={16} color="var(--accent-cyan)" />
                  <span>Meu Vocabulário ({vocabList.length})</span>
                </>
              )}
              {activeModule === 'notes' && (
                <>
                  <NotebookPen size={16} color="var(--accent-emerald)" />
                  <span>Notas de Mesa • Livro p. {bookPage}</span>
                </>
              )}
              {activeModule === 'settings' && (
                <>
                  <Settings size={16} color="var(--text-secondary)" />
                  <span>IA, Dispositivos &amp; Nuvem</span>
                </>
              )}
            </div>
            <button className="icon-btn" onClick={onCloseDrawer} title="Recolher módulo (Esc)">
              <X size={16} />
            </button>
          </div>

          <div className="module-drawer-body">
            {/* MODULE 1: 1:1 DISSECTOR & TTS */}
            {activeModule === 'dissector' && (
              <>
                {!selectedSentence ? (
                  <div className="mod-card">
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      Clique em qualquer sentença do texto para inspecionar sua estrutura literal 1:1, notas gramaticais, expressões idiomáticas e ouvir a pronúncia em inglês.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="mod-card">
                      <div className="mod-card-kicker">
                        <span>SENTENÇA #{String(selectedSentence.index).padStart(2, '0')} • INGLÊS IMUTÁVEL</span>
                        <button
                          className="icon-btn active"
                          style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                          onClick={() => speakText(selectedSentence.en)}
                        >
                          <Volume2 size={13} />
                          <span>Ouvir EN</span>
                        </button>
                      </div>
                      <div style={{ fontSize: '0.92rem', lineHeight: 1.55, color: 'var(--accent-cyan)', fontWeight: 500 }}>
                        {selectedSentence.en}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Velocidade áudio:</span>
                        {[0.82, 0.94, 1.05].map((r) => (
                          <button
                            key={r}
                            className={`icon-btn ${Math.abs(settings.ttsRate - r) < 0.03 ? 'active' : ''}`}
                            style={{ padding: '2px 6px', fontSize: '0.69rem' }}
                            onClick={() => onUpdateSettings({ ttsRate: r })}
                          >
                            {r}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mod-card">
                      <div className="mod-card-kicker">
                        <span>TRADUÇÃO 1:1 (PT-BR HÍBRIDO)</span>
                      </div>
                      <div style={{ fontSize: '0.9rem', lineHeight: 1.55 }}>
                        {selectedTranslation?.pt || (
                          <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                            Traduza esta página para visualizar o alinhamento 1:1 desta sentença.
                          </span>
                        )}
                      </div>

                      {selectedTranslation?.literalPt && (
                        <div
                          style={{
                            marginTop: 6,
                            paddingTop: 8,
                            borderTop: '1px dashed var(--border-hairline)',
                            fontSize: '0.79rem',
                            color: 'var(--text-secondary)',
                            lineHeight: 1.45,
                          }}
                        >
                          <strong style={{ color: 'var(--text-primary)' }}>Estrutura Literal: </strong>
                          {selectedTranslation.literalPt}
                        </div>
                      )}
                    </div>

                    {selectedTranslation?.grammarNote && (
                      <div className="mod-card">
                        <div className="mod-card-kicker">
                          <span>GRAMÁTICA, EXPRESSÕES &amp; CONTEXTO</span>
                        </div>
                        <div style={{ fontSize: '0.82rem', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                          {selectedTranslation.grammarNote}
                        </div>
                        {selectedTranslation.detectedTerms?.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
                            {selectedTranslation.detectedTerms.map((t) => (
                              <span key={t} className="chip-tag">
                                ⚡ {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      className="btn-primary-translate"
                      style={{ justifyContent: 'center', background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)' }}
                      onClick={onSaveSentenceVocab}
                    >
                      <Bookmark size={14} />
                      <span>Salvar Par 1:1 no Meu Vocabulário</span>
                    </button>
                  </>
                )}
              </>
            )}

            {/* MODULE 2: STREETSLANG & LORE RADAR */}
            {activeModule === 'slang_lore' && (
              <>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className={`icon-btn ${slangTab === 'page' ? 'active' : ''}`}
                    style={{ flex: 1, border: '1px solid var(--border-hairline)' }}
                    onClick={() => setSlangTab('page')}
                  >
                    Da Página ({pageSlangItems.length})
                  </button>
                  <button
                    className={`icon-btn ${slangTab === 'dictionary' ? 'active' : ''}`}
                    style={{ flex: 1, border: '1px solid var(--border-hairline)' }}
                    onClick={() => setSlangTab('dictionary')}
                  >
                    Dicionário Geral ({BASE_STREETSLANG_DICTIONARY.length})
                  </button>
                </div>

                {slangTab === 'page' ? (
                  pageSlangItems.length === 0 ? (
                    <div className="mod-card">
                      <p style={{ fontSize: '0.81rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        {pageRecord
                          ? 'Nenhuma gíria específica ou referência densa destacada nesta página. Consulte a aba "Dicionário Geral" para termos clássicos.'
                          : 'Clique em "Traduzir Página 1:1" no topo para a IA escanear todas as gírias (Streetslang), corporações e referências culturais desta página!'}
                      </p>
                    </div>
                  ) : (
                    pageSlangItems.map((item, idx) => (
                      <div key={`${item.term}_${idx}`} className="mod-card">
                        <div className="mod-card-kicker">
                          <span className="chip-tag">{item.category}</span>
                          <button
                            className="icon-btn"
                            style={{ padding: '2px 6px', fontSize: '0.7rem' }}
                            onClick={() => onSaveTermVocab(item)}
                            title="Salvar no vocabulário"
                          >
                            <Bookmark size={12} /> Salvar
                          </button>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--accent-amber)' }}>
                          {item.term}
                        </div>
                        <div style={{ fontSize: '0.81rem', fontWeight: 600, color: 'var(--accent-cyan)' }}>
                          → {item.equivalentPt}
                        </div>
                        <div style={{ fontSize: '0.8rem', lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                          {item.explanation}
                        </div>
                      </div>
                    ))
                  )
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="text"
                        className="mod-input"
                        placeholder="Filtrar Streetslang (ex: Choomba, Klep, Flatline)..."
                        value={slangQuery}
                        onChange={(e) => {
                          setSlangQuery(e.target.value);
                          if (highlightedTermFilter) onClearTermFilter();
                        }}
                      />
                      {slangQuery && (
                        <button
                          className="icon-btn"
                          onClick={() => {
                            setSlangQuery('');
                            onClearTermFilter();
                          }}
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                    {filteredDictionary.map((item) => (
                      <div key={item.term} className="mod-card">
                        <div className="mod-card-kicker">
                          <span className="chip-tag">{item.category}</span>
                          <button
                            className="icon-btn"
                            style={{ padding: '2px 6px', fontSize: '0.7rem' }}
                            onClick={() => onSaveTermVocab(item)}
                          >
                            <Bookmark size={12} /> Salvar
                          </button>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--accent-amber)' }}>
                          {item.term}
                        </div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent-cyan)' }}>
                          → {item.equivalentPt}
                        </div>
                        <div style={{ fontSize: '0.79rem', lineHeight: 1.48, color: 'var(--text-secondary)' }}>
                          {item.explanation}
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </>
            )}

            {/* MODULE 3: CONTEXTUAL RPG RULES */}
            {activeModule === 'rpg_rules' && (
              <>
                <div className="mod-card" style={{ borderLeft: '3px solid var(--accent-red)' }}>
                  <div className="mod-card-kicker">MECÂNICAS DETECTADAS NESTA PÁGINA (P. {bookPage})</div>
                  {pageRuleItems.length === 0 ? (
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {pageRecord
                        ? 'Esta página é focada em narrativa/lore sem mecânicas numéricas novas. Abaixo estão as siglas fundamentais do sistema Interlock para consulta rápida.'
                        : 'Traduza esta página para extrair explicações automáticas de tabelas, testes e siglas de regra presentes aqui.'}
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
                      {pageRuleItems.map((r, i) => (
                        <div
                          key={`${r.acronymOrTerm}_${i}`}
                          style={{ paddingBottom: 8, borderBottom: '1px solid var(--border-hairline)' }}
                        >
                          <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--accent-red)' }}>
                            {r.acronymOrTerm}
                          </div>
                          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {r.namePt}
                          </div>
                          <div style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', lineHeight: 1.48, marginTop: 3 }}>
                            {r.mechanicsExplanation}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mod-card-kicker" style={{ padding: '4px 2px' }}>
                  REFERÊNCIA RÁPIDA INTERLOCK (FICHAS &amp; TABELAS)
                </div>
                {BASE_RPG_RULES.map((rule) => (
                  <div key={rule.acronymOrTerm} className="mod-card">
                    <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--accent-cyan)' }}>
                      {rule.acronymOrTerm}
                    </div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600 }}>{rule.namePt}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {rule.mechanicsExplanation}
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* MODULE 4: VOCABULARY & ANKI */}
            {activeModule === 'vocab' && (
              <>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className={`icon-btn ${flashcardMode ? 'active' : ''}`}
                    style={{ flex: 1, border: '1px solid var(--border-strong)' }}
                    onClick={() => setFlashcardMode((v) => !v)}
                  >
                    <RotateCcw size={13} />
                    <span>{flashcardMode ? 'Sair dos Flashcards' : 'Treinar Flashcards'}</span>
                  </button>
                  <button
                    className="icon-btn"
                    style={{ border: '1px solid var(--border-strong)' }}
                    disabled={vocabList.length === 0}
                    onClick={() => downloadAnkiCsv(vocabList)}
                  >
                    <Download size={13} />
                    <span>Exportar Anki/CSV</span>
                  </button>
                </div>

                {vocabList.length === 0 ? (
                  <div className="mod-card">
                    <p style={{ fontSize: '0.81rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      Nenhuma frase ou gíria salva ainda. Use o Dissecador 1:1 ou o Radar Streetslang para guardar termos e montar seu baralho de estudo!
                    </p>
                  </div>
                ) : (
                  vocabList.map((v) => {
                    const isFlipped = flippedIds.has(v.id);
                    return (
                      <div
                        key={v.id}
                        className="mod-card"
                        style={{ cursor: flashcardMode ? 'pointer' : 'default' }}
                        onClick={() => {
                          if (!flashcardMode) return;
                          setFlippedIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(v.id)) next.delete(v.id);
                            else next.add(v.id);
                            return next;
                          });
                        }}
                      >
                        <div className="mod-card-kicker">
                          <span
                            style={{ cursor: 'pointer', color: 'var(--accent-cyan)' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpToPdfPage(v.pdfPage);
                            }}
                          >
                            Livro p. {v.bookPage} • Ir p/ página ↗
                          </span>
                          <button
                            className="icon-btn"
                            style={{ padding: 2 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveVocab(v.id);
                            }}
                            title="Remover"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>

                        <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.48 }}>
                          {v.en}
                        </div>

                        {(!flashcardMode || isFlipped) ? (
                          <>
                            <div style={{ fontSize: '0.83rem', color: 'var(--accent-cyan)', lineHeight: 1.48 }}>
                              {v.pt}
                            </div>
                            {v.note && (
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                                {v.note}
                              </div>
                            )}
                          </>
                        ) : (
                          <div style={{ fontSize: '0.74rem', color: 'var(--accent-amber)', fontStyle: 'italic' }}>
                            Toque no cartão para revelar a tradução em PT-BR...
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </>
            )}

            {/* MODULE 5: CAMPAIGN & READING NOTES PER PAGE */}
            {activeModule === 'notes' && (
              <>
                <div className="mod-card">
                  <div className="mod-card-kicker">
                    <span>ANOTAÇÕES • LIVRO P. {bookPage} (PDF #{pdfPage})</span>
                    <span style={{ color: 'var(--accent-emerald)' }}>Salvo auto</span>
                  </div>
                  <textarea
                    className="mod-textarea"
                    placeholder={`Escreva ganchos de aventura, ideias de NPCs, resumos de regra ou dúvidas sobre a página ${bookPage} (${chapterLabel})...`}
                    value={currentNote}
                    onChange={(e) => onChangeNote(e.target.value)}
                  />
                </div>

                <div className="mod-card-kicker" style={{ padding: '4px 2px' }}>
                  TODAS AS PÁGINAS COM ANOTAÇÕES ({allNotes.length})
                </div>
                {allNotes.length === 0 ? (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', padding: '0 4px' }}>
                    Suas anotações por página aparecerão listadas aqui para acesso rápido durante a mesa.
                  </p>
                ) : (
                  allNotes.map((n) => (
                    <div
                      key={n.pdfPage}
                      className="mod-card"
                      style={{ cursor: 'pointer' }}
                      onClick={() => onJumpToPdfPage(n.pdfPage)}
                    >
                      <div className="mod-card-kicker">
                        <span className="chip-tag cyan">Livro p. {n.bookPage}</span>
                        <span>{new Date(n.updatedAt).toLocaleDateString('pt-BR')}</span>
                      </div>
                      <div
                        style={{
                          fontSize: '0.8rem',
                          color: 'var(--text-secondary)',
                          display: '-webkit-box',
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {n.content}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}

            {/* MODULE 6: SETTINGS, GEMINI API, PDF & MULTI-DEVICE GITHUB GIST SYNC */}
            {activeModule === 'settings' && (
              <>
                {/* Gemini Engine */}
                <div className="mod-card">
                  <div className="mod-card-kicker">
                    <span>1. MOTOR GEMINI 1:1 (POR PÁGINA)</span>
                    <Sparkles size={13} color="var(--accent-cyan)" />
                  </div>
                  <label style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Chave da API Gemini (salva apenas neste navegador, nunca vai para o GitHub):
                  </label>
                  <input
                    type="password"
                    className="mod-input"
                    placeholder="AIzaSy..."
                    value={settings.geminiApiKey}
                    onChange={(e) => onUpdateSettings({ geminiApiKey: e.target.value })}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: '0.73rem', color: 'var(--accent-cyan)' }}
                    >
                      Obter chave no Google AI Studio ↗
                    </a>
                    <button
                      className="icon-btn active"
                      style={{ fontSize: '0.73rem', padding: '4px 9px' }}
                      disabled={!settings.geminiApiKey.trim() || testingApi}
                      onClick={async () => {
                        setTestingApi(true);
                        try {
                          const msg = await testGeminiConnection(settings.geminiApiKey, settings.model);
                          onToast(`Conexão verificada: ${msg}`);
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : 'Falha ao validar chave da API.');
                        } finally {
                          setTestingApi(false);
                        }
                      }}
                    >
                      {testingApi ? 'Testando...' : 'Testar Chave'}
                    </button>
                  </div>

                  <label style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    Modelo Gemini:
                  </label>
                  <select
                    className="mod-select"
                    value={settings.model}
                    onChange={(e) => onUpdateSettings({ model: e.target.value as AppSettings['model'] })}
                  >
                    <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (5 págs/min no Free Tier)</option>
                    <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite (Alta Cota Gratuita • Rápido)</option>
                    <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (Máxima Cota Gratuita)</option>
                    <option value="gemini-4-argon">Gemini 4 Argon (Raciocínio Editorial)</option>
                    <option value="gemini-4-carbon">Gemini 4 Carbon (Máxima Profundidade)</option>
                  </select>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', marginTop: 4, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={settings.fallbackOnRateLimit}
                      onChange={(e) => onUpdateSettings({ fallbackOnRateLimit: e.target.checked })}
                    />
                    <span>Modo Anti-429 Gratuito (alternar auto p/ Flash-Lite se atingir 5 req/min)</span>
                  </label>

                  <label style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    Estilo de Tradução PT-BR:
                  </label>
                  <select
                    className="mod-select"
                    value={settings.translationStyle}
                    onChange={(e) =>
                      onUpdateSettings({
                        translationStyle: e.target.value as AppSettings['translationStyle'],
                      })
                    }
                  >
                    <option value="rpg_hybrid">Híbrido RPG (Fluido + Termos de Ficha Ancorados)</option>
                    <option value="adapted_pt">100% Adaptado para Português BR</option>
                    <option value="literal_study">Didático / Foco em Estrutura do Inglês</option>
                  </select>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.79rem', marginTop: 4, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={settings.autoTranslateOnNavigate}
                      onChange={(e) => onUpdateSettings({ autoTranslateOnNavigate: e.target.checked })}
                    />
                    <span>Traduzir automaticamente ao virar para página nova</span>
                  </label>
                </div>

                {/* Typography */}
                <div className="mod-card">
                  <div className="mod-card-kicker">2. TIPOGRAFIA &amp; CONFORTO DE LEITURA</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      className={`icon-btn ${settings.fontFamily === 'serif' ? 'active' : ''}`}
                      style={{ flex: 1, border: '1px solid var(--border-hairline)' }}
                      onClick={() => onUpdateSettings({ fontFamily: 'serif' })}
                    >
                      Editorial Serif
                    </button>
                    <button
                      className={`icon-btn ${settings.fontFamily === 'sans' ? 'active' : ''}`}
                      style={{ flex: 1, border: '1px solid var(--border-hairline)' }}
                      onClick={() => onUpdateSettings({ fontFamily: 'sans' })}
                    >
                      Clean Sans
                    </button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Tamanho do texto:</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        className="icon-btn"
                        style={{ border: '1px solid var(--border-hairline)' }}
                        onClick={() =>
                          onUpdateSettings({ fontScale: Math.max(0.88, +(settings.fontScale - 0.06).toFixed(2)) })
                        }
                      >
                        A-
                      </button>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                        {Math.round(settings.fontScale * 100)}%
                      </span>
                      <button
                        className="icon-btn"
                        style={{ border: '1px solid var(--border-hairline)' }}
                        onClick={() =>
                          onUpdateSettings({ fontScale: Math.min(1.36, +(settings.fontScale + 0.06).toFixed(2)) })
                        }
                      >
                        A+
                      </button>
                    </div>
                  </div>
                </div>

                {/* Local PDF Persistence */}
                <div className="mod-card">
                  <div className="mod-card-kicker">3. LIVRO PDF NESTE DISPOSITIVO (OFFLINE)</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {pdfLoadedName
                      ? `Ativo: ${pdfLoadedName} (salvo no IndexedDB deste navegador — nunca enviado ao repositório público).`
                      : 'Selecione seu PDF do Cyberpunk RED uma única vez neste dispositivo para leitura offline completa.'}
                  </div>
                  <label
                    className="icon-btn"
                    style={{ border: '1px solid var(--border-strong)', justifyContent: 'center', marginTop: 2 }}
                  >
                    <FileUp size={14} />
                    <span>{pdfLoadedName ? 'Trocar / Recarregar PDF' : 'Carregar PDF Cyberpunk RED'}</span>
                    <input
                      type="file"
                      accept="application/pdf"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadPdfFile(f);
                      }}
                    />
                  </label>
                </div>

                {/* Multi-Device Sync (GitHub Gist + JSON) */}
                <div className="mod-card">
                  <div className="mod-card-kicker">
                    <span>4. SINCRONIZAÇÃO MULTI-DISPOSITIVO</span>
                    <Cloud size={13} color="var(--accent-cyan)" />
                  </div>
                  <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    Ao hospedar no GitHub Pages, sincronize páginas já traduzidas, vocabulário e notas entre seu Mac, celular e tablet via <strong>GitHub Gist Privado</strong> ou arquivo JSON:
                  </p>
                  <input
                    type="password"
                    className="mod-input"
                    placeholder="GitHub Personal Access Token (escopo 'gist')"
                    value={settings.gistToken}
                    onChange={(e) => onUpdateSettings({ gistToken: e.target.value })}
                  />
                  <input
                    type="text"
                    className="mod-input"
                    placeholder="ID do Gist (preenchido auto no 1º envio)"
                    value={settings.gistId}
                    onChange={(e) => onUpdateSettings({ gistId: e.target.value })}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      className="icon-btn active"
                      style={{ flex: 1, justifyContent: 'center' }}
                      disabled={!settings.gistToken.trim() || syncingGist}
                      onClick={async () => {
                        setSyncingGist(true);
                        try {
                          const res = await syncToGithubGist(settings.gistToken, settings.gistId || undefined);
                          onUpdateSettings({ gistId: res.gistId, lastSyncedAt: res.syncedAt });
                          onToast('Nuvem atualizada no seu GitHub Gist privado!');
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : 'Erro ao sincronizar Gist.');
                        } finally {
                          setSyncingGist(false);
                        }
                      }}
                    >
                      <Upload size={13} />
                      <span>Enviar p/ Nuvem</span>
                    </button>
                    <button
                      className="icon-btn"
                      style={{ flex: 1, justifyContent: 'center', border: '1px solid var(--border-strong)' }}
                      disabled={!settings.gistId.trim() || syncingGist}
                      onClick={async () => {
                        setSyncingGist(true);
                        try {
                          const counts = await pullFromGithubGist(settings.gistToken, settings.gistId);
                          await onDataRestored();
                          onToast(`Baixado da nuvem: ${counts.pagesCount} págs traduzidas!`);
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : 'Erro ao baixar Gist.');
                        } finally {
                          setSyncingGist(false);
                        }
                      }}
                    >
                      <Download size={13} />
                      <span>Baixar da Nuvem</span>
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: 6, paddingTop: 6, borderTop: '1px solid var(--border-hairline)' }}>
                    <button
                      className="icon-btn"
                      style={{ flex: 1, justifyContent: 'center', border: '1px solid var(--border-hairline)', fontSize: '0.73rem' }}
                      onClick={handleExportBackupJson}
                    >
                      <Download size={12} /> Exportar JSON
                    </button>
                    <label
                      className="icon-btn"
                      style={{ flex: 1, justifyContent: 'center', border: '1px solid var(--border-hairline)', fontSize: '0.73rem' }}
                    >
                      <Upload size={12} /> Importar JSON
                      <input
                        type="file"
                        accept="application/json"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleImportBackupJson(f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>
      )}

      {/* VERTICAL ICON RAIL (COLLAPSED DOCK) */}
      <nav className="module-rail" aria-label="Módulos Extra-Tools">
        <button
          className={`rail-btn ${activeModule === 'dissector' ? 'active' : ''}`}
          onClick={() => onToggleModule('dissector')}
          title="Módulo 1: Dissecador 1:1 & Pronúncia"
        >
          <Microscope size={18} />
        </button>

        <button
          className={`rail-btn ${activeModule === 'slang_lore' ? 'active' : ''}`}
          onClick={() => onToggleModule('slang_lore')}
          title="Módulo 2: Radar de Streetslang & Lore"
        >
          <Zap size={18} />
          {pageSlangItems.length > 0 && <span className="rail-badge">{pageSlangItems.length}</span>}
        </button>

        <button
          className={`rail-btn ${activeModule === 'rpg_rules' ? 'active' : ''}`}
          onClick={() => onToggleModule('rpg_rules')}
          title="Módulo 3: Guia Contextual de Regras RPG"
        >
          <Dices size={18} />
          {pageRuleItems.length > 0 && <span className="rail-badge">{pageRuleItems.length}</span>}
        </button>

        <button
          className={`rail-btn ${activeModule === 'vocab' ? 'active' : ''}`}
          onClick={() => onToggleModule('vocab')}
          title="Módulo 4: Caderno de Vocabulário & Anki"
        >
          <Bookmark size={18} />
          {vocabList.length > 0 && <span className="rail-badge">{vocabList.length}</span>}
        </button>

        <button
          className={`rail-btn ${activeModule === 'notes' ? 'active' : ''}`}
          onClick={() => onToggleModule('notes')}
          title="Módulo 5: Notas de Mesa por Página"
        >
          <NotebookPen size={18} />
          {currentNote.trim().length > 0 && <span className="rail-badge">•</span>}
        </button>

        <div style={{ flex: 1 }} />

        <button
          className={`rail-btn ${activeModule === 'settings' ? 'active' : ''}`}
          onClick={() => onToggleModule('settings')}
          title="Módulo 6: Motor Gemini, PDF & Sincronização Nuvem"
        >
          <Settings size={18} />
        </button>
      </nav>
    </>
  );
}
