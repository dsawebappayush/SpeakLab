import { splitIntoPassages, type StudyPassage } from './studyMaterials'

const MAX_FILES = 5
const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_TOTAL_TEXT = 160_000
const MAX_PDF_PAGES = 200

async function extractPdf(file: File): Promise<StudyPassage[]> {
  const [pdfjsLib, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default
  const document = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise
  if (document.numPages > MAX_PDF_PAGES) {
    await document.destroy()
    throw new Error(`PDFs must have ${MAX_PDF_PAGES} pages or fewer.`)
  }

  const passages: StudyPassage[] = []
  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      const text = content.items.flatMap((item) =>
        'str' in item && typeof item.str === 'string' ? [item.str] : [],
      ).join(' ')
      passages.push(...splitIntoPassages(file.name, text, pageNumber))
    }
    return passages
  } finally {
    await document.destroy()
  }
}

async function extractDocx(file: File): Promise<StudyPassage[]> {
  const mammoth = await import('mammoth')
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
  return splitIntoPassages(file.name, result.value, null)
}

export async function extractStudyFiles(files: File[]): Promise<StudyPassage[]> {
  if (files.length > MAX_FILES) {
    throw new Error(`Choose no more than ${MAX_FILES} files at a time.`)
  }
  const totalBytes = files.reduce((total, file) => total + file.size, 0)
  if (files.some((file) => file.size > MAX_FILE_BYTES)) {
    throw new Error('Each study file must be 10 MB or smaller.')
  }
  if (totalBytes > MAX_FILE_BYTES * 2) {
    throw new Error('Study files must total 20 MB or less.')
  }

  const passages: StudyPassage[] = []
  let totalText = 0
  for (const file of files) {
    const extension = file.name.split('.').pop()?.toLowerCase()
    let extracted: StudyPassage[]
    if (extension === 'pdf') {
      extracted = await extractPdf(file)
    } else if (extension === 'docx') {
      extracted = await extractDocx(file)
    } else if (extension === 'txt') {
      extracted = splitIntoPassages(file.name, await file.text(), null)
    } else {
      throw new Error(`“${file.name}” is not supported. Choose a PDF, DOCX, or TXT file.`)
    }
    totalText += extracted.reduce((total, passage) => total + passage.text.length, 0)
    if (totalText > MAX_TOTAL_TEXT) {
      throw new Error('Extracted study material is too large. Keep the total text under 160,000 characters.')
    }
    passages.push(...extracted)
  }
  return passages
}
