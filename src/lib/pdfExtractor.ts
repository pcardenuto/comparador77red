import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { BlockKind, ExtractedBlock, ExtractedSentence, PageExtraction } from '../types';

interface RawRun {
  str: string;
  x: number;
  y: number;
  w: number;
  fs: number;
}

interface MergedLine {
  text: string;
  x: number;
  y: number;
  endX: number;
  maxFs: number;
  column: 'full' | 'left' | 'right';
}

const ABBREVIATIONS = new Set([
  'mr.',
  'mrs.',
  'ms.',
  'dr.',
  'prof.',
  'sr.',
  'jr.',
  'st.',
  'vs.',
  'etc.',
  'e.g.',
  'i.e.',
  'inc.',
  'corp.',
  'ltd.',
  'co.',
  'no.',
  'p.',
  'pp.',
  'vol.',
  'ch.',
  'fig.',
  'u.s.',
  'n.c.',
]);

const PRESERVE_CAMEL = new Set([
  'Arasaka',
  'BioTechnica',
  'CyberPunk',
  'DataKrash',
  'DataTerm',
  'EuroBuck',
  'EuroBucks',
  'LifePath',
  'MaxTac',
  'MediaCorp',
  'MegaCorp',
  'MegaCorps',
  'MetaCorp',
  'MicroTech',
  'MiliTech',
  'NetRunner',
  'NetWatch',
  'NightCity',
  'PetroChem',
  'RockLin',
  'SoulKiller',
  'TraumaTeam',
  'ZetaTech',
]);

