import catalog from "./surah-catalog.json";

export type SurahMeta = {
  number: number;
  name_ar: string;
  name_translit: string;
  name_en: string;
  verse_count: number;
};

const surahs: SurahMeta[] = catalog.map((surah) => ({
  number: surah.number,
  name_ar: surah.name_ar,
  name_translit: surah.name_translit,
  name_en: surah.name_en,
  verse_count: surah.verse_count,
}));

export async function getAllSurahMeta(): Promise<SurahMeta[]> {
  return surahs;
}

export async function getSurahMeta(
  number: number,
): Promise<SurahMeta | null> {
  return surahs.find((surah) => surah.number === number) ?? null;
}
