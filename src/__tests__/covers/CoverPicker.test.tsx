import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as React from "react";
import { CoverPicker, coverStyleFor, type CoverEvent, type CoverProduct, type CoverUpload } from "../../covers";

/*
 * The cover picker (backend docs/features/listing-covers.md, mocks P1 to P3):
 * made covers, the person's own covers, or a photo from the device. It only
 * reports the choice; MediaManager's tests cover what a choice does.
 */

const product: CoverProduct = { kind: "digital", id: "p-orbital", name: "Orbital Bag", sellerName: "Ana" };
const event: CoverEvent = { kind: "event", id: "e-dinner", name: "Long Table Dinner", startDate: "2027-01-16T19:00:00Z" };
const UPLOADS: CoverUpload[] = [
    { url: "https://img/hanger.jpg", listingId: "p1", listingKind: "product", listingName: "Clothes hanger", usedAt: "2026-11-12T10:00:00Z" },
    { url: "https://img/dictionary.jpg", listingId: "p2", listingKind: "course", listingName: "3D Printing Dictionary", usedAt: "2026-12-02T10:00:00Z" },
];

function open(over: Partial<React.ComponentProps<typeof CoverPicker>> = {}) {
    const props = {
        listing: product, aspect: 4 / 3, communityName: "DDDIMO",
        onUseStyle: vi.fn(), onFrameUpload: vi.fn(), onUpload: vi.fn(), onClose: vi.fn(),
        ...over,
    };
    render(<CoverPicker {...props} />);
    return props;
}

describe("CoverPicker: made for you", () => {
    it("opens on the nine made covers, the listing's own first and already picked", () => {
        open();
        const covers = within(screen.getByRole("radiogroup", { name: "Made for you" })).getAllByRole("radio");
        expect(covers).toHaveLength(9);
        expect(covers[0]).toHaveAttribute("aria-checked", "true");
        expect(covers[0].getAttribute("aria-label")).toMatch(/Current cover$/);
        expect(covers.slice(1).every((c) => c.getAttribute("aria-checked") === "false")).toBe(true);
    });

    it("starts from the stored choice when the host made one", () => {
        open({ listing: { ...product, coverStyle: "plate-page" } });
        expect(screen.getAllByRole("radio")[0]).toHaveAccessibleName("Plate, page ground. Current cover");
    });

    it("Use this cover hands over the one picked", () => {
        const onUseStyle = vi.fn();
        open({ onUseStyle });
        const other = screen.getAllByRole("radio")[4];
        fireEvent.click(other);
        expect(other).toHaveAttribute("aria-checked", "true");
        fireEvent.click(screen.getByRole("button", { name: "Use this cover" }));
        expect(onUseStyle).toHaveBeenCalledTimes(1);
        expect(onUseStyle.mock.calls[0][0]).not.toBe(coverStyleFor(product));
    });

    it("says what the covers are drawn from, for an event and for an item, in the community's name", () => {
        open({ listing: event, aspect: 1 });
        expect(screen.getByText("Drawn from your event's name, date and place in DDDIMO's colours.")).toBeInTheDocument();
    });
});

describe("CoverPicker: your uploads", () => {
    it("lists the person's covers, named after their listing, and frames the one picked", async () => {
        const p = open({ loadUploads: async () => UPLOADS });
        fireEvent.click(screen.getByRole("tab", { name: "Your uploads" }));
        const tiles = await screen.findAllByRole("radio");
        expect(tiles.map((t) => t.getAttribute("aria-label"))).toEqual(["Clothes hanger, 12 Nov", "3D Printing Dictionary, 2 Dec"]);

        const frame = screen.getByRole("button", { name: "Frame this photo" });
        expect(frame).toBeDisabled();
        fireEvent.click(tiles[1]);
        fireEvent.click(frame);
        expect(p.onFrameUpload).toHaveBeenCalledWith("https://img/dictionary.jpg");
    });

    it("says so when there are none yet", async () => {
        open({ loadUploads: async () => [] });
        fireEvent.click(screen.getByRole("tab", { name: "Your uploads" }));
        expect(await screen.findByText("No covers on your other listings yet")).toBeInTheDocument();
    });

    it("offers to try again when they do not load", async () => {
        const load = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(UPLOADS);
        open({ loadUploads: load });
        fireEvent.click(screen.getByRole("tab", { name: "Your uploads" }));
        fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
        await waitFor(() => expect(screen.getAllByRole("radio")).toHaveLength(2));
    });

    it("is not offered when the host gives no way to load them", () => {
        open();
        expect(screen.queryByRole("tab", { name: "Your uploads" })).toBeNull();
    });
});

describe("CoverPicker: upload", () => {
    it("hands over the photo chosen from the device", () => {
        const p = open();
        fireEvent.click(screen.getByRole("tab", { name: "Upload" }));
        const file = new File(["x"], "mine.jpg", { type: "image/jpeg" });
        fireEvent.change(screen.getByTestId("cover-upload-input"), { target: { files: [file] } });
        expect(p.onUpload).toHaveBeenCalledWith([file]);
    });

    it("has nothing to confirm in its footer, only Cancel", () => {
        const p = open();
        fireEvent.click(screen.getByRole("tab", { name: "Upload" }));
        expect(screen.queryByRole("button", { name: "Use this cover" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(p.onClose).toHaveBeenCalled();
    });
});
