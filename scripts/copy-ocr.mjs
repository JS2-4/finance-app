// Copies the receipt-scanner's OCR engine (Tesseract) from node_modules into
// public/ocr, so it's served by this app instead of a third-party CDN.
// Runs before `dev` and `build`; public/ocr is gitignored.
import { copyFileSync, existsSync, mkdirSync } from "node:fs"

const out = "public/ocr"
mkdirSync(out, { recursive: true })
const files = [
  ["node_modules/tesseract.js/dist/worker.min.js", "worker.min.js"],
  // OEM 1 (LSTM only) picks one of these by what the browser's WebAssembly supports.
  ...["relaxedsimd-lstm", "simd-lstm", "lstm"].map((v) => [`node_modules/tesseract.js-core/tesseract-core-${v}.wasm.js`, `tesseract-core-${v}.wasm.js`]),
  ["node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz"],
]
for (const [from, to] of files) {
  if (!existsSync(from)) throw new Error(`Missing ${from}. Run npm install.`)
  copyFileSync(from, `${out}/${to}`)
}
console.log(`OCR engine copied to ${out}`)
