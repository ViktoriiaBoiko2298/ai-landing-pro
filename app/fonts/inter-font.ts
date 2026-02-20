import { jsPDF } from "jspdf"

function arrayBufferToBase64(buffer: ArrayBuffer) {
  let binary = ""
  const bytes = new Uint8Array(buffer)
  const len = bytes.byteLength
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

export async function loadInterFont(pdf: jsPDF) {
  const res = await fetch("/Inter-Regular.ttf")
  const buffer = await res.arrayBuffer()
  const base64 = arrayBufferToBase64(buffer)

  pdf.addFont(`data:font/ttf;base64,${base64}`, "Inter", "normal")
}