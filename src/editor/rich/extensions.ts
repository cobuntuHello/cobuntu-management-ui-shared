/**
 * What the editor adds to the text's own shape (schema.ts): the hint, the
 * length limit, photo uploads and the keys.
 */
import { Extension, InputRule, markInputRule, type Extensions } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { Placeholder, Selection } from "@tiptap/extensions";
import { descriptionExtensions } from "./schema";
import { visibleLength } from "./markdown";
import { photoUploads, type Uploads } from "./photos";
import { Photo } from "./PhotoView";

export interface EditorSettings {
  placeholder: string;
  maxLength: number;
  openLink: () => void;
}

/**
 * Refuses an edit that passes the limit, as the old text box did. One that
 * shortens the text always goes through, so a description that is already too
 * long can be trimmed; so do undo and loading, which only bring back what was there.
 */
const limit = (settings: () => EditorSettings) => new Plugin({
  filterTransaction(tr, state) {
    if (!tr.docChanged || tr.getMeta("preventUpdate") || tr.getMeta("history$")) return true;
    const length = visibleLength(tr.doc);
    return length <= settings().maxLength || length < visibleLength(state.doc);
  },
});

/**
 * `**bold**` as it is typed, for those who know it. The mark must touch the
 * words, as it must on the page: the library's own rules also take "2 * 3 * 4"
 * for italics.
 */
const TYPED: [string, RegExp][] = [
  ["bold", /(?:^|\s)(\*\*(?![\s*])([^*]*[^\s*])\*\*)$/],
  ["bold", /(?:^|\s)(__(?![\s_])([^_]*[^\s_])__)$/],
  ["italic", /(?:^|\s)(\*(?![\s*])([^*]*[^\s*])\*)$/],
  ["italic", /(?:^|\s)(_(?![\s_])([^_]*[^\s_])_)$/],
  ["strike", /(?:^|\s)(~~(?![\s~])([^~]*[^\s~])~~)$/],
];
/** Whose typing rules are used: every one but the three marks above, which have ours. */
export const TYPING_RULES = ["heading", "bulletList", "orderedList", "blockquote", "code", "codeBlock", "horizontalRule", "descriptionKeys"];

export function editorExtensions(settings: () => EditorSettings, uploads: Uploads): Extensions {
  return [
    ...descriptionExtensions().filter((e) => e.name !== "image"),
    Photo,
    Placeholder.configure({ placeholder: () => settings().placeholder, showOnlyWhenEditable: false }),
    // Keeps the chosen words marked while their link is typed in another field.
    Selection.configure({ className: "is-selected" }),
    Extension.create({
      name: "descriptionKeys",
      addInputRules(): InputRule[] {
        return TYPED.map(([name, find]) => markInputRule({ find, type: this.editor.schema.marks[name] }));
      },
      addProseMirrorPlugins: () => [limit(settings), photoUploads(uploads)],
      addKeyboardShortcuts() {
        return {
          // A new line is a new line, whichever way it is asked for.
          "Shift-Enter": ({ editor }) => editor.commands.first(({ commands }) => [() => commands.newlineInCode(), () => commands.splitBlock()]),
          "Mod-k": () => { settings().openLink(); return true; },
          // A name goes whole: half of one would still link to the person.
          Backspace: ({ editor }) => {
            const { $from, empty } = editor.state.selection;
            const before = $from.nodeBefore;
            if (!empty || before?.type.name !== "mention") return false;
            return editor.commands.deleteRange({ from: $from.pos - before.nodeSize, to: $from.pos });
          },
        };
      },
    }),
  ];
}
