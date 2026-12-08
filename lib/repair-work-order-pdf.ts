import { degrees, PDFDocument, PDFFont, PDFPage, rgb, StandardFonts } from 'pdf-lib'

export type WorkOrderInput = {
  repairNumber: string
  item: string
  repairType: string
  problem: string
  workDone: string
  customerName: string
  customerPhone: string
  equipmentType: string
  brand: string
  modelName: string
  serialNumber: string
  devicePassword: string
  accessories: string
  deleteFiles: string
  warranty: string
  fixChoice: string
  price: number
  amountPaid: number
  balance: number
  loggedAtDate: string
  loggedAtLabel: string
}

const INK = rgb(0.08, 0.1, 0.16)
const WHITE = rgb(1, 1, 1)
const PURPLE = rgb(91 / 255, 33 / 255, 182 / 255)
const NAVY = rgb(0.149, 0.235, 0.486)

const kes = new Intl.NumberFormat('en-KE', { maximumFractionDigits: 0 })

function plain(value: string) {
  return (value || '')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
}

function fit(font: PDFFont, text: string, size: number, maxWidth: number) {
  const clean = plain(text)
  if (!clean) return ''
  if (font.widthOfTextAtSize(clean, size) <= maxWidth) return clean
  let value = clean
  while (value.length > 1 && font.widthOfTextAtSize(`${value}...`, size) > maxWidth) {
    value = value.slice(0, -1).trimEnd()
  }
  return `${value}...`
}

function write(page: PDFPage, font: PDFFont, text: string, x: number, baselineFromTop: number, size: number, maxWidth?: number, clearDots = false) {
  const value = maxWidth ? fit(font, text, size, maxWidth) : plain(text)
  if (!value) return
  const baseline = page.getHeight() - baselineFromTop
  if (clearDots) {
    const width = font.widthOfTextAtSize(value, size)
    page.drawRectangle({
      x: x - 3.5,
      y: baseline - 2.2,
      width: width + 7,
      height: size + 3,
      color: WHITE,
    })
  }
  page.drawText(value, {
    x,
    y: clearDots ? baseline + 2.6 : baseline,
    size,
    font,
    color: INK,
  })
}

function mark(page: PDFPage, font: PDFFont, x0: number, baselineFromTop: number) {
  const size = 11
  const x = x0 + 2
  const baseline = page.getHeight() - baselineFromTop
  page.drawRectangle({
    x: x - 2,
    y: baseline - 2,
    width: 16,
    height: 14,
    color: WHITE,
  })
  page.drawText('X', {
    x,
    y: baseline + 2.4,
    size,
    font,
    color: INK,
  })
}

function wrapOnto(page: PDFPage, font: PDFFont, text: string, x: number, rulesFromTop: number[], maxWidth: number | number[], size = 11) {
  const widthAt = (index: number) => (Array.isArray(maxWidth) ? maxWidth[Math.min(index, maxWidth.length - 1)] : maxWidth)
  const words = plain(text).split(' ').filter(Boolean)
  if (!words.length) return
  const lines: string[] = []
  let line = ''
  let index = 0
  words.forEach((word) => {
    const limit = widthAt(index)
    const trial = line ? `${line} ${word}` : word
    if (line && font.widthOfTextAtSize(trial, size) > limit) {
      lines.push(line)
      line = word
      index += 1
    } else {
      line = trial
    }
  })
  if (line) lines.push(line)
  const room = rulesFromTop.length
  lines.slice(0, room).forEach((row, rowIndex) => {
    const overflow = rowIndex === room - 1 && lines.length > room
    const shown = overflow ? lines.slice(rowIndex).join(' ') : row
    write(page, font, shown, x, rulesFromTop[rowIndex] - 6, size, overflow ? widthAt(rowIndex) : undefined)
  })
}

function stampPage(page: PDFPage, font: PDFFont, dateText: string) {
  const angle = -1.6 * Math.PI / 180
  const boxW = 220
  const boxH = 32
  const cx = page.getWidth() / 2
  const cy = 30
  const x0 = cx - boxW / 2
  const y0 = cy - boxH / 2
  const rot = (px: number, py: number) => {
    const dx = px - cx
    const dy = py - cy
    return [
      cx + dx * Math.cos(angle) - dy * Math.sin(angle),
      cy + dx * Math.sin(angle) + dy * Math.cos(angle),
    ] as const
  }
  const corners = [
    rot(x0, y0),
    rot(x0 + boxW, y0),
    rot(x0 + boxW, y0 + boxH),
    rot(x0, y0 + boxH),
  ]
  for (let i = 0; i < corners.length; i += 1) {
    const next = corners[(i + 1) % corners.length]
    page.drawLine({
      start: { x: corners[i][0], y: corners[i][1] },
      end: { x: next[0], y: next[1] },
      thickness: 1.7,
      color: PURPLE,
    })
  }
  const drawRotated = (text: string, unrotatedX: number, unrotatedY: number, size: number) => {
    const [x, y] = rot(unrotatedX, unrotatedY)
    page.drawText(text, { x, y, size, font, color: PURPLE, rotate: degrees(-1.6) })
  }
  const name = 'OMOTECH-HUB COMPUTERS'
  const tel = 'Tel: 0740 802 704'
  const date = `Date: ${plain(dateText)}`
  drawRotated(name, cx - font.widthOfTextAtSize(name, 9) / 2, cy + 6, 9)
  drawRotated(tel, cx - font.widthOfTextAtSize(tel, 8) / 2, cy - 4, 8)
  drawRotated(date, x0 + 12, cy - 12, 8)
}

