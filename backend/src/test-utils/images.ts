import sharp from "sharp";

export async function makePng(width = 100, height = 60): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 120, b: 40 } },
  })
    .png()
    .toBuffer();
}

export async function makeJpegWithExif(width = 120, height = 80): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r: 10, g: 90, b: 200 } },
  })
    .withExif({ IFD0: { Copyright: "secret-owner-name", Make: "SecretCam" } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
}
