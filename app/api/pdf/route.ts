import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { NextResponse } from 'next/server'
import { PDFDocument, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
    const formData = await req.formData()
    const rawText = formData.get('text')
    const text = typeof rawText === 'string' ? rawText : ''

    if (!text.trim()) {
      return NextResponse.json({ error: 'No text to export' }, { status: 400 })
    }

    const fontPath = path.join(process.cwd(), 'public', 'Arial.ttf')
    const fontBytes = await readFile(fontPath)

    const pdfDoc = await PDFDocument.create()
    pdfDoc.registerFontkit(fontkit)

    let page = pdfDoc.addPage()
    let { width, height } = page.getSize()
    const margin = 40
    const lineHeight = 18
    const maxWidth = width - margin * 2
    const minY = 50

    const customFont = await pdfDoc.embedFont(fontBytes, { subset: false })
    let y = height - 50

    const drawHeader = () => {
      page.drawText('AI Landing Generator', {
        x: margin,
        y,
        size: 20,
        font: customFont,
        color: rgb(0, 0, 0),
      })
      y -= 30
      page.drawText(`Generated: ${new Date().toLocaleDateString()}`, {
        x: margin,
        y,
        size: 12,
        font: customFont,
      })
      y -= 30
    }

    const ensureSpace = () => {
      if (y < minY) {
        page = pdfDoc.addPage()
        const size = page.getSize()
        width = size.width
        height = size.height
        y = height - 50
      }
    }

    drawHeader()

    const paragraphs = text.split('\n')
    for (const paragraph of paragraphs) {
      const words = paragraph.split(' ')
      let currentLine = ''

      for (const word of words) {
        const testLine = currentLine + word + ' '
        const textWidth = customFont.widthOfTextAtSize(testLine, 12)

        if (textWidth > maxWidth) {
          ensureSpace()
          page.drawText(currentLine, {
            x: margin,
            y,
            size: 12,
            font: customFont,
          })
          y -= lineHeight
          currentLine = word + ' '
        } else {
          currentLine = testLine
        }
      }

      if (currentLine) {
        ensureSpace()
        page.drawText(currentLine, {
          x: margin,
          y,
          size: 12,
          font: customFont,
        })
        y -= lineHeight
      }

      y -= 6
    }

    const pdfBytes = await pdfDoc.save()
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="landing-content.pdf"',
        'Cache-Control': 'no-store',
      },
    })
  } catch {
    return NextResponse.json(
      { error: 'Failed to generate PDF' },
      { status: 500 }
    )
  }
}
