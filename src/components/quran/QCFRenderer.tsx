import React, { useEffect, useMemo, useState } from 'react';
import type { Ayah } from '@/core/types';
import { loadQCFPageFont } from '@/utils/FontManager';
import { groupQcfLines } from '@/utils/PackageResolver';

interface QCFRendererProps {
  ayahs: Ayah[];
  fontSize?: number;
  lineHeight?: number;
  version?: 'v1' | 'v2';
  isAdmin?: boolean;
  onToggleWaqof?: (ayah: Ayah) => void;
}

export const QCFRenderer: React.FC<QCFRendererProps> = ({
  ayahs,
  fontSize = 34,
  lineHeight = 2.4,
  version = 'v2',
  isAdmin = false,
  onToggleWaqof,
}) => {
  const [fontsLoaded, setFontsLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadRequiredFonts() {
      const pageSet = new Set<number>();
      for (const a of ayahs) {
        const p = version === 'v1' ? (a.pageNumberV1 || a.pageNumber) : (a.pageNumberV2 || a.pageNumber);
        if (typeof p === 'number' && p > 0) pageSet.add(p);
        if (a.words) {
          for (const w of a.words) {
            const wp = version === 'v1' ? w.pageNumberV1 : w.pageNumberV2;
            if (typeof wp === 'number' && wp > 0) pageSet.add(wp);
          }
        }
      }

      await Promise.all(Array.from(pageSet).map((page) => loadQCFPageFont(page, version)));
      if (isMounted) setFontsLoaded(true);
    }

    loadRequiredFonts();
    return () => {
      isMounted = false;
    };
  }, [ayahs, version]);

  const qcfLines = useMemo(() => groupQcfLines(ayahs, version), [ayahs, version]);

  if (!ayahs || ayahs.length === 0) {
    return <div className="text-center p-8 opacity-60">Tidak ada ayat untuk ditampilkan.</div>;
  }

  const isClickable = Boolean(isAdmin && onToggleWaqof);

  const getFontList = (pageNumber?: number) => {
    if (!pageNumber) return '"KFGQPC_Hafs", serif';
    const pagePad = String(pageNumber).padStart(3, '0');
    return `"p${pageNumber}-${version}", "p${pageNumber}", "QCF_P${pagePad}", "KFGQPC_Hafs", serif`;
  };

  const getMarkerTitle = (ayah: Ayah) =>
    isAdmin
      ? ayah.isWaqof
        ? `Ayat ${ayah.ayahNumber} (Waqaf aktif — Klik untuk hapus)`
        : `Ayat ${ayah.ayahNumber} (Klik untuk tandai Waqaf)`
      : ayah.isWaqof
        ? `Ayat ${ayah.ayahNumber} (Tanda Waqaf)`
        : `Ayat ${ayah.ayahNumber}`;

  const renderQcfEndMarker = (code: string, fontList: string, ayah: Ayah, key: string) => (
    <span
      key={key}
      className={`ayah-end-marker inline-block select-none transition-all ${
        ayah.isWaqof ? 'ayah-waqof' : ''
      } ${isClickable ? 'cursor-pointer hover:opacity-80 active:scale-95' : ''}`}
      style={{ fontFamily: fontList }}
      onClick={isClickable ? () => onToggleWaqof!(ayah) : undefined}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggleWaqof!(ayah);
              }
            }
          : undefined
      }
      title={getMarkerTitle(ayah)}
    >
      {code}
    </span>
  );

  // Quran.com Reading View: exact Mushaf lines grouped by (page, lineNumber) with zero artificial glyph spacing
  if (qcfLines) {
    return (
      <div
        className={`w-full mx-auto transition-opacity duration-300 ${fontsLoaded ? 'opacity-100' : 'opacity-95'}`}
        dir="rtl"
        style={{
          fontSize: `${fontSize}px`,
          lineHeight,
          wordSpacing: 0,
          letterSpacing: 0,
        }}
      >
        {qcfLines.map((line) => (
          <div
            key={line.key}
            dir="rtl"
            className="flex flex-wrap justify-center items-baseline"
            style={{ gap: 0 }}
          >
            {line.tokens.map((tok, tIdx) => {
              const fontList = getFontList(tok.page);
              if (tok.isEnd) {
                return renderQcfEndMarker(tok.code, fontList, tok.ayah, `${line.key}-${tIdx}`);
              }
              return (
                <span
                  key={`${line.key}-${tIdx}`}
                  className="quran-ayah-text inline-block transition-colors dark:text-white"
                  style={{ fontFamily: fontList }}
                >
                  {tok.code}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    );
  }

  // Fallback (offline / local JSON without line_number): tight QCF glyph flow with zero artificial spaces
  return (
    <div
      className={`w-full flex flex-wrap justify-center items-baseline transition-opacity duration-300 ${fontsLoaded ? 'opacity-100' : 'opacity-95'}`}
      dir="rtl"
      style={{
        fontSize: `${fontSize}px`,
        lineHeight,
        wordSpacing: 0,
        letterSpacing: 0,
        gap: 0,
      }}
    >
      {ayahs.map((ayah, idx) => {
        const pageNumber =
          version === 'v1'
            ? (ayah.pageNumberV1 || ayah.pageNumber)
            : (ayah.pageNumberV2 || ayah.pageNumber);

        const glyph =
          version === 'v1'
            ? (ayah.glyphCodeV1 || ayah.glyphCode)
            : (ayah.glyphCodeV2 || ayah.glyphCode);

        const fontList = getFontList(pageNumber);
        const hasGlyph = Boolean(glyph);

        if (hasGlyph && glyph) {
          const tokens = glyph.trim().split(/\s+/).filter(Boolean);
          const wordTokens = tokens.length > 1 ? tokens.slice(0, -1) : tokens;
          const markerGlyph = tokens.length > 1 ? tokens[tokens.length - 1] : null;
          const keyPrefix = `${ayah.surahId || 's'}-${ayah.ayahNumber}-${idx}-${version}`;

          return (
            <React.Fragment key={keyPrefix}>
              {wordTokens.map((tok, tIdx) => (
                <span
                  key={`${keyPrefix}-w-${tIdx}`}
                  className="quran-ayah-text inline-block transition-colors dark:text-white"
                  style={{ fontFamily: fontList }}
                >
                  {tok}
                </span>
              ))}
              {markerGlyph && renderQcfEndMarker(markerGlyph, fontList, ayah, `${keyPrefix}-end`)}
            </React.Fragment>
          );
        }

        return (
          <React.Fragment key={`${ayah.surahId || 's'}-${ayah.ayahNumber}-${idx}-${version}`}>
            <span
              className="quran-ayah-text inline transition-colors dark:text-white"
              style={{ fontFamily: '"KFGQPC_Hafs", "Noto Naskh Arabic", serif' }}
            >
              {ayah.text}
            </span>
            <span
              className={`ayah-end-marker inline-block mx-1.5 text-[0.75em] select-none align-middle font-medium transition-all ${
                ayah.isWaqof ? 'ayah-waqof' : ''
              } ${isClickable ? 'cursor-pointer hover:opacity-80 active:scale-95' : ''}`}
              style={{ fontFamily: '"KFGQPC_Hafs", "Noto Naskh Arabic", serif' }}
              onClick={isClickable ? () => onToggleWaqof!(ayah) : undefined}
              role={isClickable ? 'button' : undefined}
              tabIndex={isClickable ? 0 : undefined}
              onKeyDown={
                isClickable
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onToggleWaqof!(ayah);
                      }
                    }
                  : undefined
              }
              title={getMarkerTitle(ayah)}
            >
              ۝{ayah.ayahNumber}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};
