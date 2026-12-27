"use client";

import * as React from "react";

/**
 * Lets a window that already hosts the editor show the crop step IN ITSELF.
 *
 * The creation wizards edit the description inside a window (DescriptionDialog).
 * Opening the crop in a second window over it is a modal on a modal, so the
 * dialog provides this host: when the editor has an image to crop it asks the
 * host, the dialog swaps its own content to the crop step (same size, the editor
 * stays mounted underneath so the draft and the caret are untouched), and puts
 * the editor back when the crop ends. With no host (the manage pages edit the
 * description inline on the page) the editor opens the crop in a window over it.
 *
 * A plain context, not the globalThis one the services use: the dialog and the
 * editor are always the same copy of this package (the dialog imports the
 * editor), so there is no second copy to reach across.
 */
export interface ImageCropRequest {
  file: File;
  /** The cut (or the original, for Original and GIFs): upload this. */
  onApply: (file: File) => void;
  /** Closed without adding anything. */
  onCancel: () => void;
}

export interface ImageCropHost {
  request: (request: ImageCropRequest) => void;
}

export const ImageCropHostContext = React.createContext<ImageCropHost | null>(null);

export function useImageCropHost(): ImageCropHost | null {
  return React.useContext(ImageCropHostContext);
}
