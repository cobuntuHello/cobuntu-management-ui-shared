import { describe, it, expect } from "vitest";
import {
  resolveCreateStepsV2,
  createStepOf,
  nextStepV2,
  previousStepV2,
  stepCounterV2,
  trackerPosition,
  isAfterCreate,
} from "../create/createWizardV2";

/**
 * Creation wizard v2's shapes (approved 28 Nov 2026).
 *
 * The rule that matters most: a personal item is CREATED on the last form step
 * and only then listed (package, review), while a community's own item is live
 * the moment it is created and its flow ends there.
 */
describe("resolveCreateStepsV2", () => {
  it("a member's event: 5 steps, created then listed, no access step", () => {
    expect(resolveCreateStepsV2({ kind: "event", canChooseOwnership: false, ownership: "personal" }))
      .toEqual(["details", "tickets", "created", "package", "sent"]);
  });

  it("a leader hosting it themselves: the ownership step first, 6 steps", () => {
    expect(resolveCreateStepsV2({ kind: "event", canChooseOwnership: true, ownership: "personal" }))
      .toEqual(["ownership", "details", "tickets", "created", "package", "sent"]);
  });

  it("a leader hosting it as the community: live at step 4, no package, no review", () => {
    expect(resolveCreateStepsV2({ kind: "event", canChooseOwnership: true, ownership: "community" }))
      .toEqual(["ownership", "details", "tickets", "live"]);
  });

  it("the admin app (always the community's, no choice): 3 steps", () => {
    expect(resolveCreateStepsV2({ kind: "event", canChooseOwnership: false, ownership: "community" }))
      .toEqual(["details", "tickets", "live"]);
  });

  it("a leader selling a product where physical is on: ownership then type, 8 steps", () => {
    expect(resolveCreateStepsV2({ kind: "product", canChooseOwnership: true, ownership: "personal", canChooseType: true }))
      .toEqual(["ownership", "type", "details", "tickets", "access", "created", "package", "sent"]);
  });

  it("the type step is products-only", () => {
    expect(resolveCreateStepsV2({ kind: "event", canChooseOwnership: false, ownership: "personal", canChooseType: true }))
      .not.toContain("type");
    expect(resolveCreateStepsV2({ kind: "course", canChooseOwnership: false, ownership: "personal", canChooseType: true }))
      .not.toContain("type");
  });

  it("an event never has the access step; products and courses still do (events-only redesign, 16 Dec)", () => {
    for (const ownership of ["personal", "community"] as const) {
      expect(resolveCreateStepsV2({ kind: "event", canChooseOwnership: false, ownership })).not.toContain("access");
      expect(resolveCreateStepsV2({ kind: "product", canChooseOwnership: false, ownership })).toContain("access");
      expect(resolveCreateStepsV2({ kind: "course", canChooseOwnership: false, ownership })).toContain("access");
    }
  });

  it("a course has its content, then the same access step as everything else (decided 29 Nov)", () => {
    expect(resolveCreateStepsV2({ kind: "course", canChooseOwnership: false, ownership: "personal" }))
      .toEqual(["details", "tickets", "content", "access", "created", "package", "sent"]);
    expect(resolveCreateStepsV2({ kind: "course", canChooseOwnership: true, ownership: "community" }))
      .toEqual(["ownership", "details", "tickets", "content", "access", "live"]);
  });
});

describe("moving through v2", () => {
  const member = resolveCreateStepsV2({ kind: "event", canChooseOwnership: false, ownership: "personal" });
  const community = resolveCreateStepsV2({ kind: "event", canChooseOwnership: true, ownership: "community" });

  it("creates on the last form step (events: tickets)", () => {
    expect(createStepOf(member)).toBe("tickets");
    expect(createStepOf(community)).toBe("tickets");
    expect(createStepOf(resolveCreateStepsV2({ kind: "course", canChooseOwnership: false, ownership: "personal" }))).toBe("access");
  });

  it("no way back into the form once the item exists", () => {
    expect(previousStepV2(member, "created")).toBeNull();
    expect(previousStepV2(member, "sent")).toBeNull();
    expect(previousStepV2(community, "live")).toBeNull();
    // The package step may return to created: same moment, not the form.
    expect(previousStepV2(member, "package")).toBe("created");
    expect(previousStepV2(member, "tickets")).toBe("details");
    expect(previousStepV2(member, "details")).toBeNull();
  });

  it("next follows the list and stops at the end", () => {
    expect(nextStepV2(member, "tickets")).toBe("created");
    expect(nextStepV2(member, "sent")).toBeNull();
    expect(nextStepV2(community, "live")).toBeNull();
  });

  it("counts only the steps this person sees", () => {
    expect(stepCounterV2(member, "created")).toEqual({ n: 3, total: 5 });
    expect(stepCounterV2(community, "live")).toEqual({ n: 4, total: 4 });
  });

  it("knows which steps exist only after create", () => {
    expect(member.filter(isAfterCreate)).toEqual(["created", "package", "sent"]);
  });
});

describe("trackerPosition", () => {
  it("created: List it is next; package: now; sent: the leaders are reviewing", () => {
    expect(trackerPosition("created")).toEqual({ at: 1, listIt: "next" });
    expect(trackerPosition("package")).toEqual({ at: 1, listIt: "now" });
    expect(trackerPosition("sent")).toEqual({ at: 2, listIt: "sent" });
  });

  it("no tracker on form steps or on a community's live step", () => {
    expect(trackerPosition("details")).toBeNull();
    expect(trackerPosition("live")).toBeNull();
  });
});
