import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeArabic, normalizePhonetic, getPackageAyahList } from '../src/services/SearchService';
import { stripLeadingBasmalah } from '../src/services/QuranService';
import { CurriculumService } from '../src/services/CurriculumService';
import { groupQcfLines } from '../src/utils/PackageResolver';
import type { Ayah, Layer1Card, Layer3Item } from '../src/core/types';

test('SearchService: normalizeArabic removes harakat and normalizes glyphs', () => {
  // Tashkeel removal and dagger alif normalization
  assert.equal(normalizeArabic('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'), 'بسم الله الرحمان الرحيم');
  // Alif forms normalization (أ, إ, آ, ٱ -> ا)
  assert.equal(normalizeArabic('إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ'), 'اياك نعبد واياك نستعين');
  // Ta marbutah normalization (ة -> ه)
  assert.equal(normalizeArabic('سُورَةُ الْفَاتِحَةِ'), 'سوره الفاتحه');
});

test('SearchService: normalizePhonetic enables conversational Indonesian phonetic matching', () => {
  // Indonesian colloquial phonetic equivalence
  const formal = normalizePhonetic('Qul huwallāhu aḥad');
  const informal1 = normalizePhonetic('kulhu wallahu ahad');
  const informal2 = normalizePhonetic('qulhuwallahu ahad');
  assert.equal(formal, informal1);
  assert.equal(formal, informal2);

  // Bismillah phonetic equivalence (rohman -> rahman, double vowel reduction)
  assert.equal(
    normalizePhonetic('Bismillāhir-raḥmānir-raḥīm'),
    normalizePhonetic('bismillahirrohmanirrohim')
  );

  // Shomad / Somad / Samad
  assert.equal(
    normalizePhonetic('Allāhuṣ-ṣamad'),
    normalizePhonetic('allahu somad')
  );
});

test('QuranService: stripLeadingBasmalah strips basmalah on non-Fatihah verses', () => {
  const withBasmalah = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ الم';
  assert.equal(stripLeadingBasmalah(withBasmalah), 'الم');

  const withoutBasmalah = 'الم ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ';
  assert.equal(stripLeadingBasmalah(withoutBasmalah), withoutBasmalah);

  const emptyText = '';
  assert.equal(stripLeadingBasmalah(emptyText), '');
});

test('Waqof Customization: preserves isWaqof property on Ayah model', () => {
  const ayahWithWaqof: Ayah = {
    surahId: 2,
    ayahNumber: 5,
    text: 'أُولَٰئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ ۖ وَأُولَٰئِكَ هُمُ الْمُفْلِحُونَ',
    isWaqof: true,
  };

  const ayahNormal: Ayah = {
    surahId: 2,
    ayahNumber: 6,
    text: 'إِنَّ الَّذِينَ كَفَرُوا سَوَاءٌ عَلَيْهِمْ',
  };

  assert.equal(ayahWithWaqof.isWaqof, true);
  assert.equal(ayahNormal.isWaqof, undefined);

  // Simulating ayah resolution preservation
  const resolvedList: Ayah[] = [ayahWithWaqof, ayahNormal].map((a) => ({
    ...a,
    text: a.text.trim(),
    isWaqof: a.isWaqof === true ? true : undefined,
  }));

  assert.equal(resolvedList[0].isWaqof, true);
  assert.equal(resolvedList[1].isWaqof, undefined);
});

test('CurriculumService: filterPublishedLayers excludes drafts at all 3 layers', () => {
  const layers: Layer1Card[] = [
    {
      id: 'l1-pub',
      title: 'Jilid',
      order: 1,
      isPublished: true,
      cards: [
        {
          id: 'l2-pub',
          layer1Id: 'l1-pub',
          title: 'Jilid 2',
          order: 1,
          isPublished: true,
          items: [
            { id: 'i2', layer1Id: 'l1-pub', layer2Id: 'l2-pub', title: 'Paket 02', surahId: 1, startAyah: 1, endAyah: 7, order: 2, isPublished: true },
            { id: 'i1', layer1Id: 'l1-pub', layer2Id: 'l2-pub', title: 'Paket 01', surahId: 1, startAyah: 1, endAyah: 7, order: 1, isPublished: true },
            { id: 'i3', layer1Id: 'l1-pub', layer2Id: 'l2-pub', title: 'Draft', surahId: 1, startAyah: 1, endAyah: 7, order: 3, isPublished: false },
          ],
        },
        {
          id: 'l2-draft',
          layer1Id: 'l1-pub',
          title: 'Jilid Draft',
          order: 2,
          isPublished: false,
          items: [
            { id: 'i4', layer1Id: 'l1-pub', layer2Id: 'l2-draft', title: 'Hidden', surahId: 1, startAyah: 1, endAyah: 7, order: 1, isPublished: true },
          ],
        },
      ],
    },
    { id: 'l1-draft', title: 'Hidden L1', order: 2, isPublished: false, cards: [] },
  ];

  const published = CurriculumService.filterPublishedLayers(layers);
  assert.equal(published.length, 1);
  assert.equal(published[0].cards.length, 1);
  assert.deepEqual(published[0].cards[0].items.map((i) => i.id), ['i1', 'i2']);
});

