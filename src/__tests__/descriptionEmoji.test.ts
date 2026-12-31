import { describe, it, expect, beforeEach, vi } from "vitest";
import { EMOJI_GROUPS, loadEmojiNames, recentEmojis, rememberEmoji, searchEmojis } from "../editor/rich/emoji";

const LOCALES = ["ca", "cs", "da", "de-DE", "el", "en-GB", "es", "fi", "fr", "hu", "it", "ja", "ko", "nl", "no", "nb-NO", "pl", "pt-PT", "pt-BR", "ro", "ru", "sv", "tr", "uk", "zh-CN", "xx"];
const ALL = Object.values(EMOJI_GROUPS).flatMap((g) => g.split(" "));

describe("emoji names", () => {
  // A line too many or too few would give every emoji after it the wrong name.
  it.each(LOCALES)("%s names every emoji", async (locale) => {
    const names = await loadEmojiNames(locale);
    expect(names.size).toBe(new Set(ALL).size);
    expect([...names.values()].filter((e) => !e.name)).toEqual([]);
  });

  it("each language finds its own words, with or without accents", async () => {
    const find = async (locale: string, query: string) => searchEmojis(await loadEmojiNames(locale), query);
    expect(await find("en-GB", "party")).toContain("🎉");
    expect(await find("pt-PT", "celebracao")).toContain("🎉");
    expect(await find("pt-BR", "Aniversário")).toContain("🎉");
    expect(await find("de-DE", "konfetti")).toContain("🎉");
    expect(await find("en-GB", "red heart")).toContain("❤️");
    expect(await find("en-GB", "qqqq")).toEqual([]);
  });

  it("names flags by their country, in the reader's language", async () => {
    expect((await loadEmojiNames("en-GB")).get("🇩🇪")?.name).toBe("Germany");
    expect(searchEmojis(await loadEmojiNames("pt-PT"), "alemanha")).toEqual(["🇩🇪"]);
  });
});

describe("recently used", () => {
  beforeEach(() => localStorage.clear());

  it("newest first, each once, sixteen at most", () => {
    for (const e of ALL.slice(0, 20)) rememberEmoji(e);
    rememberEmoji(ALL[10]);
    expect(recentEmojis()).toHaveLength(16);
    expect(recentEmojis().slice(0, 2)).toEqual([ALL[10], ALL[19]]);
  });

  it("works without storage, and past what someone else stored there", () => {
    localStorage.setItem("cobuntu.recentEmojis", "{not json");
    expect(recentEmojis()).toEqual([]);
    const blocked = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(() => rememberEmoji("🎉")).not.toThrow();
    blocked.mockRestore();
  });
});