function normalizeDisplayFontCasing(lineText: string, isHeading: boolean): string {
  if (!isHeading) return lineText;
  return lineText
    .replace(/\bi\b/g, 'I')
    .replace(/\b([A-Za-z][A-Za-z']*)\b/g, (word) => {
      if (word === word.toUpperCase()) return word;
      if (PRESERVE_CAMEL.has(word)) return word;
      if (/[a-z][A-Z]/.test(word) || /^[A-Z]{2,}[a-z]+$/.test(word)) {
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      }
      return word;
    });
}

export function tokenizeSentences(paragraphText: string): string[] {
  const cleaned = paragraphText.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const tokens = cleaned.split(' ');
  const sentences: string[] = [];
  let current: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    current.push(tok);

    const strippedQuote = tok.replace(/[”"'\])]+$/g, '');
    const endsWithPunct = /[.!?…]$/.test(strippedQuote);
    if (!endsWithPunct) continue;

    const lower = strippedQuote.toLowerCase();
    if (ABBREVIATIONS.has(lower)) continue;
    if (/^[A-Z]\.$/.test(strippedQuote)) continue;

    const nextTok = tokens[i + 1];
    if (!nextTok) continue;

    // Never split when the next word starts directly with a lowercase letter (e.g., `"Give up?" says the doctor.` or `(...all the time?) by the end...`)
    if (/^[a-z]/.test(nextTok)) continue;

    // Never split mid-hesitation on ellipsis (`"Ach... Johnny… Johnny,"`)
    if ((strippedQuote.endsWith('…') || strippedQuote.endsWith('...')) && !/[”"']$/.test(tok)) {
      continue;
    }

    sentences.push(current.join(' ').trim());
    current = [];
  }

  if (current.length > 0) {
    sentences.push(current.join(' ').trim());
  }

  return sentences.filter(Boolean);
}

async function extractRawPageLines(page: PDFPageProxy): Promise<{
  runningHeader: string;
  printedPage: number | null;
  lines: MergedLine[];
}> {
  const viewport = page.getViewport({ scale: 1 });
  const pageWidth = viewport.width || 603;
  const pageHeight = viewport.height || 783;
  const tc = await page.getTextContent();

  let runningHeader = '';
  let printedPage: number | null = null;
  const seenExact = new Set<string>();
  const rawRuns: RawRun[] = [];

  for (const item of tc.items) {
    if (!('str' in item)) continue;
    const str = item.str;
    if (!str || !str.trim()) continue;

    const rot = Math.abs(item.transform[1] || 0);
    if (rot > 0.05) continue;

    const x = item.transform[4];
    const y = item.transform[5];
    const w = item.width || 0;
    const fs =
      Math.hypot(item.transform[2] || 0, item.transform[3] || 0) ||
      Math.abs(item.transform[0] || 10);

    const dedupeKey = `${Math.round(x)}_${Math.round(y)}_${str.trim()}`;
    if (seenExact.has(dedupeKey)) continue;
    seenExact.add(dedupeKey);

    if (fs <= 12.5 && /^BY\s+[A-Z][A-Z\s.-]+$/.test(str.trim())) continue;

    if (y < 38 && /^\d{1,3}$/.test(str.trim())) {
      printedPage = parseInt(str.trim(), 10);
      continue;
    }

    if (y > pageHeight - 52 && fs >= 15) {
      runningHeader = (runningHeader + ' ' + str.trim()).trim();
      continue;
    }

    rawRuns.push({ str, x, y, w, fs });
  }

  // Reattach 34.7pt Drop-Cap initials onto their heading line
  const dropCapIndices = new Set<number>();
  for (let i = 0; i < rawRuns.length; i++) {
    const r = rawRuns[i];
    if (r.fs >= 27 && r.str.trim().length <= 2) {
      let bestMatch = -1;
      for (let j = 0; j < rawRuns.length; j++) {
        if (i === j) continue;
        const cand = rawRuns[j];
        const dx = cand.x - (r.x + r.w);
        const dy = cand.y - r.y;
        if (dx >= -6 && dx <= 14 && dy >= 8 && dy <= 24) {
          bestMatch = j;
          break;
        }
      }
      if (bestMatch !== -1) {
        const target = rawRuns[bestMatch];
        target.str = r.str.trim() + target.str;
        target.w += target.x - r.x;
        target.x = r.x;
        target.fs = Math.max(target.fs, 16);
        dropCapIndices.add(i);
      }
    }
  }

  const activeRuns = rawRuns.filter((_, idx) => !dropCapIndices.has(idx));
  const gutterX = pageWidth * 0.495;

  const classifyRun = (r: RawRun): 'full' | 'left' | 'right' => {
    if (r.x < gutterX - 12 && r.x + r.w > gutterX + 20) return 'full';
    if (r.fs >= 22 && r.w > 180) return 'full';
    return r.x < gutterX ? 'left' : 'right';
  };

  const bucketRunsToLines = (runs: RawRun[], col: 'full' | 'left' | 'right'): MergedLine[] => {
    const sorted = [...runs].sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));
    const lineGroups: RawRun[][] = [];

    for (const run of sorted) {
      const lastGroup = lineGroups[lineGroups.length - 1];
      if (!lastGroup) {
        lineGroups.push([run]);
      } else {
        const refY = lastGroup[0].y;
        if (Math.abs(run.y - refY) <= 4.2) {
          lastGroup.push(run);
        } else {
          lineGroups.push([run]);
        }
      }
    }

    return lineGroups
      .map((grp) => {
        grp.sort((a, b) => a.x - b.x);
        let text = '';
        let prevEnd = grp[0].x;
        let maxFs = 0;

        for (let i = 0; i < grp.length; i++) {
          const item = grp[i];
          maxFs = Math.max(maxFs, item.fs);
          if (i === 0) {
            text = item.str;
          } else {
            const gap = item.x - prevEnd;
            const needsSpace =
              gap > 1.8 &&
              !text.endsWith(' ') &&
              !item.str.startsWith(' ') &&
              !/^[,.;:!?)\]]/.test(item.str);
            text += (needsSpace ? ' ' : '') + item.str;
          }
          prevEnd = Math.max(prevEnd, item.x + item.w);
        }

        const isHeading = maxFs >= 12.6;
        const cleanText = normalizeDisplayFontCasing(text.replace(/\s+/g, ' ').trim(), isHeading);

        return {
          text: cleanText,
          x: grp[0].x,
          y: grp[0].y,
          endX: prevEnd,
          maxFs,
          column: col,
        };
      })
      .filter((l) => l.text.length > 0 && !/^[•·\s]+$/.test(l.text));
  };

  const fullRuns: RawRun[] = [];
  const leftRuns: RawRun[] = [];
  const rightRuns: RawRun[] = [];

  for (const r of activeRuns) {
    const col = classifyRun(r);
    if (col === 'full') fullRuns.push(r);
    else if (col === 'left') leftRuns.push(r);
    else rightRuns.push(r);
  }

  const fullLines = bucketRunsToLines(fullRuns, 'full');
  const leftLines = bucketRunsToLines(leftRuns, 'left');
  const rightLines = bucketRunsToLines(rightRuns, 'right');

  const topColY = Math.max(leftLines[0]?.y ?? 0, rightLines[0]?.y ?? 0);
  const bottomColY = Math.min(
    leftLines[leftLines.length - 1]?.y ?? Infinity,
    rightLines[rightLines.length - 1]?.y ?? Infinity
  );

  const hasInterleavedFull =
    fullLines.some((f) => f.y < topColY - 10 && f.y > bottomColY + 10) ||
    (fullLines.length >= 3 && rightLines.length <= 2);

  if (hasInterleavedFull) {
    const singleColLines = bucketRunsToLines(activeRuns, 'full');
    return { runningHeader, printedPage, lines: singleColLines };
  }

  const topFull = fullLines.filter(
    (l) => l.y >= topColY - 6 || (leftLines.length === 0 && rightLines.length === 0)
  );
  const bottomFull = fullLines.filter(
    (l) => l.y < topColY - 6 && (leftLines.length > 0 || rightLines.length > 0)
  );

  return {
    runningHeader,
    printedPage,
    lines: [...topFull, ...leftLines, ...rightLines, ...bottomFull],
  };
}

