import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActionModalShell, splitUnsaved } from "../ui/ActionModalShell";

afterEach(() => vi.restoreAllMocks());

const open = (unsavedCount: number, unsavedMessage?: (n: number) => string) => {
    const onClose = vi.fn();
    const shell = (count: number) => (
        <ActionModalShell title="Add attendees" isOpen unsavedCount={count} unsavedMessage={unsavedMessage} onClose={onClose} footer={null}>people</ActionModalShell>
    );
    const view = render(shell(unsavedCount));
    return { onClose, recount: (n: number) => view.rerender(shell(n)) };
};
/** The first X is the window's own; the question's comes after it. */
const pressX = () => userEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
const asked = () => screen.queryByRole("button", { name: "Discard" }) !== null;

describe("closing with people picked", () => {
    it("asks in our own window, never the browser's", async () => {
        const native = vi.fn();
        vi.stubGlobal("confirm", native);
        const { onClose } = open(2);
        await pressX();
        expect(screen.getByText("Discard and close?")).toBeInTheDocument();
        expect(screen.getByText("You have 2 recipients staged.")).toBeInTheDocument();
        expect(native).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
        vi.unstubAllGlobals();
    });

    it("Keep editing stays, Discard closes once", async () => {
        const { onClose } = open(1);
        await pressX();
        await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));
        expect(asked()).toBe(false);
        expect(onClose).not.toHaveBeenCalled();
        await pressX();
        await userEvent.click(screen.getByRole("button", { name: "Discard" }));
        expect(asked()).toBe(false);
        expect(onClose).toHaveBeenCalledOnce();
    });

    it("Escape asks, and Escape again keeps editing", () => {
        const { onClose } = open(1);
        fireEvent.keyDown(window, { key: "Escape" });
        expect(asked()).toBe(true);
        fireEvent.keyDown(window, { key: "Escape" });
        expect(asked()).toBe(false);
        expect(onClose).not.toHaveBeenCalled();
    });

    it("with nothing picked it just closes", async () => {
        const none = open(0);
        await pressX();
        expect(none.onClose).toHaveBeenCalledOnce();
    });

    it("drops the question when the last person is removed underneath it", async () => {
        const { recount, onClose } = open(1);
        await pressX();
        expect(asked()).toBe(true);
        recount(0);
        expect(asked()).toBe(false);
        expect(onClose).not.toHaveBeenCalled();
    });
});

describe("splitUnsaved", () => {
    it("makes the closing question the title, in every script the apps use", () => {
        expect(splitUnsaved("You have people staged. Discard them?")).toEqual({ title: "Discard them?", message: "You have people staged." });
        expect(splitUnsaved("Tienes 2 destinatarios preparados. ¿Descartar y cerrar?")).toEqual({ title: "¿Descartar y cerrar?", message: "Tienes 2 destinatarios preparados." });
        expect(splitUnsaved("Έχεις 2 παραλήπτες σε αναμονή. Απόρριψη και κλείσιμο;").title).toBe("Απόρριψη και κλείσιμο;");
        expect(splitUnsaved("2件の宛先が選択されています。破棄して閉じますか？").title).toBe("破棄して閉じますか？");
    });

    it("leaves any other text whole, under the window's own title", () => {
        expect(splitUnsaved("Discard the people you picked?")).toEqual({ message: "Discard the people you picked?" });
    });
});
