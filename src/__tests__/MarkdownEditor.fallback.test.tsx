/** When the editor cannot be fetched, the description can still be written. */
import { it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MarkdownEditor } from "../editor/MarkdownEditor";

vi.mock("../editor/rich/RichEditor", () => { throw new Error("offline"); });

it("shows the text while it waits, then the markdown to edit", async () => {
  const onChange = vi.fn();
  render(<MarkdownEditor value="**Hello**" onChange={onChange} />);
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.getByText(/Hello/)).toBeInTheDocument();
  const box = await waitFor(() => screen.getByRole("textbox", { name: "Description" }));
  expect(box).toHaveValue("**Hello**");
  fireEvent.change(box, { target: { value: "**Hello** you" } });
  expect(onChange).toHaveBeenCalledWith("**Hello** you");
});
