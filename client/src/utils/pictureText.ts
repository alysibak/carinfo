/** What the picture reader is doing, for the page to say. */
export type ReaderStage = 'starting' | 'reading';

/** The longest side a picture is read at: text stays sharp, and a phone stays quick. */
const LONGEST = 2200;

/**
 * The picture as the reader takes it best: no larger than it needs, and
 * dark text on a light ground. An app in dark mode shows light text on black,
 * which the reader misses much of, so a dark picture is turned negative.
 */
async function prepared(image: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(image);
  const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No canvas to read the picture on');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const picture = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = picture;
  let light = 0;
  for (let i = 0; i < data.length; i += 4) {
    light += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  if (light / (data.length / 4) < 110) {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 255 - data[i];
      data[i + 1] = 255 - data[i + 1];
      data[i + 2] = 255 - data[i + 2];
    }
    context.putImageData(picture, 0, 0);
  }
  return canvas;
}

/**
 * The text in a picture, read on this device: a screenshot of a car ad, the
 * label on a child's car seat. Tesseract, the reader the VIN scanner uses,
 * from the same files (cached after the first time), set to read any text
 * rather than a VIN's characters alone. Started for each picture and stopped
 * after it: a phone has little memory to spare. The picture never leaves the
 * device.
 */
export async function readPictureText(
  image: Blob,
  onStage?: (stage: ReaderStage) => void,
): Promise<string> {
  onStage?.('starting');
  const [{ createWorker, OEM, PSM }, canvas] = await Promise.all([
    import('tesseract.js'),
    prepared(image),
  ]);
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: `${__OCR_BASE__}/worker.min.js`,
    corePath: __OCR_BASE__,
    langPath: __OCR_BASE__,
    workerBlobURL: false,
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
    onStage?.('reading');
    const { data } = await worker.recognize(canvas);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
