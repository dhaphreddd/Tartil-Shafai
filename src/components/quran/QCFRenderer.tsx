import React, { useEffect, useState } from 'react';
import type { Ayah } from '@/core/types';
import { loadQCFPageFont } from '@/utils/FontManager';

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
      const pageNumbers = Array.from(
        new Set(
          ayahs
            .map((a) => (version === 'v1' ? (a.pageNumberV1 || a.pageNumber) : (a.pageNumberV2 || a.pageNumber)))
            .filter((p): p is number => typeof p === 'number' && p > 0)
        )
      );

      await Promise.all(pageNumbers.map((page) => loadQCFPageFont(page, version)));
      if (isMounted) setFontsLoaded(true);
    }

    loadRequiredFonts();
    return () => {
      isMounted = false;
    };
  }, [ayahs, version]);

  if (!ayahs || ayahs.length === 0) {
    return <div className="text-center p-8 opacity-60">Tidak ada ayat untuk ditampilkan.</div>;
  }

  const isClickable = Boolean(isAdmin && onToggleWaqof);

  const getMarkerTitle = (ayah: Ayah) =>
    isAdmin
      ? ayah.isWaqof
        ? `Ayat ${ayah.ayahNumber} (Waqaf aktif — Klik untuk hapus)`
        : `Ayat ${ayah.ayahNumber} (Klik untuk tandai Waqaf)`
      : ayah.isWaqof
        ? `Ayat ${ayah.ayahNumber} (Tanda Waqaf)`
        : `Ayat ${ayah.ayahNumber}`;

  // Continuous flowing layout with tight native QCF glyph spacing (no artificial spaces or forced line breaks)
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

        const pagePad = pageNumber ? String(pageNumber).padStart(3, '0') : '';
        const fontList = pageNumber
          ? `"p${pageNumber}-${version}", "p${pageNumber}", "QCF_P${pagePad}", "KFGQPC_Hafs", serif`
          : '"KFGQPC_Hafs", serif';
        const keyPrefix = `${ayah.surahId || 's'}-${ayah.ayahNumber}-${idx}-${version}`;

        if (glyph) {
          const tokens = glyph.trim().split(/\s+/).filter(Boolean);
          const wordTokens = tokens.length > 1 ? tokens.slice(0, -1) : tokens;
          const markerGlyph = tokens.length > 1 ? tokens[tokens.length - 1] : null;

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
              {markerGlyph && (
                <span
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
                  {markerGlyph}
                </span>
              )}
            </React.Fragment>
          );
        }

        return (
          <React.Fragment key={keyPrefix}>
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
