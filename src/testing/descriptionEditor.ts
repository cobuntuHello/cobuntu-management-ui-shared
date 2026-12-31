/**
 * For tests of screens that hold a description editor, here and in the
 * packages and apps that use this one.
 *
 * The editor is not a text field: `fireEvent.change` has nothing to change.
 * These do what a person does, on the editor itself.
 */
import type { Editor } from "@tiptap/core";
import { preloadDescriptionEditor } from "../editor/MarkdownEditor";

/** Call before the first render, so the editor is there from the start. */
export function loadDescriptionEditor(): Promise<void> {
  // The test browsers have no Selection.modify, which the editor calls to step past a photo or a mention.
  if (typeof Selection !== "undefined" && typeof Selection.prototype.modify !== "function") Selection.prototype.modify = () => {};
  return preloadDescriptionEditor();
}

export function descriptionBox(within: ParentNode = document): HTMLElement {
  const box = within.querySelector<HTMLElement>(".cobuntu-rich-text");
  if (!box) throw new Error("No description editor here. Was loadDescriptionEditor() awaited before rendering?");
  return box;
}

export const descriptionEditor = (within?: ParentNode): Editor => (descriptionBox(within) as HTMLElement & { editor: Editor }).editor;

/** The words in the box, a line for each line. */
export const descriptionText = (within?: ParentNode): string => descriptionEditor(within).getText({ blockSeparator: "\n" });

/** Type at the end of the text, or where `at` says. Wrap in act(). */
export function typeInDescription(text: string, within?: ParentNode, at?: number): void {
  const editor = descriptionEditor(within);
  editor.commands.setTextSelection(at ?? editor.state.doc.content.size - 1);
  editor.view.dom.dispatchEvent(new FocusEvent("focus"));
  editor.view.dispatch(editor.state.tr.insertText(text));
}

/** Replace everything with `text`, as selecting all and typing would. Wrap in act(). */
export function rewriteDescription(text: string, within?: ParentNode): void {
  const editor = descriptionEditor(within);
  editor.chain().selectAll().deleteSelection().run();
  typeInDescription(text, within);
}
