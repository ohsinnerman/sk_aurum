/** Thumbnails and the lightbox stage share this id for the shared-element transition. Kept out of Lightbox.tsx so it can be imported without loading the (lazy) lightbox. */
export const lightboxLayoutId = (id: string) => `lightbox-${id}`;
