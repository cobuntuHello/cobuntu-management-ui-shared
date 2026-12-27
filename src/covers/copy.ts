"use client";

import * as React from "react";
import { useSharedT } from "../i18n";
import { useLocale } from "../i18n/locale";
import type { CoverCopy } from "./types";

/** The cover's words and the reader's locale, from the host's copy provider. */
export function useCoverCopy(): { copy: CoverCopy; locale: string } {
    const t = useSharedT("shared.managementUi.cover");
    const locale = useLocale();
    const copy = React.useMemo<CoverCopy>(
        () => ({
            dateTba: t("dateTba"),
            online: t("online"),
            venueAndOnline: (venue) => t("venueAndOnline", { venue }),
            by: (name) => t("by", { name }),
            modules: (count) => t("modules", { count }),
        }),
        [t],
    );
    return { copy, locale };
}
