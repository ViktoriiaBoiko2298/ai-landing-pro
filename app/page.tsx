'use client'

import { useState, useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'

export default function Home() {
  const [idea, setIdea] = useState('')
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [history, setHistory] = useState<string[]>([])

  const inputRef = useRef<HTMLInputElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  // автофокус
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // автоскролл
  useEffect(() => {
    if (result) {
      resultRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [result])

  // загрузка истории
  useEffect(() => {
    const saved = localStorage.getItem('landing-history')
    if (saved) {
      setHistory(JSON.parse(saved))
    }
  }, [])

  // сохранение истории
  useEffect(() => {
    localStorage.setItem('landing-history', JSON.stringify(history))
  }, [history])

  const generate = async () => {
    if (!idea.trim()) return

    setLoading(true)
    setError('')
    setResult('')
    setCopied(false)

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea })
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Something went wrong')

      setResult(data.text)
      setHistory(prev => [data.text, ...prev].slice(0, 5))
    } catch (err: any) {
      setError(err.message)
    }

    setLoading(false)
  }

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(result)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const downloadPDF = async () => {
    const { PDFDocument, rgb } = await import('pdf-lib')

    const pdfDoc = await PDFDocument.create()
    const page = pdfDoc.addPage()
    const { width, height } = page.getSize()

    // Загружаем шрифт
    const fontBytes = await fetch('/Inter-Regular.ttf').then(res =>
      res.arrayBuffer()
    )

    const customFont = await pdfDoc.embedFont(fontBytes)

    let y = height - 50
    const margin = 40
    const lineHeight = 18
    const maxWidth = width - margin * 2

    // Заголовок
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

    // Контент с переносом строк
    const paragraphs = result.split('\n')

    for (const paragraph of paragraphs) {
      const words = paragraph.split(' ')
      let currentLine = ''

      for (const word of words) {
        const testLine = currentLine + word + ' '
        const textWidth = customFont.widthOfTextAtSize(testLine, 12)

        if (textWidth > maxWidth) {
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

    const blob = new Blob([pdfBytes], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)

    const a = document.createElement('a')
    a.href = url
    a.download = 'landing-content.pdf'
    a.click()
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-3xl p-12 space-y-8">

        <h1 className="text-4xl font-bold text-center">
          AI Landing Generator
        </h1>

        <p className="text-neutral-400 text-center text-sm">
          Generate high-converting landing content in seconds.
        </p>

        <div className="flex gap-3">
          <input
            ref={inputRef}
            className="flex-1 bg-neutral-800 border border-neutral-700 rounded-lg px-4 py-3"
            placeholder="e.g. coffee shop in Kyiv"
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
          />

          <button
            className="bg-white text-black px-6 py-3 rounded-xl"
            onClick={generate}
            disabled={loading}
          >
            Generate
          </button>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500 text-red-400 p-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {loading && (
          <div className="text-neutral-400 text-sm">
            Generating...
          </div>
        )}

        {result && (
          <div ref={resultRef} className="space-y-4">

            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold">Generated Content</h2>

              <div className="flex gap-2">
                <button
                  onClick={copyToClipboard}
                  className="text-sm bg-neutral-700 px-3 py-1 rounded-md"
                >
                  {copied ? 'Copied ✓' : 'Copy'}
                </button>

                <button
                  onClick={downloadPDF}
                  className="text-sm bg-neutral-800 border border-neutral-700 px-3 py-1 rounded-md"
                >
                  Download PDF
                </button>
              </div>
            </div>

            <div
              className="bg-white text-black border border-neutral-200 rounded-lg p-8 text-[14px] leading-relaxed"
            >
              <ReactMarkdown>{result}</ReactMarkdown>
            </div>

            {history.length > 1 && (
              <div className="pt-6 border-t border-neutral-800 space-y-2">
                <h3 className="text-sm text-neutral-400">Previous Generations</h3>
                {history.slice(1).map((item, index) => (
                  <button
                    key={index}
                    onClick={() => setResult(item)}
                    className="block w-full text-left text-xs text-neutral-500 hover:text-white"
                  >
                    Generation #{history.length - index - 1}
                  </button>
                ))}
              </div>
            )}

          </div>
        )}

      </div>
    </div>
  )
}