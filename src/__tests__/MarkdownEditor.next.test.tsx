/**
 * The description editor inside a Next.js app, which both of ours are.
 *
 * There the editor library hands out no editor on the first render unless it is
 * told to, and everything around the text reads it: the whole page went down.
 * No test page says "Next.js", so every other test passed. This file says it,
 * before the library is loaded, because it looks only once.
 */
import { it, expect, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { MarkdownEditor } from "../editor/MarkdownEditor";
import { descriptionText, loadDescriptionEditor, typeInDescription } from "../testing/descriptionEditor";

vi.hoisted(() => { (window as unknown as { next: object }).next = { version: "15.0.0", appDir: true }; });

it("opens with its text and can be written in, inside a Next.js app", async () => {
  await loadDescriptionEditor();
  const onChange = vi.fn();
  render(<MarkdownEditor value="**Hello** you" onChange={onChange} />);
  expect(descriptionText()).toBe("Hello you");
  await act(async () => typeInDescription(" all"));
  expect(onChange).toHaveBeenLastCalledWith("**Hello** you all");
});
