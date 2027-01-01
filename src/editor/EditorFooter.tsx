import type { ReactNode } from "react";

/** Under the text: how long it is, whether it is saved, and the window's buttons. */
export function EditorFooter({ length, maxLength, status, actions, error, inWindow }: {
  length: number;
  maxLength: number;
  status?: ReactNode;
  actions?: ReactNode;
  error?: string | null;
  /** In a window the gap comes from the column around it. */
  inWindow: boolean;
}) {
  const counter = (
    <span
      className={`shrink-0 whitespace-nowrap tabular-nums ${length >= maxLength ? "text-red-600" : ""}`}
      style={length >= maxLength ? undefined : { color: "color-mix(in srgb, var(--text-color, #18181b) 55%, transparent)" }}
    >
      {length} / {maxLength}
    </span>
  );
  return (
    <div className={`shrink-0 text-[12px] leading-4 ${inWindow ? "" : "mt-2.5"}`}>
      {error && <p role="alert" className="mb-2.5 text-[13px] leading-[18px] text-red-600">{error}</p>}
      <div className="flex items-center justify-between gap-2.5">
        {actions ? (
          <>
            <span className="flex min-w-0 items-center gap-2.5">{counter}{status}</span>
            <div className="flex shrink-0 items-center justify-end gap-2">{actions}</div>
          </>
        ) : <>{counter}{status}</>}
      </div>
    </div>
  );
}