function joinLinesText(lines: MergedLine[]): string {
  let joined = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].text;
    if (i === 0) {
      joined = line;
      continue;
    }
    if (joined.endsWith('-') && !joined.endsWith('--') && !joined.endsWith(' -')) {
      const nextFirstChar = line.charAt(0);
      if (/^[a-z]/.test(nextFirstChar)) {
        joined = joined.slice(0, -1) + line;
      } else {
        joined = joined + line;
      }
    } else {
      joined += ' ' + line;
    }
  }
  return joined.trim();
}

function groupLinesIntoBlocks(
  lines: MergedLine[],
  pdfPage: number
): { blocks: ExtractedBlock[]; flatSentences: ExtractedSentence[] } {
  const rawBlocks: Array<{ kind: BlockKind; column: 'full' | 'left' | 'right'; lines: MergedLine[] }> = [];

  const colBaseX: Record<'full' | 'left' | 'right', number> = {
    full: 72,
    left: 63,
    right: 306,
  };
  for (const col of ['full', 'left', 'right'] as const) {
    const bodyXs = lines
      .filter((l) => l.column === col && l.maxFs <= 12)
      .map((l) => Math.round(l.x))
      .sort((a, b) => a - b);
    if (bodyXs.length >= 3) {
      colBaseX[col] = bodyXs[Math.floor(bodyXs.length * 0.15)];
    }
  }

  let currentLines: MergedLine[] = [];
  let currentKind: BlockKind = 'paragraph';
  let currentCol: 'full' | 'left' | 'right' = 'full';
  let inHangingGlossaryItem = false;

  const pushRawBlock = () => {
    if (currentLines.length === 0) return;
    // If a multi-line subheading (>2 lines or long sentence with period) is actually lead story text (like Page 6 splash)
    let finalKind = currentKind;
    if (
      finalKind === 'subheading' &&
      currentLines.length >= 2 &&
      joinLinesText(currentLines).length > 90 &&
      /[.!?]["”']?$/.test(currentLines[currentLines.length - 1].text)
    ) {
      finalKind = 'paragraph';
    }
    rawBlocks.push({
      kind: finalKind,
      column: currentCol,
      lines: [...currentLines],
    });
    currentLines = [];
    inHangingGlossaryItem = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isMajorHeading = line.maxFs >= 15.5;
    const isSubHeading = !isMajorHeading && (line.maxFs >= 12.6 || /^#\d+\b/.test(line.text));
    const isBullet = /^[▶•▪◆◀]\s*/.test(line.text);
    const isGlossaryLead = /^[A-Z0-9][A-Za-z0-9\s/'()-]{1,30}:\s+\S/.test(line.text);

    const lineKind: BlockKind = isMajorHeading
      ? 'heading'
      : isSubHeading
      ? 'subheading'
      : isBullet
      ? 'list_item'
      : 'paragraph';

    if (currentLines.length === 0) {
      currentKind = lineKind;
      currentCol = line.column;
      inHangingGlossaryItem = isGlossaryLead && !isMajorHeading && !isSubHeading;
      currentLines.push(line);
      continue;
    }

    const prev = currentLines[currentLines.length - 1];
    const dy = prev.y - line.y;
    const baseMargin = colBaseX[line.column];

    // Check if two consecutive heading/subheading lines belong to the same multi-line heading
    if (currentKind === 'heading' || currentKind === 'subheading') {
      const sameHeadingTier =
        lineKind === currentKind &&
        line.column === currentCol &&
        Math.abs(line.maxFs - prev.maxFs) < 2.2 &&
        dy > 0 &&
        dy <= prev.maxFs * 1.65 &&
        !isBullet;
      if (sameHeadingTier) {
        currentLines.push(line);
        continue;
      } else {
        pushRawBlock();
        currentKind = lineKind;
        currentCol = line.column;
        inHangingGlossaryItem = isGlossaryLead && !isMajorHeading && !isSubHeading;
        currentLines.push(line);
        continue;
      }
    }

    const columnChanged = line.column !== currentCol;

    // Seamless Left -> Right column paragraph continuation on the same page!
    if (
      columnChanged &&
      currentCol === 'left' &&
      line.column === 'right' &&
      lineKind === 'paragraph' &&
      !isGlossaryLead &&
      !/[.!?…”"']$/.test(prev.text.trim()) &&
      line.x - colBaseX.right < 6.5
    ) {
      currentCol = 'right';
      currentLines.push(line);
      continue;
    }

    const isFirstLineIndent =
      !inHangingGlossaryItem &&
      line.x - baseMargin >= 6.5 &&
      line.x - baseMargin <= 24 &&
      line.x - prev.x >= 5.5;

    const returnedToGlossaryMargin =
      inHangingGlossaryItem && line.x - baseMargin < 4.5 && isGlossaryLead;

    const verticalGapBreak = dy > 17.5 || dy < -20;
    const newItemBreak = isMajorHeading || isSubHeading || isBullet || returnedToGlossaryMargin || (!inHangingGlossaryItem && isGlossaryLead);

    if (columnChanged || verticalGapBreak || newItemBreak || (isFirstLineIndent && dy > 11)) {
      pushRawBlock();
      currentKind = lineKind;
      currentCol = line.column;
      inHangingGlossaryItem = isGlossaryLead && !isMajorHeading && !isSubHeading;
      currentLines.push(line);
    } else {
      currentLines.push(line);
    }
  }

  pushRawBlock();

  const blocks: ExtractedBlock[] = [];
  const flatSentences: ExtractedSentence[] = [];
  let blockCounter = 0;
  let sentenceCounter = 0;

  for (const rb of rawBlocks) {
    const joined = joinLinesText(rb.lines);
    if (!joined) continue;

    const rawSentences =
      rb.kind === 'heading' || rb.kind === 'subheading'
        ? [joined]
        : tokenizeSentences(joined);

    if (rawSentences.length === 0) continue;

    blockCounter++;
    const blockId = `p${pdfPage}_b${String(blockCounter).padStart(2, '0')}`;
    const sentences: ExtractedSentence[] = rawSentences.map((enText) => {
      sentenceCounter++;
      const sid = `p${pdfPage}_s${String(sentenceCounter).padStart(2, '0')}`;
      const sentObj: ExtractedSentence = {
        sid,
        index: sentenceCounter,
        en: enText,
      };
      flatSentences.push(sentObj);
      return sentObj;
    });

    blocks.push({
      blockId,
      kind: rb.kind,
      column: rb.column,
      sentences,
    });
  }

  return { blocks, flatSentences };
}

export async function extractPage1to1(
  doc: PDFDocumentProxy,
  pdfPage: number
): Promise<PageExtraction> {
  const clamped = Math.max(1, Math.min(doc.numPages, pdfPage));
  const page = await doc.getPage(clamped);
  const { runningHeader, printedPage, lines } = await extractRawPageLines(page);
  const { blocks, flatSentences } = groupLinesIntoBlocks(lines, clamped);

  const bookPage = printedPage !== null ? printedPage : Math.max(0, clamped - 1);

  let prevTailContext = '';
  let nextHeadContext = '';

  if (clamped > 1) {
    try {
      const prevP = await doc.getPage(clamped - 1);
      const prevData = await extractRawPageLines(prevP);
      const prevGrouped = groupLinesIntoBlocks(prevData.lines, clamped - 1);
      prevTailContext = prevGrouped.flatSentences
        .slice(-2)
        .map((s) => s.en)
        .join(' ');
    } catch {
      // ignore
    }
  }

  if (clamped < doc.numPages) {
    try {
      const nextP = await doc.getPage(clamped + 1);
      const nextData = await extractRawPageLines(nextP);
      const nextGrouped = groupLinesIntoBlocks(nextData.lines, clamped + 1);
      nextHeadContext = nextGrouped.flatSentences
        .slice(0, 2)
        .map((s) => s.en)
        .join(' ');
    } catch {
      // ignore
    }
  }

  return {
    pdfPage: clamped,
    bookPage,
    runningHeader,
    blocks,
    totalSentences: flatSentences.length,
    prevTailContext,
    nextHeadContext,
  };
}
