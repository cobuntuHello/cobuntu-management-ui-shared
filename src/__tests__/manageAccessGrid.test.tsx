/**
 * The /manage header's three answers (manage/ManageAccessGrid.tsx).
 *
 * What it pins: every way someone reaches /manage reads true. The role names
 * the capacity that grants the most, a second role goes under it, "You can"
 * always says who is paid, an ended item is read only for everyone, and the
 * listing count is the same whoever looks.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  ManageAccessGrid,
  manageAccessFacts,
  MANAGE_ACCESS_CSS,
  type ManageAccessInput,
} from "../manage/ManageAccessGrid";
import { MANAGEMENT_UI_MESSAGES_EN } from "../i18n/messages.en";
import { ManagementCopyProvider, createSharedTranslator } from "../i18n";
import { lightLook } from "../theme/namedColours";

const FSC = { kind: "community" as const, name: "Finance Social Club" };
const ANA = { kind: "person" as const, name: "Ana Costa" };
const base = (over: Partial<ManageAccessInput>): ManageAccessInput => ({
  kind: "event",
  role: null,
  owner: FSC,
  canEdit: false,
  listings: [{ name: "Finance Social Club" }],
  ...over,
});

const en = createSharedTranslator();
const words = (input: ManageAccessInput) => {
  const f = manageAccessFacts(input);
  const say = (p: { key: string; values?: Record<string, string | number> } | null) =>
    p ? en(`shared.managementUi.manageAccess.${p.key}`, p.values) : null;
  return {
    you: say(f.you.word), youSub: say(f.you.sub),
    can: say(f.can.word), canSub: say(f.can.sub),
    listed: say(f.listed.word), listedSub: say(f.listed.sub),
    tiles: [f.you.tile, f.can.tile, f.listed.tile],
  };
};

describe("manageAccessFacts: every way in", () => {
  it("owner: edits everything and is paid", () => {
    const w = words(base({ role: "owner", owner: ANA, canEdit: true }));
    expect([w.you, w.youSub, w.can, w.canSub]).toEqual(["Owner", "You created it", "Edit everything", "Payouts come to you"]);
  });

  it("co-host: edits everything but payouts, and names who is paid", () => {
    const w = words(base({ role: "cohost", owner: ANA, canEdit: true }));
    expect([w.you, w.youSub, w.can, w.canSub]).toEqual(["Co-host", "Ana Costa owns it", "Edit", "Everything but payouts, which go to Ana Costa"]);
  });

  it("collaborator on a product reads the same with its own word", () => {
    const w = words(base({ kind: "product", role: "collaborator", owner: ANA, canEdit: true }));
    expect([w.you, w.can, w.canSub]).toEqual(["Collaborator", "Edit", "Everything but payouts, which go to Ana Costa"]);
  });

  it("leader of the owning community: edits everything, the community is paid", () => {
    const w = words(base({ role: "leaderHosting", canEdit: true }));
    expect([w.you, w.youSub, w.can, w.canSub]).toEqual(["Leader", "Your community owns it", "Edit everything", "Payouts go to Finance Social Club"]);
  });

  it("in the owning community without the permission: read only, and how to get access", () => {
    const w = words(base({ role: "leaderNoPermission" }));
    expect([w.you, w.youSub, w.can, w.canSub]).toEqual(["Leader", "Your community owns it", "Read only", "A leader with the right permission can edit it or give you access"]);
  });

  it("reviewer: read only here, and where their own terms are set", () => {
    const w = words(base({ role: "leaderReviewing", owner: ANA, listsIn: "Lisbon Builders" }));
    expect([w.you, w.youSub, w.can, w.canSub]).toEqual(["Reviewer", "You list it in Lisbon Builders", "Read only", "You set the terms for Lisbon Builders on its listing"]);
  });

  it("support: oversight, reads and does not write", () => {
    const w = words(base({ role: "support" }));
    expect([w.you, w.youSub, w.can, w.canSub]).toEqual(["Support", "Cobuntu oversight", "Read only", "Support reads; it does not write"]);
  });

  it("no known role: claims nothing, says whose it is", () => {
    const w = words(base({ role: null, owner: ANA }));
    expect([w.you, w.youSub, w.can]).toEqual(["Viewer", "Ana Costa owns it", "Read only"]);
  });
});

describe("manageAccessFacts: mixed roles", () => {
  it("co-host who also lists it: the stronger role leads, the second goes under it", () => {
    const w = words(base({ role: "cohost", canEdit: true, listsIn: "Lisbon Builders" }));
    expect([w.you, w.youSub, w.can]).toEqual(["Co-host", "And you list it in Lisbon Builders", "Edit"]);
  });

  it("leader of the owning community who is also a host", () => {
    expect(words(base({ role: "leaderHosting", canEdit: true, alsoHost: true })).youSub).toBe("And a co-host");
    expect(words(base({ kind: "course", role: "leaderHosting", canEdit: true, alsoHost: true })).youSub).toBe("And a collaborator");
  });

  it("owner who lists it in a community they lead", () => {
    const w = words(base({ role: "owner", owner: ANA, canEdit: true, listsIn: "Lisbon Builders" }));
    expect([w.you, w.youSub, w.canSub]).toEqual(["Owner", "And you list it in Lisbon Builders", "Payouts come to you"]);
  });

  it("an ended event is read only for every role, and the role itself stays", () => {
    for (const role of ["owner", "cohost", "leaderHosting", "leaderReviewing"] as const) {
      const w = words(base({ role, ended: true, canEdit: false }));
      expect([w.can, w.canSub]).toEqual(["Read only", "It ended. Attendees, the ledger and the agenda stay readable."]);
      expect(w.tiles[1]).toBe("locked");
    }
    expect(words(base({ role: "owner", ended: true })).you).toBe("Owner");
  });

  it("an ended event the viewer may still edit (support fixing a detail) says so", () => {
    expect(words(base({ role: "support", ended: true, canEdit: true })).can).toBe("Edit");
  });
});

describe("manageAccessFacts: listed on", () => {
  it("counts live listings, waiting ones go in the line under it", () => {
    const w = words(base({ listings: [{ name: "Finance Social Club" }, { name: "Lisbon Builders" }, { name: "Porto Makers", waiting: true }] }));
    expect([w.listed, w.listedSub]).toEqual(["2 communities", "1 waiting for review"]);
  });

  it("names one, two, or the first and how many more", () => {
    expect(words(base({ listings: [{ name: "A" }] })).listedSub).toBe("A");
    expect(words(base({ listings: [{ name: "A" }, { name: "B" }] })).listedSub).toBe("A and B");
    expect(words(base({ listings: [{ name: "A" }, { name: "B" }, { name: "C" }] })).listedSub).toBe("A and 2 more");
    expect(words(base({ listings: [{ name: "A" }] })).listed).toBe("1 community");
  });

  it("nothing listed yet", () => {
    const w = words(base({ listings: [] }));
    expect([w.listed, w.listedSub]).toEqual(["Not listed", "No community lists it yet"]);
  });

  it("is the same for every viewer", () => {
    const listings = [{ name: "A" }, { name: "B", waiting: true }];
    const seen = new Set((["owner", "cohost", "leaderReviewing", "support", null] as const).map((role) => JSON.stringify(manageAccessFacts(base({ role, listings })).listed)));
    expect(seen.size).toBe(1);
  });
});

describe("ManageAccessGrid", () => {
  it("draws three cells with their labels, in English with no provider", () => {
    render(<ManageAccessGrid {...base({ role: "leaderHosting", canEdit: true })} />);
    const grid = screen.getByTestId("manage-access");
    expect(grid.getAttribute("aria-label")).toBe("Your access");
    expect(screen.getByTestId("manage-access-you").textContent).toContain("You");
    expect(screen.getByTestId("manage-access-you").textContent).toContain("Leader");
    expect(screen.getByTestId("manage-access-can").textContent).toContain("Edit everything");
    expect(screen.getByTestId("manage-access-listed").textContent).toContain("1 community");
    expect(screen.getByTestId("manage-access-can").getAttribute("data-tile")).toBe("edit");
  });

  it("the count opens the Listings tab when the page gives a way to", () => {
    const open = vi.fn();
    render(<ManageAccessGrid {...base({})} onOpenListings={open} />);
    fireEvent.click(screen.getByRole("button", { name: "1 community" }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("without one, the count is plain text", () => {
    render(<ManageAccessGrid {...base({})} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("asks the host's translator for fully qualified keys", () => {
    const t = vi.fn((key: string) => `«${key.split(".").pop()}»`);
    render(<ManagementCopyProvider t={t as never}><ManageAccessGrid {...base({ role: "owner", canEdit: true })} /></ManagementCopyProvider>);
    const keys = t.mock.calls.map((c) => c[0]);
    expect(keys).toContain("shared.managementUi.manageAccess.role");
    expect(keys).toContain("shared.managementUi.manageAccess.editAll");
    expect(keys.every((k) => k.startsWith("shared.managementUi.manageAccess."))).toBe(true);
  });

  it("every key the grid can ask for has English", () => {
    const msgs = MANAGEMENT_UI_MESSAGES_EN.shared.managementUi.manageAccess as Record<string, string>;
    const asked = new Set<string>(["label", "you", "youCan", "listedOn"]);
    const roles = ["owner", "cohost", "collaborator", "leaderHosting", "leaderNoPermission", "leaderReviewing", "support", null] as const;
    for (const role of roles) for (const canEdit of [true, false]) for (const ended of [true, false])
      for (const listings of [[], [{ name: "A" }], [{ name: "A" }, { name: "B" }], [{ name: "A" }, { name: "B" }, { name: "C" }], [{ name: "A", waiting: true }]])
        for (const listsIn of [null, "L"]) for (const owner of [FSC, null]) {
          const f = manageAccessFacts({ kind: "event", role, canEdit, ended, listings, listsIn, owner, alsoHost: role === "leaderHosting" });
          for (const c of [f.you, f.can, f.listed]) { asked.add(c.word.key); if (c.sub) asked.add(c.sub.key); }
        }
    for (const k of asked) expect(msgs[k], k).toBeTypeOf("string");
    // and no dead keys: a host translates every key in this block
    expect(Object.keys(msgs).sort()).toEqual([...asked].sort());
  });

  it("copy follows the house rules: no em dashes, no exclamation marks", () => {
    const msgs = Object.values(MANAGEMENT_UI_MESSAGES_EN.shared.managementUi.manageAccess).join(" ");
    expect(msgs).not.toMatch(/[—!]/);
  });

  it("stacks on a phone and puts the three side by side from 768px", () => {
    expect(MANAGE_ACCESS_CSS).toMatch(/\.cbtm-ag\{display:grid;grid-template-columns:1fr;/);
    expect(MANAGE_ACCESS_CSS).toMatch(/@media \(min-width:768px\)\{\s*\.cbtm-ag\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\);/);
  });

  it("reads as facts, not buttons: one faint band, no edges, no icon wells", () => {
    expect(lightLook(MANAGE_ACCESS_CSS)).toMatch(/\.cbtm-ag\{[^}]*background:rgba\(21,21,21,\.025\)/);
    expect(MANAGE_ACCESS_CSS).not.toMatch(/\.cbtm-ag(-cell)?\{[^}]*border:/);
    expect(MANAGE_ACCESS_CSS).not.toMatch(/box-shadow/);
    expect(MANAGE_ACCESS_CSS).toMatch(/\.cbtm-ag-cell\+\.cbtm-ag-cell\{border-top:0;border-left:1px solid/);
    render(<ManageAccessGrid {...base({ role: "cohost" })} />);
    for (const id of ["you", "can", "listed"]) {
      const cell = screen.getByTestId(`manage-access-${id}`);
      expect(cell.querySelector("svg")).toBeNull();
      expect(cell.firstElementChild?.className).toBe("cbtm-ag-lbl");
    }
  });

  it("the count link is a 44px tap target", () => {
    expect(MANAGE_ACCESS_CSS).toMatch(/\.cbtm-ag-link\{[^}]*min-height:44px/);
  });

  it("the count says it opens with a chevron, not an underline", () => {
    expect(MANAGE_ACCESS_CSS).not.toMatch(/underline/);
    expect(lightLook(MANAGE_ACCESS_CSS)).toMatch(/\.cbtm-ag-link:hover \.cbtm-ag-chev\{color:#151515/);
    render(<ManageAccessGrid {...base({})} onOpenListings={vi.fn()} />);
    const link = screen.getByRole("button", { name: "1 community" });
    const chev = screen.getByTestId("manage-access-listed-chevron");
    expect(link.contains(chev)).toBe(true);
    expect(chev.getAttribute("aria-hidden")).toBe("true");
  });

  it("without a way to open the tab, there is no chevron", () => {
    render(<ManageAccessGrid {...base({})} />);
    expect(screen.queryByTestId("manage-access-listed-chevron")).toBeNull();
  });
});
