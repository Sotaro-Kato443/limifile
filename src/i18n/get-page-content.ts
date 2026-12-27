import { isEnOnlyPage, isJaOnlyPage } from "../config/public-pages";
import { en } from "./page-content/en";
import { ja } from "./page-content/ja";
import type { ImplementedLocaleKey } from "./get-dictionary";
import type {
  EnglishPageContent,
  JapanesePageContent,
  ToolPageAboutContent,
  ToolPageAboutKey,
} from "./page-content-types";

const PAGE_CONTENT_EN: EnglishPageContent = en;
const PAGE_CONTENT_JA: JapanesePageContent = ja;

/** localeに対応するトップ・ツールページの説明とFAQ。 */
export function getPageContent(
  locale: ImplementedLocaleKey,
): EnglishPageContent | JapanesePageContent {
  return locale === "en" ? PAGE_CONTENT_EN : PAGE_CONTENT_JA;
}

/** 翻訳の無いページにはfallbackしない。 */
export function getToolPageAbout(
  locale: ImplementedLocaleKey,
  key: ToolPageAboutKey,
): ToolPageAboutContent {
  if (locale === "en") {
    if (isJaOnlyPage(key)) {
      throw new Error(
        `getToolPageAbout: page "${key}" has no English content — it is a Japanese-only page.`,
      );
    }
    return PAGE_CONTENT_EN.tools[key];
  }
  if (isEnOnlyPage(key)) {
    throw new Error(
      `getToolPageAbout: page "${key}" has no Japanese content — it is an English-only page.`,
    );
  }
  return PAGE_CONTENT_JA.tools[key];
}
