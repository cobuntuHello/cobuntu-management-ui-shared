import { describe, it, expect } from "vitest";
import { splitSale, keepPercent } from "../create/v2/split";
import { accessCombination, actChoicesFor, stopReason } from "../create/v2/access";
import { memberFeeFor } from "../lib/memberFee";

describe("splitSale (v2 package step)", () => {
  const eur = memberFeeFor("EUR");

  it("splits a €65 ticket under an 8% package the way checkout does", () => {
    const s = splitSale(6500, 8, eur);
    expect(s.community).toBe(520);
    // Stripe: 1.5% of the price + €0.25, on top of Cobuntu's fee.
    expect(s.processing).toBe(Math.round(6500 * 0.015) + 25);
    // Cobuntu: 2.5% of the member's SHARE (6500 - 520) + €0.05.
    expect(s.cobuntu).toBe(Math.round(5980 * 0.025) + 5);
    expect(s.keep).toBe(6500 - s.community - s.processing - s.cobuntu);
    expect(s.community + s.processing + s.cobuntu + s.keep).toBe(6500);
  });

  it("a Premium seller pays no Cobuntu fee", () => {
    const s = splitSale(6500, 8, memberFeeFor("EUR", { premium: true }));
    expect(s.cobuntu).toBe(0);
  });

  it("a free ticket takes nothing from anyone", () => {
    expect(splitSale(0, 8, eur)).toEqual({ price: 0, community: 0, processing: 0, cobuntu: 0, keep: 0 });
    expect(keepPercent(splitSale(0, 8, eur))).toBe("100");
  });

  it("reports the share kept with one decimal at most", () => {
    expect(keepPercent({ price: 1000, community: 0, processing: 0, cobuntu: 0, keep: 875 })).toBe("87.5");
    expect(keepPercent({ price: 1000, community: 0, processing: 0, cobuntu: 0, keep: 900 })).toBe("90");
  });
});

describe("accessCombination (What this adds up to)", () => {
  it("open to everyone", () => {
    expect(accessCombination("everyone", "anyone")).toEqual({ key: "open", members: ["y", "y", "y"], everyoneElse: ["y", "y", "y"] });
  });

  it("anyone sees it, only members register", () => {
    expect(accessCombination("everyone", "members").everyoneElse).toEqual(["y", "y", "n"]);
  });

  it("members only hides it from everyone else", () => {
    expect(accessCombination("members", "members").everyoneElse).toEqual(["n", "n", "n"]);
  });

  it("members see + anyone registers is read as members only (register is never wider than see)", () => {
    expect(accessCombination("members", "anyone").key).toBe("membersOnly");
    expect(actChoicesFor("members")).toEqual(["members"]);
    expect(actChoicesFor("everyone")).toEqual(["anyone", "members"]);
  });

  it("link only: nobody finds it, the link opens it", () => {
    expect(accessCombination("link", "anyone").everyoneElse).toEqual(["n", "l", "l"]);
    expect(accessCombination("link", "members").everyoneElse).toEqual(["n", "l", "n"]);
  });

  it("says why a group stops", () => {
    expect(stopReason(["y", "y", "n"], 2)).toBe("membersOnly");
    expect(stopReason(["n", "n", "n"], 2)).toBe("cantReach");
    expect(stopReason(["n", "l", "l"], 0)).toBe("notListed");
    expect(stopReason(["n", "n", "n"], 1)).toBe("cantOpen");
    expect(stopReason(["y", "y", "y"], 1)).toBeNull();
  });
});