function jobNumber(page: PDFPage, font: PDFFont, repairNumber: string) {
  const label = plain(repairNumber ? `Job ${repairNumber}` : '')
  if (!label) return
  const size = 9
  const width = font.widthOfTextAtSize(label, size)
  page.drawText(label, {
    x: page.getWidth() - width - 36,
    y: page.getHeight() - 36,
    size,
    font,
    color: NAVY,
  })
}

function equipmentKey(value: string) {
  const type = value.toLowerCase()
  if (type.includes('desktop')) return 'desktop'
  if (type.includes('laptop')) return 'laptop'
  if (type.includes('monitor')) return 'monitor'
  if (type.includes('printer')) return 'printer'
  if (type.includes('other') || type) return type ? 'other' : ''
  return ''
}

export async function buildRepairWorkOrderPdf(repair: WorkOrderInput, template?: ArrayBuffer | Uint8Array) {
  const source = template ?? await fetch('/forms/computer-repair-work-order.pdf').then((response) => {
    if (!response.ok) throw new Error('Work order form is missing')
    return response.arrayBuffer()
  })
  const pdf = await PDFDocument.load(source)
  const font = await pdf.embedFont(StandardFonts.HelveticaBold)
  const [page, terms] = pdf.getPages()
  const date = repair.loggedAtDate || repair.loggedAtLabel || ''

  write(page, font, repair.customerName, 129, 123.2, 11, 430, true)
  write(page, font, repair.customerName, 127, 163.6, 11, 430, true)
  write(page, font, date, 359, 203.6, 11, 200, true)
  write(page, font, repair.customerPhone, 312, 229.7, 11, 240, true)
  write(page, font, repair.devicePassword || 'None', 48, 270, 11, 510)

  const equipment = equipmentKey(repair.equipmentType)
  const equipmentGaps: Record<string, [number, number]> = {
    desktop: [229.4, 283.9],
    laptop: [317.8, 357.1],
    monitor: [395.3, 428.6],
    printer: [460.9, 509.3],
    other: [537.9, 577.3],
  }
  if (equipment && equipmentGaps[equipment]) {
    mark(page, font, equipmentGaps[equipment][0], 306.4)
  }

  write(page, font, repair.brand, 74, 334.3, 10, 100, true)
  write(page, font, repair.modelName, 341, 334.3, 10, 220, true)
  write(page, font, repair.serialNumber, 82, 361.6, 10, 370, true)

  const problem = [repair.repairType, repair.item, repair.problem].map(plain).filter(Boolean).join('. ')
  const work = plain(repair.workDone)
  const problemText = work
    ? `${problem.replace(/[.\s]+$/, '')}${problem ? '. ' : ''}Work done: ${work}`
    : problem
  wrapOnto(
    page,
    font,
    problemText,
    48,
    [398.6, 416.3, 434.5, 453.9],
    520,
    9,
  )

  if (repair.deleteFiles === 'yes') mark(page, font, 240.1, 610.5)
  if (repair.deleteFiles === 'no') mark(page, font, 343.2, 610.5)

  wrapOnto(page, font, repair.accessories, 48, [662.6, 687.2], [520, 250], 9)

  if (repair.warranty === 'yes') mark(page, font, 270.7, 718.4)
  if (repair.warranty === 'no') mark(page, font, 358.7, 718.4)
  if (repair.warranty === 'unknown') mark(page, font, 482.2, 718.4)

  if (repair.fixChoice === 'estimate') mark(page, font, 345.3, 758.2)
  if (repair.fixChoice === 'fix') mark(page, font, 473.8, 758.2)

  const price = kes.format(repair.price || 0)
  const paid = kes.format(repair.amountPaid || 0)
  const balance = kes.format(repair.balance || 0)
  const moneyLine = repair.amountPaid
    ? `${price}   Paid ${paid}   Balance ${balance}`
    : price
  write(page, font, moneyLine, 64, 777.4, 10, 260, true)

  jobNumber(page, font, repair.repairNumber)
  if (terms) jobNumber(terms, font, repair.repairNumber)
  stampPage(page, font, date)
  if (terms) stampPage(terms, font, date)

  return pdf.save()
}
