import { describe, expect, it } from "vitest";
import { fitWithin, MAX_EDGE, prepareImage } from "./image-prep";

describe("fitWithin", () => {
  it("scales the longest side down to the limit and keeps the aspect ratio", () => {
    expect(fitWithin(6000, 4000)).toEqual({ width: MAX_EDGE, height: 1600 });
    expect(fitWithin(3000, 6000)).toEqual({ width: 1200, height: MAX_EDGE });
  });
  it("never upscales", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe("prepareImage", () => {
  it("returns the original file when the browser cannot decode it", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "x.jpg", { type: "image/jpeg" });
    expect(await prepareImage(file)).toBe(file);
  });
});
