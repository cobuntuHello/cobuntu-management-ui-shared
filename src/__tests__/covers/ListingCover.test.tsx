import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
    CoverBrandProvider,
    ListingCover,
    MadeCover,
    ManagementCopyProvider,
    coverStyleFor,
    type CoverEvent,
    type CoverProduct,
} from "../../index";

const event = (over: Partial<CoverEvent> = {}): CoverEvent => ({
    kind: "event",
    id: "0887f4c1-e8cd-432a-b940-0ad072e65a07",
    name: "Long Table Community Dinner",
    startDate: "2026-12-12T20:30:00Z",
    timezone: "Europe/Lisbon",
    locationFormat: "PHYSICAL",
    venueName: "The Long Room",
    ...over,
});
const course: CoverProduct = { kind: "course", id: "c1", name: "Designing for FDM Printing", sellerName: "BARDAC", moduleCount: 2 };
const brand = { brandColor: "#6E1A2B", bgColor: "#F4F4F2", textColor: "#0A0A0B" };

describe("ListingCover", () => {
    it("shows the listing's own picture when it has one", () => {
        const { container } = render(<ListingCover listing={event({ cardImageUrl: "https://img/card.jpg" })} brand={brand} />);
        expect(container.querySelector("img")?.getAttribute("src")).toBe("https://img/card.jpg");
        expect(container.querySelector("[data-cover]")).toBeNull();
    });

    it("a hero prefers the banner", () => {
        const { container } = render(
            <ListingCover listing={event({ cardImageUrl: "card", bannerUrl: "banner" })} size="hero" brand={brand} priority />,
        );
        const img = container.querySelector("img")!;
        expect(img.getAttribute("src")).toBe("banner");
        expect(img.getAttribute("loading")).toBe("eager");
    });

    it("draws the made cover when there is no picture, in the style the id picks", () => {
        const listing = event();
        const { container } = render(<ListingCover listing={listing} brand={brand} />);
        expect(container.querySelector("img")).toBeNull();
        expect(container.querySelector("[data-cover]")?.getAttribute("data-cover")).toBe(coverStyleFor(listing));
    });

    it("falls back to the made cover when the picture fails to load", () => {
        const { container } = render(<ListingCover listing={event({ cardImageUrl: "https://dead/link.jpg" })} brand={brand} />);
        fireEvent.error(container.querySelector("img")!);
        expect(container.querySelector("img")).toBeNull();
        expect(container.querySelector("[data-cover]")).not.toBeNull();
    });

    it("is decorative by default and named when given alt text", () => {
        const { container, rerender } = render(<MadeCover listing={event()} brand={brand} />);
        expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
        rerender(<MadeCover listing={event()} brand={brand} alt="Long Table Community Dinner" />);
        expect(screen.getByRole("img", { name: "Long Table Community Dinner" })).toBeTruthy();
    });

    it("fills its slot and sizes everything inside from it", () => {
        const { container } = render(<MadeCover listing={event()} brand={brand} className="rounded-xl" />);
        const root = container.firstElementChild as HTMLElement;
        expect(root.className).toBe("rounded-xl");
        expect(root.style.width).toBe("100%");
        expect(root.style.height).toBe("100%");
        expect(root.style.position).toBe("relative");
        expect(root.style.overflow).toBe("hidden");
    });

    it("keeps its layers to itself, so a badge laid over it shows above the artwork", () => {
        const { container } = render(
            <div style={{ position: "relative" }}>
                <MadeCover listing={event()} brand={brand} />
                <span style={{ position: "absolute" }}>Published</span>
            </div>,
        );
        const root = container.querySelector("[data-cover]") as HTMLElement;
        expect(root.style.isolation).toBe("isolate");
        // The layers inside it do stack with z-index: that is why it isolates.
        expect(root.querySelector("[style*='z-index']")).not.toBeNull();
    });

    it.each(["seal-brand", "masthead-deep", "plate-page"] as const)("%s prints the name and the facts", (style) => {
        const { container } = render(<MadeCover listing={event()} brand={brand} coverStyle={style} />);
        const text = container.textContent ?? "";
        expect(text).toContain(style.startsWith("seal") ? "LONG TABLE COMMUNITY DINNER" : "Long Table Community Dinner");
        expect(text).toContain("The Long Room");
    });

    it("sets every word in the community's heading font, the seal's date included", () => {
        const { container } = render(
            <MadeCover listing={event()} brand={{ ...brand, headingFont: "Figtree" }} coverStyle="seal-brand" />,
        );
        const day = [...container.querySelectorAll("div")].find((el) => el.textContent === "12")!;
        expect(day.closest("[style*='Figtree']")).not.toBeNull();
    });

    it("prints 'Date to be announced' and no number when the date is not set", () => {
        const { container } = render(<MadeCover listing={event({ startDate: null })} brand={brand} coverStyle="plate-brand" />);
        expect(container.textContent).toContain("Date to be announced");
        expect(container.textContent).not.toMatch(/\d/);
    });

    it("prints a course's seller and module count", () => {
        const { container } = render(<MadeCover listing={course} brand={brand} coverStyle="plate-page" />);
        expect(container.textContent).toContain("by BARDAC");
        expect(container.textContent).toContain("2 modules");
    });

    it("prints an article's author and read time, and shows its own mark when tiny", () => {
        const article = { kind: "article" as const, id: "a1", name: "Welcome!", authorName: "Stella Marie Viereck", readTimeMinutes: 2 };
        const { container } = render(<MadeCover listing={article} brand={brand} coverStyle="masthead-page" />);
        expect(container.textContent).toContain("Welcome!");
        expect(container.textContent).toContain("by Stella Marie Viereck");
        expect(container.textContent).toContain("2 min read");

        const tiny = render(<MadeCover listing={article} brand={brand} coverStyle="masthead-page" size="tiny" />);
        expect(tiny.container.querySelector("[data-cover-mark]")?.getAttribute("data-cover-mark")).toBe("article");
    });

    it("keeps one fact when tiny: an event's seal keeps its ring, a product shows its mark alone", () => {
        const tinyEvent = render(<MadeCover listing={event()} brand={brand} coverStyle="seal-brand" size="tiny" />);
        expect(tinyEvent.container.querySelector("textPath")).not.toBeNull();
        expect(tinyEvent.container.textContent).toContain("12");

        const tinyCourse = render(<MadeCover listing={course} brand={brand} coverStyle="seal-brand" size="tiny" />);
        expect(tinyCourse.container.querySelector("textPath")).toBeNull();
        // The mark names itself, so a host can tell a course's from a product's.
        expect(tinyCourse.container.querySelector("[data-cover-mark]")?.getAttribute("data-cover-mark")).toBe("course");
        expect(tinyCourse.container.textContent).not.toContain("BARDAC");

        const tinyPlate = render(<MadeCover listing={event()} brand={brand} coverStyle="plate-page" size="tiny" />);
        expect(tinyPlate.container.textContent).not.toContain("The Long Room");
    });

    it("takes the brand from the host's provider", () => {
        const { container } = render(
            <CoverBrandProvider brand={{ brandColor: "#060633" }}>
                <MadeCover listing={event()} coverStyle="plate-brand" />
            </CoverBrandProvider>,
        );
        expect((container.firstElementChild as HTMLElement).style.background).toMatch(/#060633|rgb\(6, 6, 51\)/);
    });

    it("prints in the host's language", () => {
        const pt: Record<string, string> = {
            "shared.managementUi.locale": "pt-PT",
            "shared.managementUi.cover.dateTba": "Data a anunciar",
        };
        const t = (key: string) => pt[key] ?? key;
        const { container } = render(
            <ManagementCopyProvider t={t}>
                <MadeCover listing={event({ startDate: null })} brand={brand} coverStyle="plate-brand" />
            </ManagementCopyProvider>,
        );
        expect(container.textContent).toContain("Data a anunciar");
    });
});
