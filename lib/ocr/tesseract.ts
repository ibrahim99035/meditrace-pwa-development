export type OcrProgress = {
  status: string
  progress: number
}

type TesseractLoggerMessage = {
  status: string
  progress?: number
}

type TesseractWorker = {
  recognize: (image: File | Blob | string) => Promise<{ data: { text: string } }>
  setParameters?: (params: Record<string, string>) => Promise<void>
  terminate: () => Promise<void>
}

type TesseractModule = {
  createWorker: (
    langs?: string | string[],
    oem?: number,
    options?: {
      logger?: (message: TesseractLoggerMessage) => void
    },
  ) => Promise<TesseractWorker>
}

declare global {
  interface Window {
    Tesseract?: TesseractModule
  }
}

/**
 * Pin the UMD build so the script, worker, core, and language model stay on
 * the same version. The worker/core/model URLs are Tesseract's CDN defaults.
 */
const TESSERACT_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js'
const SCRIPT_TIMEOUT_MS = 20_000

let loader: Promise<TesseractModule> | null = null

export function loadTesseract(): Promise<TesseractModule> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('OCR is only available in the browser.'))
  }
  if (window.Tesseract) return Promise.resolve(window.Tesseract)
  if (loader) return loader

  const promise = new Promise<TesseractModule>((resolve, reject) => {
    // A stale tag can be left behind by a failed or hot-reloaded load.
    document.querySelector<HTMLScriptElement>('script[data-meditrace-tesseract]')?.remove()

    const script = document.createElement('script')
    script.src = TESSERACT_SCRIPT_URL
    script.async = true
    script.dataset.meditraceTesseract = 'true'

    const timeout = window.setTimeout(() => {
      script.remove()
      reject(new Error('The OCR engine did not load.'))
    }, SCRIPT_TIMEOUT_MS)

    script.addEventListener('load', () => {
      window.clearTimeout(timeout)
      if (window.Tesseract) resolve(window.Tesseract)
      else reject(new Error('The OCR engine did not initialize.'))
    })

    script.addEventListener('error', () => {
      window.clearTimeout(timeout)
      script.remove()
      reject(new Error('The OCR engine could not be loaded.'))
    })

    document.head.appendChild(script)
  })

  loader = promise.catch((error: unknown) => {
    loader = null
    throw error
  })
  return loader
}

export async function recognizeLabel(
  file: File,
  onProgress?: (progress: OcrProgress) => void,
): Promise<string> {
  const Tesseract = await loadTesseract()
  const worker = await Tesseract.createWorker('eng', 1, {
    logger: (message) => {
      onProgress?.({
        status: message.status,
        progress: Math.round((message.progress ?? 0) * 100),
      })
    },
  })

  try {
    const { data } = await worker.recognize(file)
    return data.text ?? ''
  } finally {
    await worker.terminate().catch(() => undefined)
  }
}

/**
 * Reads a printed wristband/patient ID. The whitelist keeps the engine focused
 * on the characters used by MediTrace IDs instead of names and other text.
 */
export async function recognizePatientId(
  file: File,
  onProgress?: (progress: OcrProgress) => void,
): Promise<string> {
  const Tesseract = await loadTesseract()
  const worker = await Tesseract.createWorker('eng', 1, {
    logger: (message) => {
      onProgress?.({
        status: message.status,
        progress: Math.round((message.progress ?? 0) * 100),
      })
    },
  })

  try {
    await worker.setParameters?.({
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- ',
    })
    const { data } = await worker.recognize(file)
    return data.text ?? ''
  } finally {
    await worker.terminate().catch(() => undefined)
  }
}
