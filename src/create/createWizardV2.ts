/**
 * Creation wizard v2: which steps a create flow has, and in what order.
 *
 * Approved 28 Nov 2026. Plan: cobuntu-backend-monorepo
 * docs/features/creation-wizard-v2.md. Design canvas:
 * https://claude.ai/artifact/FRxAaQRiyCqd3Bt4K6SrAA
 *
 * Lives beside createWizard.ts (v1) rather than replacing it: the event,
 * product and course wizards move to v2 one by one, and each keeps working on
 * v1 until its own PR switches it over. v1 goes once nothing imports it.
 *
 * ── What changed from v1, and why ──────────────────────────────────────
 *
 * v1 collected everything first and created the item at the very end, in the
 * same call that asked a community to list it. Most hosts read "created" as
 * "live" and never learned a second step existed. v2 splits the two:
 *
 *   form steps     details -> tickets (events end at tickets; products end at their variants step; courses end at content)
 *   CREATE         on the last form step's footer ("Create event")
 *   after create   personal:  created -> package -> sent
 *                  community: live (and that is the end)
 *
 * A personal item is only reachable by its hosts until a community approves
 * its listing (core EventQueryService.enforceListingVisibility), so "created"
 * must never say "live". A community's own item self-lists ACTIVE on create
 * (core EventListingService.requestEventListing -> selfListEvent), so it is
 * live straight away with no package and no review.
 *
 * Kept from v1, decided again on 28 Nov: ownership (leaders only) and the
 * product type (only where physical products are on) stay their OWN steps
 * before details. The user compared both with a picker on step 1 and chose
 * the steps.
 *
 * `resume` is a step again (30 Nov): a host with unfinished drafts sees them on
 * a step of their own before anything else, not as a banner on details. It is
 * only there while there are drafts to offer.
 * `commerce`, `members` and `settings` fold into `tickets`.
 * `listing` becomes `package`, after create. `done` becomes created/live/sent.
 */

export type CreateKindV2 = "event" | "product" | "course";

export type CreateStepV2 =
    | "resume"
    | "ownership"
    | "type"
    | "details"
    | "tickets"
    | "access"
    | "content"
    | "created"
    | "live"
    | "package"
    | "sent";

export interface CreateStepsV2Input {
    kind: CreateKindV2;
    /** A real ownership choice: leaders only. Members always make their own. */
    canChooseOwnership: boolean;
    /** The effective owner: what was picked, or what the person is limited to. */
    ownership: "community" | "personal";
    /**
     * Products only: may this community sell PHYSICAL products (server-derived
     * `physicalProductsEnabled`). Ignored for events and courses.
     */
    canChooseType?: boolean;
    /** Unfinished drafts to offer: adds the `resume` step first. */
    hasDrafts?: boolean;
}

/** Steps that exist only once the item does. */
const AFTER_CREATE: ReadonlySet<CreateStepV2> = new Set(["created", "live", "package", "sent"]);

export function resolveCreateStepsV2({ kind, canChooseOwnership, ownership, canChooseType = false, hasDrafts = false }: CreateStepsV2Input): CreateStepV2[] {
    const steps: CreateStepV2[] = [];
    if (hasDrafts) steps.push("resume");
    if (canChooseOwnership) steps.push("ownership");
    if (kind === "product" && canChooseType) steps.push("type");
    steps.push("details", "tickets");
    /*
     * A course's third step is its content (modules, lessons, quizzes and
     * assignments), as mocked. The course is created on that step (17 Dec 2026,
     * T-530): the Access & privacy step is gone, like the event's and the
     * product's, and who can find and enrol is set from the course's Manage
     * settings. A new course starts open to everyone, as the step opened.
     */
    if (kind === "course") steps.push("content");
    /*
     * Events skip the access step (16 Dec 2026): guest list and location
     * visibility are set from the event's Settings drawer in Manage, and a new
     * event starts with everyone able to see and register.
     *
     * Products skip it too (17 Dec 2026, T-528): who can find and who can buy it
     * (and whether it can be bought twice) are Manage settings, and a new product
     * starts open to everyone, as the step opened. The product is created on its
     * variants step.
     */
    if (ownership === "community") steps.push("live");
    else steps.push("created", "package", "sent");
    return steps;
}

export function isAfterCreate(step: CreateStepV2): boolean {
    return AFTER_CREATE.has(step);
}

/** The form step whose footer creates the item ("Create event"). */
export function createStepOf(steps: CreateStepV2[]): CreateStepV2 | null {
    const first = steps.findIndex(isAfterCreate);
    return first > 0 ? steps[first - 1] : null;
}

export function nextStepV2(steps: CreateStepV2[], current: CreateStepV2): CreateStepV2 | null {
    const i = steps.indexOf(current);
    return i < 0 || i === steps.length - 1 ? null : steps[i + 1];
}

/**
 * Where Back goes, or null when there is no Back.
 *
 * Once the item exists there is no way back into its form: created, live and
 * sent have no Back (the item is edited from Manage). The package step may go
 * back to created, which is the same moment, not the form.
 */
export function previousStepV2(steps: CreateStepV2[], current: CreateStepV2): CreateStepV2 | null {
    const i = steps.indexOf(current);
    if (i <= 0) return null;
    if (current === "created" || current === "live" || current === "sent") return null;
    return steps[i - 1];
}

/** "Step n of total", counting only the steps this person will actually see. */
export function stepCounterV2(steps: CreateStepV2[], current: CreateStepV2): { n: number; total: number } {
    return { n: Math.max(steps.indexOf(current), 0) + 1, total: steps.length };
}

/**
 * The four-stage tracker shown after create on a personal item:
 * Created -> List it -> Leaders review it -> Live.
 *
 * `at` is the stage happening now (everything before it is done).
 * `listIt` is what the "List it" stage says under its name.
 */
export interface TrackerPosition {
    at: 1 | 2;
    listIt: "next" | "now" | "sent";
}

export function trackerPosition(step: CreateStepV2): TrackerPosition | null {
    if (step === "created") return { at: 1, listIt: "next" };
    if (step === "package") return { at: 1, listIt: "now" };
    if (step === "sent") return { at: 2, listIt: "sent" };
    return null;
}
