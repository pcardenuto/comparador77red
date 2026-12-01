import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Search, X } from 'lucide-react';
import { COREBOOK_TOC } from '../data/cyberpunkIndex';

interface TocModalProps {
  currentPdfPage: number;
  cachedPdfPages: Set<number>;
  onSelectPdfPage: (pdfPage: number) => void;
  onClose: () => void;
}

export function TocModal({
  currentPdfPage,
  cachedPdfPages,
  onSelectPdfPage,
  onClose,
}: TocModalProps) {
  const [query, setQuery] = useState('');
  const [filterCachedOnly, setFilterCachedOnly] = useState(false);

  const filteredToc = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COREBOOK_TOC.map((sec) => {
      const matchSec =
        !q ||
        sec.titleEn.toLowerCase().includes(q) ||
        sec.titlePt.toLowerCase().includes(q) ||
        String(sec.bookPage) === q;

      const matchingChildren = (sec.children || []).filter(
        (c) =>
          !q ||
          c.titleEn.toLowerCase().includes(q) ||
          c.titlePt.toLowerCase().includes(q) ||
          String(c.bookPage) === q
      );

      if (!matchSec && matchingChildren.length === 0) return null;
      return {
        ...sec,
        children: matchSec && !q ? sec.children : matchingChildren,
      };
    }).filter(Boolean);
  }, [query]);

  const sortedCachedList = useMemo(
    () => Array.from(cachedPdfPages).sort((a, b) => a - b),
    [cachedPdfPages]
  );

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="module-drawer-header" style={{ padding: '0 18px', height: 54 }}>
          <div className="module-drawer-title">
            <BookOpen size={17} color="var(--accent-red)" />
            <span>Sumário Completo • Cyberpunk RED (Livro Físico ⇄ PDF)</span>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border-hairline)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <Search
              size={14}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              className="mod-input"
              style={{ paddingLeft: 32 }}
              placeholder="Buscar capítulo, Role, regra ou nº da página (ex: Netrunner, Combate, 167)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          <button
            className={`icon-btn ${filterCachedOnly ? 'active' : ''}`}
            style={{ border: '1px solid var(--border-strong)', padding: '6px 12px' }}
            onClick={() => setFilterCachedOnly((v) => !v)}
          >
            <CheckCircle2 size={14} />
            <span>Já traduzidas ({sortedCachedList.length})</span>
          </button>
        </div>

        <div style={{ padding: '14px 18px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filterCachedOnly ? (
            sortedCachedList.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', padding: 16 }}>
                Nenhuma página traduzida em cache ainda.
              </p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {sortedCachedList.map((p) => (
                  <button
                    key={p}
                    className={`icon-btn ${p === currentPdfPage ? 'active' : ''}`}
                    style={{ border: '1px solid var(--border-strong)', padding: '7px 12px' }}
                    onClick={() => {
                      onSelectPdfPage(p);
                      onClose();
                    }}
                  >
                    <CheckCircle2 size={13} color="var(--accent-emerald)" />
                    <span>Livro p. {Math.max(0, p - 1)}</span>
                    <span className="pdf-page-sub">(PDF #{p})</span>
                  </button>
                ))}
              </div>
            )
          ) : (
            filteredToc.map((sec) => {
              if (!sec) return null;
              const isCached = cachedPdfPages.has(sec.pdfPage);
              return (
                <div key={sec.id} className="mod-card" style={{ gap: 8 }}>
                  <div
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', gap: 10 }}
                    onClick={() => {
                      onSelectPdfPage(sec.pdfPage);
                      onClose();
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                        {sec.titlePt}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {sec.titleEn}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                      {isCached && (
                        <span title="Página traduzida em cache" style={{ display: 'inline-flex' }}>
                          <CheckCircle2 size={14} color="var(--accent-emerald)" />
                        </span>
                      )}
                      <span className="chip-tag red">Livro p. {sec.bookPage}</span>
                    </div>
                  </div>

                  {sec.children && sec.children.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 6, borderTop: '1px solid var(--border-hairline)' }}>
                      {sec.children.map((sub) => (
                        <button
                          key={`${sec.id}_${sub.pdfPage}_${sub.titleEn}`}
                          className="icon-btn"
                          style={{
                            background: 'var(--bg-canvas)',
                            border: '1px solid var(--border-hairline)',
                            fontSize: '0.74rem',
                            padding: '4px 9px',
                          }}
                          onClick={() => {
                            onSelectPdfPage(sub.pdfPage);
                            onClose();
                          }}
                        >
                          {cachedPdfPages.has(sub.pdfPage) && (
                            <CheckCircle2 size={12} color="var(--accent-emerald)" />
                          )}
                          <span>{sub.titlePt}</span>
                          <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: '0.68rem' }}>
                            p.{sub.bookPage}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
