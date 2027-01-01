"use client";

/**
 * Photos on their way into the text.
 *
 * One or several are chosen, pasted or dropped. Each goes through the crop step
 * in turn, then appears in the text straight away as itself, dimmed, while its
 * file is stored. Only a stored photo is ever written into the description
 * (serializeMarkdown leaves out one with no address), so an autosaving page
 * never saves a half-uploaded one.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";
import { ImageUploadError } from "../RichTextServices";
import type { ImageCropHost, ImageCropRequest } from "../imageCropHost";

export const ACCEPTED_PHOTOS = "image/jpeg,image/png,image/webp,image/gif";

/** What became of an upload: its address, or null when it could not be stored. */
export type Uploads = Map<string, string | null>;

const settledKey = new PluginKey("photoUploads");

/** Give each stored photo its address; take away, or put back as it was, each one that failed. */
function settle(state: EditorState, uploads: Uploads): Transaction | null {
  const tr = state.tr;
  state.doc.descendants((node, pos) => {
    const id = node.type.name === "image" ? (node.attrs.uploadId as string | null) : null;
    if (!id || !uploads.has(id)) return;
    const src = uploads.get(id);
    const at = tr.mapping.map(pos);
    if (src) tr.setNodeMarkup(at, undefined, { ...node.attrs, src, uploadId: null });
    else if (node.attrs.src) tr.setNodeMarkup(at, undefined, { ...node.attrs, uploadId: null, preview: null });
    else tr.delete(at, at + node.nodeSize);
  });
  // Not a step of its own to undo: undoing takes the photo out, not its address.
  return tr.docChanged ? tr.setMeta("addToHistory", false) : null;
}

/**
 * Settles uploads after ANY change, not only when one ends: redoing "add photo"
 * brings back the photo as it was added, still waiting for an upload long done.
 */
export const photoUploads = (uploads: Uploads) => new Plugin({
  key: settledKey,
  appendTransaction: (trs, _old, state) =>
    uploads.size && trs.some((tr) => tr.docChanged || tr.getMeta(settledKey)) ? settle(state, uploads) : null,
});

const isEmptyLine = (node: PMNode | null) => node?.type.name === "paragraph" && node.content.size === 0;

/**
 * Put a photo where the person is writing: in place of the empty line they are
 * on, or under the line they are in, never through the middle of a sentence.
 * Returns where the text goes on, or null when there is no room for it.
 */
function insertPhoto(editor: Editor, attrs: Record<string, unknown>, at: number): number | null {
  const { state } = editor;
  const $at = state.doc.resolve(Math.min(at, state.doc.content.size));
  let from = $at.pos;
  let to = $at.pos;
  if ($at.depth > 0) {
    to = $at.after(1);
    const line = $at.node(1);
    from = isEmptyLine(line) ? $at.before(1) : to;
  } else if (isEmptyLine($at.nodeBefore)) {
    // At the very end, when the person has not been in the text yet: an empty description is one empty line.
    from = to - $at.nodeBefore!.nodeSize;
  }
  const photo = state.schema.nodes.image.create(attrs);
  const tr = state.tr.replaceWith(from, to, photo);
  const after = from + photo.nodeSize;
  if (after >= tr.doc.content.size) tr.insert(after, state.schema.nodes.paragraph.create());
  tr.setSelection(TextSelection.near(tr.doc.resolve(after), 1));
  editor.view.dispatch(tr);
  return editor.state.doc.eq(state.doc) ? null : after;
}

interface Job {
  file: File;
  /** The photo to swap, for Replace. */
  replace?: number;
}

export interface PhotosOptions {
  editor: Editor | null;
  uploads: Uploads;
  upload?: (file: File) => Promise<string>;
  cropHost: ImageCropHost | null;
  /** Where the caret was left; null when the person has not been in the text yet, so photos go at the end. */
  caret: () => number | null;
  text: { unsupported: string; noRoom: string; failed: string };
}

export function usePhotos({ editor, uploads, upload, cropHost, caret, text }: PhotosOptions) {
  const [error, setError] = useState<string | null>(null);
  const [storing, setStoring] = useState(0);
  // The crop in a window of its own, when no window hosts the editor (the manage pages).
  const [cropping, setCropping] = useState<(ImageCropRequest & { id: number }) | null>(null);
  const crops = useRef(0);
  const queue = useRef<Job[]>([]);
  const busy = useRef(false);
  /** Several photos follow each other: each goes under the one before. */
  const under = useRef<number | null>(null);
  const previews = useRef<string[]>([]);
  const latest = useRef({ editor, upload, cropHost, caret, text });
  useEffect(() => { latest.current = { editor, upload, cropHost, caret, text }; });

  useEffect(() => {
    if (!editor) return;
    const follow = ({ transaction }: { transaction: Transaction }) => {
      if (under.current !== null) under.current = transaction.mapping.map(under.current);
    };
    editor.on("transaction", follow);
    return () => { editor.off("transaction", follow); };
  }, [editor]);

  useEffect(() => () => { previews.current.forEach((url) => URL.revokeObjectURL(url)); }, []);

  const store = useCallback(async (job: Job, file: File) => {
    const { editor: ed, upload: send, text: words, caret: where } = latest.current;
    if (!ed || ed.isDestroyed || !send) return;
    const uploadId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const preview = URL.createObjectURL(file);
    previews.current.push(preview);

    const old = job.replace === undefined ? null : ed.state.doc.nodeAt(job.replace);
    if (old?.type.name === "image") {
      ed.view.dispatch(ed.state.tr.setNodeMarkup(job.replace!, undefined, { ...old.attrs, uploadId, preview }));
    } else {
      const at = under.current ?? where() ?? ed.state.doc.content.size;
      under.current = insertPhoto(ed, { uploadId, preview }, at);
      if (under.current === null) { setError(words.noRoom); return; }
    }
    setStoring((n) => n + 1);
    try {
      uploads.set(uploadId, await send(file));
    } catch (err) {
      uploads.set(uploadId, null);
      setError(err instanceof ImageUploadError && err.message ? err.message : words.failed);
    } finally {
      setStoring((n) => n - 1);
      if (!ed.isDestroyed) ed.view.dispatch(ed.state.tr.setMeta(settledKey, true));
    }
  }, [uploads]);

  const next = useCallback(() => {
    const job = busy.current ? undefined : queue.current.shift();
    if (!job) return;
    busy.current = true;
    const { cropHost: host } = latest.current;
    const done = () => { busy.current = false; if (!host) setCropping(null); };
    const request: ImageCropRequest = {
      file: job.file,
      onApply: (cut) => { done(); void store(job, cut); next(); },
      onCancel: () => { done(); next(); },
    };
    if (host) host.request(request); else setCropping({ ...request, id: ++crops.current });
  }, [store]);

  /** Files chosen, pasted or dropped. A refused one is said so; the rest go on. */
  const add = useCallback((files: File[], replace?: number) => {
    if (!latest.current.upload || !files.length) return;
    const accepted = files.filter((f) => ACCEPTED_PHOTOS.split(",").includes(f.type));
    setError(accepted.length < files.length ? latest.current.text.unsupported : null);
    if (!busy.current && !queue.current.length) under.current = null;
    queue.current.push(...(replace === undefined ? accepted : accepted.slice(0, 1)).map((file) => ({ file, replace })));
    next();
  }, [next]);

  return { add, error, cropping, storing: storing > 0 };
}

export const imageFiles = (files: FileList | null | undefined): File[] =>
  Array.from(files ?? []).filter((f) => f.type.startsWith("image/"));
