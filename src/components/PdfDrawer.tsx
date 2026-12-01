import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { X, ZoomIn, ZoomOut } from 'lucide-react';

interface PdfDrawerProps {
  pdfDoc: PDFDocumentProxy | null;
  pdfPage: number;
  bookPage: number;
  onClose: () => void;
}

export function PdfDrawer({ pdfDoc, pdfPage, bookPage, onClose }: PdfDrawerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    (async () => {
      try {
        const page = await pdfDoc.getPage(pdfPage);
        if (cancelled || !canvasRef.current) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = (zoom / 100) * 1.15 * dpr;
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${Math.round(viewport.width / dpr)}px`;

        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
      } catch {
        // Ignore cancellation errors on fast page turns
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, pdfPage, zoom]);

  return (
    <aside className="pdf-drawer" aria-label="Fac-símile da página do PDF">
      <div className="pdf-drawer-header">
        <span>
          FAC-SÍMILE • LIVRO P. {bookPage} (PDF #{pdfPage})
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            className="icon-btn"
            onClick={() => setZoom((z) => Math.max(60, z - 20))}
            title="Reduzir zoom"
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ minWidth: 38, textAlign: 'center' }}>{zoom}%</span>
          <button
            className="icon-btn"
            onClick={() => setZoom((z) => Math.min(200, z + 20))}
            title="Aumentar zoom"
          >
            <ZoomIn size={14} />
          </button>
          <button className="icon-btn" onClick={onClose} title="Fechar fac-símile">
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="pdf-drawer-canvas-wrap">
        <canvas ref={canvasRef} className="pdf-drawer-canvas" />
      </div>
    </aside>
  );
}
