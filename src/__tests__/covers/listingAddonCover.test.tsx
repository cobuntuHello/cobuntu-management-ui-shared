import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { AddonCard } from "../../listings/v2/addons";
import { AddonAsk, AddonCardView } from "../../listings/v2/merged";
import type { Say } from "../../listings/v2/copy";
import type { CoverEvent } from "../../covers/types";

/*
 * A platform add-on (a WhatsApp post, an Instagram story) with no photo of its
 * own previews the item inside the platform's frame: the item's picture, or
 * its made cover, never an empty frame.
 */
const say = ((key: string) => key) as unknown as Say;
const card = (over: Partial<AddonCard> = {}): AddonCard => ({
    addonId: "a1", name: "WhatsApp community post", description: null, image: null, mark: "whatsapp",
    priceCents: 2500, vatCents: 0, isFromPrice: false, state: "add", selectionId: "s1", required: false,
    failed: false, paidAt: null, proposedCents: null, dueCents: null, payUrl: null, decidedAt: null,
    ...over,
});
const cover: CoverEvent = { kind: "event", id: "evt", name: "Supper club", startDate: null };

describe("add-on previews", () => {
    it("frames the item's made cover when the add-on has no photo and the item has no picture", () => {
        const { container } = render(<AddonCardView say={say} card={card()} cur="EUR" community="Pathseekers" cover={cover} />);
        expect(container.querySelector('.cbtm-ao-frame[data-mark="whatsapp"] [data-cover]')).not.toBeNull();
    });

    it("frames the item's own picture when it has one", () => {
        const { container } = render(<AddonCardView say={say} card={card()} cur="EUR" community="Pathseekers" cover={{ ...cover, cardImageUrl: "https://img/card.jpg" }} />);
        expect(container.querySelector(".cbtm-ao-frame img")?.getAttribute("src")).toBe("https://img/card.jpg");
    });

    it("keeps the add-on's own photo when it has one", () => {
        const { container } = render(<AddonCardView say={say} card={card({ image: "https://img/addon.jpg" })} cur="EUR" community="Pathseekers" cover={cover} />);
        expect(container.querySelector(".cbtm-ao-img")?.getAttribute("src")).toBe("https://img/addon.jpg");
        expect(container.querySelector(".cbtm-ao-frame")).toBeNull();
    });

    it("frames the cover in the reviewer's answer card too", () => {
        const { container } = render(<AddonAsk say={say} card={card()} cur="EUR" cover={cover} value={null} onPick={() => {}} />);
        expect(container.querySelector(".cbtm-rq-stage .cbtm-ao-frame [data-cover]")).not.toBeNull();
    });
});
