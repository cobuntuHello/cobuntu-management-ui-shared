"use client";

import { createContext, useContext } from "react";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { RefreshCw, Trash2 } from "lucide-react";
import { DescriptionImage } from "./schema";
import { BRAND_INK, INK, LINE, PAPER, SOFT_INK } from "./styles";

export interface PhotoTools {
  phone: boolean;
  /** Choose another file for the photo at this position. Absent when photos cannot be added. */
  replace?: (pos: number) => void;
  disabled: boolean;
  text: { photo: string; replace: string; remove: string; uploading: string };
}

export const PhotoToolsContext = createContext<PhotoTools | null>(null);

/** A photo in the text, as big as the page will show it. Tapping it offers what can be done with it. */
function PhotoView({ node, selected, editor, getPos, deleteNode }: NodeViewProps) {
  const tools = useContext(PhotoToolsContext);
  const { src, preview, alt, uploadId } = node.attrs as { src: string | null; preview: string | null; alt: string | null; uploadId: string | null };
  const uploading = !!uploadId;
  const phone = !!tools?.phone;
  const active = selected && !uploading && !tools?.disabled;
  const button = "inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 text-[13px] font-medium first:rounded-l-[10px] last:rounded-r-[10px] hover:bg-[color:var(--mg-well-flat,#F4F4F5)]";
  const height = { height: phone ? 44 : 36, color: INK };
  const here = () => { const pos = getPos(); return typeof pos === "number" ? pos : null; };

  return (
    <NodeViewWrapper
      data-photo=""
      data-selected={active || undefined}
      className="relative my-3.5 w-fit max-w-full overflow-hidden rounded-xl"
      style={{
        background: "var(--mg-well-flat,#EDEFF2)",
        // A small photo still has room for what is shown over it.
        minHeight: active || uploading ? 64 : 24,
        minWidth: active || uploading ? "min(100%, 250px)" : undefined,
        boxShadow: active ? `0 0 0 2px ${PAPER}, 0 0 0 4px ${BRAND_INK}` : undefined,
      }}
    >
      <img
        src={preview ?? src ?? undefined}
        alt={alt || tools?.text.photo || ""}
        draggable={!phone}
        // On a phone, focusing the text would slide the keyboard over the very photo that was tapped.
        onClick={phone ? () => { const pos = here(); if (pos !== null) editor.commands.setNodeSelection(pos); } : undefined}
        className="block h-auto max-w-full text-[0px]"
        style={{ opacity: uploading ? 0.35 : 1, borderRadius: 12 }}
      />
      {uploading && (
        <span role="status" className="absolute inset-0 flex items-center justify-center gap-2.5 text-[13px] font-medium" style={{ color: INK }}>
          <span className="cobuntu-photo-spin h-5 w-5 rounded-full border-[2.5px] " style={{ borderColor: `color-mix(in srgb, ${INK} 20%, transparent)`, borderTopColor: INK }} />
          {tools?.text.uploading}
        </span>
      )}
      {active && tools && (
        <span contentEditable={false} className="absolute right-2.5 top-2.5 inline-flex items-center rounded-[10px] bg-[color:var(--mg-paper,#fff)] shadow-[0_2px_10px_rgba(0,0,0,0.18)]">
          {tools.replace && (
            <>
              <button type="button" className={button} style={height} onMouseDown={(e) => e.preventDefault()}
                onClick={() => { const pos = here(); if (pos !== null) tools.replace!(pos); }}>
                <RefreshCw className="h-[15px] w-[15px]" style={{ color: SOFT_INK }} aria-hidden />{tools.text.replace}
              </button>
              <span className="h-[18px] w-px" style={{ background: LINE }} aria-hidden />
            </>
          )}
          <button type="button" className={button} style={height} onMouseDown={(e) => e.preventDefault()} onClick={() => deleteNode()}>
            <Trash2 className="h-[15px] w-[15px]" style={{ color: SOFT_INK }} aria-hidden />{tools.text.remove}
          </button>
        </span>
      )}
    </NodeViewWrapper>
  );
}

export const Photo = DescriptionImage.extend({
  addNodeView() {
    return ReactNodeViewRenderer(PhotoView, {
      // The phone's own tap (above) selects without focusing; the editor's would focus too.
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest("button")) return true;
        return /^(mouse|pointer|touch|click)/.test(event.type) && !!window.matchMedia?.("(max-width: 639px)")?.matches;
      },
    });
  },
});
