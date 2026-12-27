import { isEnOnlyPage, isJaOnlyPage } from "../config/public-pages";
import type {
  EnglishToolPageKey,
  JapaneseToolPageKey,
  ToolPageKey,
} from "../config/tool-page-config";
import { en } from "./tool-content/en";
import { ja } from "./tool-content/ja";
import type { ImplementedLocaleKey } from "./get-dictionary";
import type { ToolContent } from "./schema";

const TOOL_CONTENT_EN: Record<EnglishToolPageKey, ToolContent> = en;
const TOOL_CONTENT_JA: Record<JapaneseToolPageKey, ToolContent> = ja;

/** 実在するlocaleのコンテンツを返し、存在しない組み合わせは例外にする。 */
export function getToolContent(locale: ImplementedLocaleKey, key: ToolPageKey): ToolContent {
  if (locale === "en") {
    if (isJaOnlyPage(key)) {
      throw new Error(
        `getToolContent: page "${key}" has no English content — it is a Japanese-only page.`,
      );
    }
    return TOOL_CONTENT_EN[key];
  }
  if (isEnOnlyPage(key)) {
    throw new Error(
      `getToolContent: page "${key}" has no Japanese content — it is an English-only page.`,
    );
  }
  return TOOL_CONTENT_JA[key];
}