test('CurriculumService: compactLayerForStorage strips duplicate root customAyahs and derived fields', () => {
  const layer: Layer1Card = {
    id: 'l1',
    title: 'Koleksi',
    order: 1,
    isPublished: true,
    cards: [
      {
        id: 'l2',
        layer1Id: 'l1',
        title: 'Jilid 2',
        order: 1,
        isPublished: true,
        items: [
          {
            id: 'item-sec',
            layer1Id: 'l1',
            layer2Id: 'l2',
            title: 'Paket 08',
            surahId: 112,
            startAyah: 1,
            endAyah: 2,
            order: 8,
            isPublished: true,
            customAyahs: [{ ayahNumber: 1, text: 'dup', glyphCode: 'xxx', latin: 'dup' }],
            sections: [
              {
                id: 's1',
                surahId: 112,
                startAyah: 1,
                endAyah: 2,
                customAyahs: [
                  { ayahNumber: 1, text: 'قُلْ هُوَ اللَّهُ أَحَدٌ', glyphCode: 'g1', pageNumber: 604, latin: 'qul', translation: 'katakan', isWaqof: true },
                  { ayahNumber: 2, text: 'اللَّهُ الصَّمَدُ', glyphCode: 'g2', isWaqof: false },
                ],
              },
            ],
          },
          {
            id: 'item-legacy',
            layer1Id: 'l1',
            layer2Id: 'l2',
            title: 'Legacy',
            surahId: 112,
            startAyah: 1,
            endAyah: 1,
            order: 1,
            isPublished: true,
            customAyahs: [{ ayahNumber: 1, text: 'legacy', glyphCode: 'g1', isWaqof: true }],
          },
        ],
      },
    ],
  };

  const compacted = CurriculumService.compactLayerForStorage(layer);
  const secItem = compacted.cards[0].items[0];
  assert.equal('customAyahs' in secItem, false);
  assert.deepEqual(secItem.sections?.[0].customAyahs, [
    { ayahNumber: 1, text: 'قُلْ هُوَ اللَّهُ أَحَدٌ', isWaqof: true },
    { ayahNumber: 2, text: 'اللَّهُ الصَّمَدُ' },
  ]);

  const legacyItem = compacted.cards[0].items[1];
  assert.deepEqual(legacyItem.customAyahs, [{ ayahNumber: 1, text: 'legacy', isWaqof: true }]);
});

test('SearchService: getPackageAyahList reads customAyahs across all sections', () => {
  const multiSectionItem: Layer3Item = {
    id: 'multi',
    layer1Id: 'l1',
    layer2Id: 'l2',
    title: 'Multi',
    surahId: 112,
    startAyah: 1,
    endAyah: 1,
    order: 1,
    isPublished: true,
    sections: [
      { id: 's1', surahId: 112, startAyah: 1, endAyah: 1, customAyahs: [{ ayahNumber: 1, text: 'قُلْ هُوَ اللَّهُ أَحَدٌ' }] },
      { id: 's2', surahId: 113, startAyah: 1, endAyah: 1, customAyahs: [{ ayahNumber: 1, text: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ' }] },
    ],
  };

  const ayahs = getPackageAyahList(multiSectionItem);
  assert.equal(ayahs.length, 2);
  assert.equal(ayahs[0].surahId, 112);
  assert.equal(ayahs[1].surahId, 113);
});

test('PackageResolver: groupQcfLines groups words by Mushaf (page, lineNumber) and falls back cleanly', () => {
  const ayahs: Ayah[] = [
    {
      surahId: 40,
      ayahNumber: 39,
      text: 'a1',
      pageNumberV2: 471,
      words: [
        { codeV2: 'w1', pageNumberV2: 471, lineNumber: 11 },
        { codeV2: 'w2', pageNumberV2: 471, lineNumber: 12 },
        { codeV2: 'e1', pageNumberV2: 471, lineNumber: 12, isEnd: true },
      ],
    },
    {
      surahId: 40,
      ayahNumber: 40,
      text: 'a2',
      pageNumberV2: 471,
      words: [
        { codeV2: 'w3', pageNumberV2: 471, lineNumber: 12 },
        { codeV2: 'e2', pageNumberV2: 472, lineNumber: 1, isEnd: true },
      ],
    },
  ];

  const lines = groupQcfLines(ayahs, 'v2');
  assert.ok(lines);
  assert.equal(lines.length, 3);
  assert.deepEqual(lines[0].tokens.map((t) => t.code), ['w1']);
  assert.deepEqual(lines[1].tokens.map((t) => t.code), ['w2', 'e1', 'w3']);
  assert.equal(lines[1].tokens[1].isEnd, true);
  assert.equal(lines[1].tokens[1].ayah.ayahNumber, 39);
  assert.equal(lines[2].page, 472);
  assert.equal(lines[2].lineNumber, 1);

  // Offline ayah without word-level line_number returns null for tight fallback
  assert.equal(groupQcfLines([{ ayahNumber: 1, text: 'offline', glyphCodeV2: 'g1 g2' }], 'v2'), null);
});
