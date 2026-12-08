"use client"

import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Camera, ChevronDown, Download, LayoutGrid, Loader2, Plus, Printer, RefreshCw, Table2, Trash2, Wrench } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'

type Repair = {
  id: string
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
  laborPrice?: number
  partsTotal?: number
  parts?: Array<{ source?: string; inventoryId?: string; name?: string; quantity?: number; unitPrice?: number; buyPrice?: number; removed?: boolean; removedByName?: string; removedAtLabel?: string; originalQuantity?: number }>
  payments?: Array<{ amount: number; method: string; phone?: string; receipt?: string; note?: string; paidAtLabel?: string }>
  orderId?: string
  orderNumber?: string
  price: number
  amountPaid: number
  balance: number
  paymentStatus: 'unpaid' | 'partial' | 'paid'
  status: string
  notes: string
  imageUrl: string
  technicianId: string
  technicianName: string
  technicianEmail: string
  loggedAtLabel: string
  loggedAtDate: string
  readyAtLabel: string
  collectedAtLabel: string
  technicianShare: number
  technicianPaidOut: number
  technicianDue: number
  shopShare: number
}

type Payout = {
  id: string
  technicianId: string
  technicianName: string
  amount: number
  clearedAtLabel: string
  clearedByName: string
  jobs: Array<{ repairNumber: string; customerName: string; amountPaid: number; shareCleared: number }>
}

const EQUIPMENT_TYPES = ['Desktop computer', 'Laptop', 'Monitor', 'Printer', 'Other']

const REPAIR_TYPES = [
  'Screen replacement',
  'Battery',
  'Charging port',
  'Keyboard',
  'Software / virus',
  'Water damage',
  'Diagnosis only',
  'Printer / copier',
  'Gas appliance',
  'Other',
]

const STATUSES = [
  { value: 'received', label: 'Received' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'waiting-parts', label: 'Waiting for parts' },
  { value: 'ready', label: 'Ready for pickup' },
  { value: 'collected', label: 'Collected' },
  { value: 'cancelled', label: 'Cancelled' },
]

const money = new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 })

function statusLabel(status: string) {
  return STATUSES.find((item) => item.value === status)?.label || status
}

function choiceLabel(value: string, map: Record<string, string>) {
  return map[value] || value || '—'
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function ticketMarkup(repair: Repair) {
  const row = (label: string, value: string) => `
    <div class="row"><span>${label}</span><strong>${escapeHtml(value || '—')}</strong></div>`
  const box = (current: string, value: string) => (current === value ? '[x]' : '[ ]')

  const html = `<!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>Repair ticket ${escapeHtml(repair.repairNumber)}</title>
      <style>
        * { box-sizing: border-box; }
        body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; }
        .page { max-width: 720px; margin: 0 auto; padding: 16px 16px 120px; }
        .stamp { display: block; width: 280px; margin: 18px auto 0; border: 3px solid #5b21b6; color: #5b21b6; padding: 8px 16px 10px; text-align: center; background: #fff; }
        .stamp .name { font-size: 16px; font-weight: 800; letter-spacing: 0.04em; }
        .stamp .tel { margin-top: 4px; font-weight: 700; }
        .stamp .date { margin-top: 8px; text-align: left; font-weight: 700; }
        h2 { font-size: 16px; margin: 14px 0 4px; }
        .jobno { font-size: 20px; font-weight: 800; }
        .row { display: block; border-bottom: 1px solid #e6e8f2; padding: 8px 0 7px; font-size: 14px; }
        .row span { display: block; color: #263C7C; font-size: 11px; font-weight: 700; }
        .row strong { display: block; margin-top: 2px; text-align: left; font-weight: 500; color: #111; }
        .terms { font-size: 11px; line-height: 1.45; margin-top: 14px; }
        .terms h3 { font-size: 13px; margin: 0 0 6px; }
        .terms p { margin: 0 0 8px; }
        .sign { margin-top: 18px; display: flex; justify-content: space-between; gap: 24px; }
        .line { border-bottom: 1px solid #111; min-width: 180px; height: 28px; }
        @media print {
          .page { max-width: none; padding: 8mm 12mm 42mm; }
          .stamp {
            position: fixed;
            bottom: 8mm;
            left: 50%;
            width: 78mm;
            margin: 0;
            transform: translateX(-50%) rotate(-2deg);
            z-index: 20;
            background: rgba(255,255,255,0.92);
          }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      </style>
    </head>
    <body>
      <div class="page">
        <h2>Computer Repair Work Order</h2>
        <div class="jobno">${escapeHtml(repair.repairNumber)}</div>
        <p>Bring this job card when you come to collect the item.</p>
        ${row('Customer', repair.customerName)}
        ${row('Phone', repair.customerPhone)}
        ${row('Equipment', `${box(repair.equipmentType, 'Desktop computer')} Desktop  ${box(repair.equipmentType, 'Laptop')} Laptop  ${box(repair.equipmentType, 'Monitor')} Monitor  ${box(repair.equipmentType, 'Printer')} Printer  ${box(repair.equipmentType, 'Other')} Other`)}
        ${row('Item', repair.item)}
        ${row('Brand', repair.brand)}
        ${row('Model', repair.modelName)}
        ${row('Serial number', repair.serialNumber)}
        ${row('Checked in with item', repair.accessories)}
        ${row('Repair', repair.repairType)}
        ${row('Problem / work to be done', repair.problem)}
        ${row('Work done', repair.workDone)}
        ${row('Device password', repair.devicePassword || 'None')}
        ${row('Delete files to reinstall if needed', `${box(repair.deleteFiles, 'yes')} Yes   ${box(repair.deleteFiles, 'no')} No`)}
        ${row('Under warranty', `${box(repair.warranty, 'yes')} Yes   ${box(repair.warranty, 'no')} No   ${box(repair.warranty, 'unknown')} Don't know`)}
        ${row('If not under warranty', `${box(repair.fixChoice, 'estimate')} Call with estimate   ${box(repair.fixChoice, 'fix')} Just fix it`)}
        ${row('Price', money.format(repair.price))}
        ${row('Paid now', money.format(repair.amountPaid))}
        ${row('Balance on collection', money.format(repair.balance))}
        ${row('Received by', repair.technicianName)}
        <div class="terms">
          <h3>Terms and conditions</h3>
          <p><strong>1. Inspection and diagnosis.</strong> Every device is inspected before repair starts. A diagnosis fee may apply if you choose not to proceed after the quotation. The estimate and time may change if more faults are found.</p>
          <p><strong>2. Your data and backup.</strong> You must back up your data before handing in the device. Omotech-Hub Computers is not liable for data loss, corruption, or a privacy breach during repair. Data recovery, if you ask for it, is charged separately.</p>
          <p><strong>3. Repair authorisation.</strong> By signing this job card you allow Omotech-Hub Computers to open the device and replace parts as needed. Parts may be genuine, OEM, or good-quality compatible parts, depending on what is available and what you request.</p>
          <p><strong>4. Time to repair.</strong> The time given is an estimate and may change because of parts, extra faults, or other complications. Delays will be communicated. Work is not guaranteed to finish in less than the time needed to get parts.</p>
          <p><strong>5. Warranty.</strong> Repairs carry a 60-day warranty on the replaced parts and the workmanship. The warranty is void if someone else tampers with the device, or if damage comes from misuse, liquid, a power surge, or an accident. Software problems, viruses, and programs you install are not covered.</p>
          <p><strong>6. Payment.</strong> Full payment is due when you collect the device. The device is released only after payment is received in full. A balance still unpaid after 10 days may be charged storage of Ksh 50 per day.</p>
          <p><strong>7. Uncollected devices.</strong> A device not collected within 60 days after you are notified may be sold, recycled, or disposed of to recover costs. Reasonable attempts will be made to contact you before that.</p>
          <p><strong>8. Liability.</strong> Omotech-Hub Computers is not responsible for faults that were already there, or for indirect or consequential loss. Liability is limited to the cost of the repair provided.</p>
          <p><strong>9. Your agreement.</strong> By signing, you confirm that you have read and agreed to these terms, and that the details on this job card are correct.</p>
        </div>
        <div class="sign">
          <div>Customer signature<div class="line"></div></div>
          <div>Date<div class="line"></div></div>
        </div>
        <div class="stamp">
          <div class="name">OMOTECH-HUB COMPUTERS</div>
          <div class="tel">Tel: 0740 802 704</div>
          <div class="date">Date: ${escapeHtml(repair.loggedAtDate || repair.loggedAtLabel)}</div>
        </div>
      </div>
    </body>
    </html>`

  return html
}

function printClaimTicket(repair: Repair) {
  const html = ticketMarkup(repair)
  const frame = document.createElement('iframe')
  frame.setAttribute('title', 'Customer job card')
  frame.style.position = 'fixed'
  frame.style.right = '0'
  frame.style.bottom = '0'
  frame.style.width = '0'
  frame.style.height = '0'
  frame.style.border = '0'
  document.body.appendChild(frame)

  const doc = frame.contentDocument
  const printWindow = frame.contentWindow
  if (!doc || !printWindow) {
    frame.remove()
    window.alert('Could not prepare the customer ticket.')
    return
  }

  doc.open()
  doc.write(html)
  doc.close()

  const removeFrame = () => {
    window.setTimeout(() => frame.remove(), 400)
  }
  printWindow.addEventListener('afterprint', removeFrame)
  window.setTimeout(() => {
    printWindow.focus()
    printWindow.print()
  }, 400)
}

async function downloadClaimTicket(repair: Repair) {
  const { default: jsPDF } = await import('jspdf')
  const pdf = new jsPDF('p', 'mm', 'a4')
  const left = 16
  const right = 194
  const width = right - left
  const bottom = 250
  let y = 16

  const stampPage = () => {
    const boxW = 88
    const boxH = 22
    const angle = -2.5 * Math.PI / 180
    const cx = 105
    const cy = 274
    const x0 = cx - boxW / 2
    const y0 = cy - boxH / 2
    const corners = [
      [x0, y0],
      [x0 + boxW, y0],
      [x0 + boxW, y0 + boxH],
      [x0, y0 + boxH],
    ].map(([px, py]) => {
      const dx = px - cx
      const dy = py - cy
      return [
        cx + dx * Math.cos(angle) - dy * Math.sin(angle),
        cy + dx * Math.sin(angle) + dy * Math.cos(angle),
      ]
    })
    pdf.setDrawColor(91, 33, 182)
    pdf.setLineWidth(0.7)
    pdf.line(corners[0][0], corners[0][1], corners[1][0], corners[1][1])
    pdf.line(corners[1][0], corners[1][1], corners[2][0], corners[2][1])
    pdf.line(corners[2][0], corners[2][1], corners[3][0], corners[3][1])
    pdf.line(corners[3][0], corners[3][1], corners[0][0], corners[0][1])
    pdf.setTextColor(91, 33, 182)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(11)
    pdf.text('OMOTECH-HUB COMPUTERS', cx, cy - 5, { align: 'center', angle: -2.5 })
    pdf.setFontSize(10)
    pdf.text('Tel: 0740 802 704', cx, cy + 1, { align: 'center', angle: -2.5 })
    pdf.text(`Date: ${repair.loggedAtDate || repair.loggedAtLabel || ''}`, cx - 36, cy + 7, { angle: -2.5 })
  }

  const newPage = () => {
    pdf.addPage()
    y = 16
  }

  const room = (height: number) => {
    if (y + height > bottom) newPage()
  }

  const writeLines = (lines: string[], size: number, style: 'normal' | 'bold', color: [number, number, number]) => {
    lines.forEach((line) => {
      room(6)
      pdf.setFont('helvetica', style)
      pdf.setFontSize(size)
      pdf.setTextColor(color[0], color[1], color[2])
      pdf.text(line, left, y)
      y += 5.2
    })
  }

  const field = (label: string, value: string) => {
    room(16)
    writeLines([label], 9, 'bold', [38, 60, 124])
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(11)
    const lines = pdf.splitTextToSize(value || '—', width)
    writeLines(lines, 11, 'normal', [17, 24, 39])
    y += 1
    pdf.setDrawColor(230, 232, 242)
    pdf.setLineWidth(0.2)
    pdf.line(left, y, right, y)
    y += 4
  }

  const mark = (current: string, value: string, label: string) => `${current === value ? '[x]' : '[ ]'} ${label}`

  writeLines(['Computer Repair Work Order'], 14, 'bold', [38, 60, 124])
  y += 1
  writeLines([repair.repairNumber || ''], 16, 'bold', [17, 24, 39])
  writeLines(['Bring this job card when you come to collect the item.'], 10, 'normal', [75, 85, 99])
  y += 2
  field('Customer', repair.customerName)
  field('Phone', repair.customerPhone)
  field('Equipment', [
    mark(repair.equipmentType, 'Desktop computer', 'Desktop'),
    mark(repair.equipmentType, 'Laptop', 'Laptop'),
    mark(repair.equipmentType, 'Monitor', 'Monitor'),
    mark(repair.equipmentType, 'Printer', 'Printer'),
    mark(repair.equipmentType, 'Other', 'Other'),
  ].join('   '))
  field('Item', repair.item)
  field('Brand', repair.brand)
  field('Model', repair.modelName)
  field('Serial number', repair.serialNumber)
  field('Checked in with item', repair.accessories)
  field('Repair', repair.repairType)
  field('Problem / work to be done', repair.problem)
  field('Work done', repair.workDone)
  field('Device password', repair.devicePassword || 'None')
  field('Delete files to reinstall if needed', `${mark(repair.deleteFiles, 'yes', 'Yes')}    ${mark(repair.deleteFiles, 'no', 'No')}`)
  field('Under warranty', `${mark(repair.warranty, 'yes', 'Yes')}    ${mark(repair.warranty, 'no', 'No')}    ${mark(repair.warranty, 'unknown', "Don't know")}`)
  field('If not under warranty', `${mark(repair.fixChoice, 'estimate', 'Call with estimate')}    ${mark(repair.fixChoice, 'fix', 'Just fix it')}`)
  field('Price', money.format(repair.price))
  field('Paid now', money.format(repair.amountPaid))
  field('Balance on collection', money.format(repair.balance))
  field('Received by', repair.technicianName)

  const terms = [
    'Terms and conditions',
    '1. Inspection and diagnosis. Every device is inspected before repair starts. A diagnosis fee may apply if you choose not to proceed after the quotation. The estimate and time may change if more faults are found.',
    '2. Your data and backup. You must back up your data before handing in the device. Omotech-Hub Computers is not liable for data loss, corruption, or a privacy breach during repair. Data recovery, if you ask for it, is charged separately.',
    '3. Repair authorisation. By signing this job card you allow Omotech-Hub Computers to open the device and replace parts as needed. Parts may be genuine, OEM, or good-quality compatible parts.',
    '4. Time to repair. The time given is an estimate and may change because of parts, extra faults, or other complications. Delays will be communicated.',
    '5. Warranty. Repairs carry a 60-day warranty on the replaced parts and the workmanship. It is void if someone else tampers with the device, or if damage comes from misuse, liquid, a power surge, or an accident. Software problems, viruses, and programs you install are not covered.',
    '6. Payment. Full payment is due when you collect the device. The device is released only after payment is received in full. A balance still unpaid after 10 days may be charged storage of Ksh 50 per day.',
    '7. Uncollected devices. A device not collected within 60 days after you are notified may be sold, recycled, or disposed of. Reasonable attempts will be made to contact you first.',
    '8. Liability. Omotech-Hub Computers is not responsible for faults that were already there, or for indirect loss. Liability is limited to the cost of the repair provided.',
    '9. Your agreement. By signing, you confirm that you have read and agreed to these terms, and that the details on this job card are correct.',
  ]
  y += 2
  terms.forEach((paragraph, index) => {
    const size = index === 0 ? 12 : 9
    pdf.setFont('helvetica', index === 0 ? 'bold' : 'normal')
    pdf.setFontSize(size)
    const lines = pdf.splitTextToSize(paragraph, width)
    writeLines(lines, size, index === 0 ? 'bold' : 'normal', index === 0 ? [38, 60, 124] : [17, 24, 39])
    y += 2.5
  })

  room(22)
  y += 6
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(10)
  pdf.setTextColor(17, 24, 39)
  pdf.text('Customer signature', left, y)
  pdf.text('Date', 120, y)
  y += 10
  pdf.setDrawColor(17, 24, 39)
  pdf.setLineWidth(0.3)
  pdf.line(left, y, 100, y)
  pdf.line(120, y, right, y)

  const pageCount = pdf.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    pdf.setPage(page)
    stampPage()
  }

  pdf.save(`${repair.repairNumber}.pdf`)
}

export default function RepairsPage() {
  const { token, user } = useAuth()
  const isSuperAdmin = user?.role === 'superadmin'
  const [repairsOn, setRepairsOn] = useState<boolean | null>(null)
  const [repairs, setRepairs] = useState<Repair[]>([])
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [clearingId, setClearingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [technicianFilter, setTechnicianFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [jobLayout, setJobLayout] = useState<'cards' | 'table'>('cards')
  const [openCard, setOpenCard] = useState<string | null>(null)
  const [section, setSection] = useState<'jobs' | 'new' | 'payments' | 'team'>('jobs')
  const [form, setForm] = useState({
    item: '',
    repairType: 'Screen replacement',
    otherDetail: '',
    problem: '',
    workDone: '',
    customerName: '',
    customerPhone: '',
    equipmentType: 'Laptop',
    brand: '',
    modelName: '',
    serialNumber: '',
    devicePassword: '',
    accessories: '',
    deleteFiles: 'no',
    warranty: 'unknown',
    fixChoice: 'estimate',
    price: '',
    amountPaid: '',
    notes: '',
  })
  const [stock, setStock] = useState<Array<{ _id: string; name: string; price: number; stock: number }>>([])
  const [partQuery, setPartQuery] = useState('')
  const [parts, setParts] = useState<Array<{ source: 'inventory' | 'outside'; inventoryId?: string; name: string; quantity: number; unitPrice: number; buyPrice?: number }>>([])
  const [outsideOpen, setOutsideOpen] = useState(false)
  const [outsideName, setOutsideName] = useState('')
  const [outsidePrice, setOutsidePrice] = useState('')
  const [promptingId, setPromptingId] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [payFor, setPayFor] = useState<Repair | null>(null)
  const [payPhone, setPayPhone] = useState('')
  const [payMode, setPayMode] = useState<'full' | 'partial'>('full')
  const [payAmount, setPayAmount] = useState('')
  const [infoRepair, setInfoRepair] = useState<Repair | null>(null)
  const [image, setImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState('')

  const load = async () => {
    if (!token) return
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/repairs', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Could not load repairs')
      }
      setRepairs(data.repairs || [])
      setPayouts(data.payouts || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load repairs')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetch('/api/server')
      .then((response) => response.json())
      .then((data) => setRepairsOn(data.features?.repairs !== false))
      .catch(() => setRepairsOn(true))
  }, [])

  useEffect(() => {
    if (repairsOn === false) return
    void load()
  }, [token, repairsOn])

  useEffect(() => {
    if (!token || !formOpen) return
    void fetch('/api/inventory?limit=200&lite=1&sortBy=name&sortOrder=asc', {
      headers: { Authorization: `Bearer ${token}` },
    }).then((response) => response.json()).then((data) => {
      setStock(Array.isArray(data.data) ? data.data : [])
    }).catch(() => setStock([]))
  }, [token, formOpen])

  const technicians = useMemo(
    () => [...new Set(repairs.map((repair) => repair.technicianName).filter(Boolean))].sort(),
    [repairs]
  )

  const team = useMemo(() => {
    const groups = new Map<string, { id: string; name: string; jobs: number; open: number; price: number; balance: number; clientPaid: number; share: number; sent: number; due: number }>()
    for (const repair of repairs) {
      const id = repair.technicianId || repair.technicianName
      const row = groups.get(id) || {
        id,
        name: repair.technicianName || 'Unknown',
        jobs: 0,
        open: 0,
        price: 0,
        balance: 0,
        clientPaid: 0,
        share: 0,
        sent: 0,
        due: 0,
      }
      row.jobs += 1
      row.price += repair.price
      row.balance += repair.balance
      row.clientPaid += repair.amountPaid || 0
      row.share += repair.technicianShare || 0
      row.sent += repair.technicianPaidOut || 0
      row.due += repair.technicianDue || 0
      if (repair.status !== 'collected' && repair.status !== 'cancelled') row.open += 1
      groups.set(id, row)
    }
    return [...groups.values()].sort((a, b) => b.due - a.due || b.jobs - a.jobs)
  }, [repairs])

  const myPay = useMemo(() => repairs.reduce((sum, repair) => {
    sum.clientPaid += repair.amountPaid || 0
    sum.share += repair.technicianShare || 0
    sum.sent += repair.technicianPaidOut || 0
    sum.due += repair.technicianDue || 0
    return sum
  }, { clientPaid: 0, share: 0, sent: 0, due: 0 }), [repairs])

  const visible = repairs.filter((repair) => {
    if (technicianFilter !== 'all' && repair.technicianName !== technicianFilter) return false
    if (statusFilter !== 'all' && repair.status !== statusFilter) return false
    const haystack = `${repair.item} ${repair.customerName} ${repair.customerPhone} ${repair.repairNumber} ${repair.repairType}`.toLowerCase()
    return haystack.includes(search.trim().toLowerCase())
  })

  const totals = visible.reduce(
    (sum, repair) => {
      sum.price += repair.price
      sum.paid += repair.amountPaid
      sum.balance += repair.balance
      if (repair.status !== 'collected' && repair.status !== 'cancelled') sum.open += 1
      return sum
    },
    { price: 0, paid: 0, balance: 0, open: 0 }
  )

  const onImage = (file: File | null) => {
    setImage(file)
    setImagePreview(file ? URL.createObjectURL(file) : '')
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!token) return
    setSaving(true)
    setError('')
    setNotice('')
    if (form.repairType === 'Other' && !form.otherDetail.trim()) {
      setError('Write exactly what the repair is.')
      setSaving(false)
      return
    }
    try {
      const body = new FormData()
      Object.entries(form).forEach(([key, value]) => body.append(key, value))
      body.append('laborPrice', form.price || '0')
      body.append('parts', JSON.stringify(parts))
      if (image) body.append('image', image)
      const response = await fetch(editingId ? `/api/repairs/${editingId}` : '/api/repairs', {
        method: editingId ? 'PATCH' : 'POST',
        headers: editingId
          ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
          : { Authorization: `Bearer ${token}` },
        body: editingId
          ? JSON.stringify({
              ...form,
              laborPrice: Number(form.price) || 0,
              repairType: form.repairType === 'Other' ? form.otherDetail : form.repairType,
              parts,
            })
          : body,
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Could not save the repair')
      }
      setForm({
        item: '',
        repairType: 'Screen replacement',
        otherDetail: '',
        problem: '',
        workDone: '',
        customerName: '',
        customerPhone: '',
        equipmentType: 'Laptop',
        brand: '',
        modelName: '',
        serialNumber: '',
        devicePassword: '',
        accessories: '',
        deleteFiles: 'no',
        warranty: 'unknown',
        fixChoice: 'estimate',
        price: '',
        amountPaid: '',
        notes: '',
      })
      onImage(null)
      setParts([])
      setOutsideOpen(false)
      setOutsideName('')
      setOutsidePrice('')
      setFormOpen(false)
      setEditingId(null)
      setNotice(`${editingId ? 'Updated' : 'Saved'} ${data.repair.repairNumber}. Print the ticket for ${data.repair.customerName}.`)
      printClaimTicket(data.repair)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the repair')
    } finally {
      setSaving(false)
    }
  }

  const beginEdit = (repair: Repair) => {
    const known = REPAIR_TYPES.includes(repair.repairType)
    setEditingId(repair.id)
    setFormOpen(true)
    setSection('jobs')
    setForm({
      item: repair.item,
      repairType: known ? repair.repairType : 'Other',
      otherDetail: known ? '' : repair.repairType,
      problem: repair.problem,
      workDone: repair.workDone,
      customerName: repair.customerName,
      customerPhone: repair.customerPhone,
      equipmentType: repair.equipmentType || 'Laptop',
      brand: repair.brand || '',
      modelName: repair.modelName || '',
      serialNumber: repair.serialNumber || '',
      devicePassword: repair.devicePassword || '',
      accessories: repair.accessories || '',
      deleteFiles: repair.deleteFiles || 'no',
      warranty: repair.warranty || 'unknown',
      fixChoice: repair.fixChoice || 'estimate',
      price: String(repair.laborPrice ?? Math.max(0, repair.price - (repair.partsTotal || 0))),
      amountPaid: String(repair.amountPaid || ''),
      notes: repair.notes || '',
    })
    setParts((repair.parts || []).filter((part) => !part.removed).map((part) => ({
      source: part.source === 'outside' ? 'outside' : 'inventory',
      inventoryId: part.source === 'inventory' ? (part as { inventoryId?: string }).inventoryId : '',
      name: part.name || '',
      quantity: Number(part.quantity) || 1,
      unitPrice: Number(part.unitPrice) || 0,
      buyPrice: Number(part.buyPrice) || Number(part.unitPrice) || 0,
    })))
    window.setTimeout(() => {
      document.getElementById('repair-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  const promptMpesa = async (repair: Repair, phone: string, mode: 'full' | 'partial', amount: string) => {
    if (!token) return
    const balance = repair.balance
    const charge = mode === 'full' ? balance : Number(amount)
    if (mode === 'partial' && (!Number.isFinite(charge) || charge <= 0 || charge > balance)) {
      setError('Enter a partial amount up to the balance.')
      return
    }
    setPromptingId(repair.id)
    setError('')
    try {
      const response = await fetch(`/api/repairs/${repair.id}/pay`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ phone, paymentType: mode, amount: charge }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not send the M-Pesa prompt')
      setNotice(`M-Pesa prompt sent for ${data.orderNumber || repair.repairNumber}.`)
      const checkoutRequestId = data.checkoutRequestId as string
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 3000))
        const statusResponse = await fetch(`/api/mpesa/status/${checkoutRequestId}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const status = await statusResponse.json()
        const paymentStatus = status.order?.paymentStatus
        if (paymentStatus === 'paid' || paymentStatus === 'partial') {
          setNotice(`Payment received for ${status.order?.orderNumber || repair.repairNumber}.`)
          await load()
          return
        }
        if (paymentStatus === 'failed') {
          throw new Error(status.order?.resultDescription || 'The customer did not complete the M-Pesa prompt')
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'M-Pesa prompt failed')
    } finally {
      setPromptingId('')
    }
  }

  const updateRepair = async (repair: Repair, patch: Record<string, string | number>) => {
    if (!token) return
    setError('')
    const response = await fetch(`/api/repairs/${repair.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(patch),
    })
    const data = await response.json()
    if (!response.ok || !data.success) {
      setError(data.error || 'Could not update the repair')
      return
    }
    setRepairs((current) => current.map((item) => (item.id === repair.id ? data.repair : item)))
  }

  const clearPayment = async (personId: string, name: string, due: number) => {
    if (!token || due <= 0) return
    if (!window.confirm(`Mark ${money.format(due)} as sent to ${name}? The date is kept in the history.`)) return
    setClearingId(personId)
    setError('')
    try {
      const response = await fetch('/api/repairs/payouts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ technicianId: personId }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not clear the payment')
      setNotice(`${money.format(data.payout.amount)} marked as sent to ${name} on ${data.payout.clearedAtLabel}.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear the payment')
    } finally {
      setClearingId('')
    }
  }

  const removeRepair = async (repair: Repair) => {
    if (!token || !isSuperAdmin) return
    if (!window.confirm(`Delete ${repair.repairNumber}?`)) return
    const response = await fetch(`/api/repairs/${repair.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await response.json()
    if (!response.ok || !data.success) {
      setError(data.error || 'Could not delete the repair')
      return
    }
    setRepairs((current) => current.filter((item) => item.id !== repair.id))
  }

  const fieldClass = 'flex h-12 w-full min-w-0 rounded-xl border border-[#263C7C]/15 bg-white px-3 text-base text-[#263C7C] outline-none focus:ring-2 focus:ring-[#263C7C]/30'

  const repairForm = (
    <Card id="repair-editor" className="overflow-hidden rounded-2xl border-[#263C7C]/10 shadow-[0_8px_30px_rgba(38,60,124,0.08)]">
      <button type="button" className="flex w-full items-center justify-between gap-3 bg-gradient-to-r from-[#F0F2FE] to-white px-4 py-4 text-left" onClick={() => setFormOpen((open) => !open)}>
        <span>
          <span className="flex items-center gap-2 text-base font-semibold text-[#263C7C]"><Plus className="h-5 w-5" /> New repair</span>
          <span className="mt-1 block text-sm text-[#8B99B9]">Date and time are saved automatically. A photo is optional.</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-[#263C7C] transition ${formOpen ? 'rotate-180' : ''}`} />
      </button>
      {formOpen && (
        <CardContent className="border-t px-3 pb-4 sm:px-4">
          <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="item">What is being repaired</Label>
              <Input id="item" className="h-12 text-base" value={form.item} onChange={(event) => setForm({ ...form, item: event.target.value })} placeholder="HP laptop, Samsung A15, gas cooker" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="repairType">What repair is it?</Label>
              <select id="repairType" className={fieldClass} value={form.repairType} onChange={(event) => setForm({ ...form, repairType: event.target.value, otherDetail: event.target.value === 'Other' ? form.otherDetail : '' })}>
                {REPAIR_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </div>
            {form.repairType === 'Other' && (
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="otherDetail">What exactly is the repair?</Label>
                <Input id="otherDetail" className="h-12 text-base" value={form.otherDetail} onChange={(event) => setForm({ ...form, otherDetail: event.target.value })} placeholder="Write the repair, for example hinge replacement" required />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="customerName">Customer</Label>
              <Input id="customerName" className="h-12 text-base" value={form.customerName} onChange={(event) => setForm({ ...form, customerName: event.target.value })} placeholder="Person bringing the item" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customerPhone">Phone</Label>
              <Input id="customerPhone" className="h-12 text-base" value={form.customerPhone} onChange={(event) => setForm({ ...form, customerPhone: event.target.value })} placeholder="07..." />
            </div>
            <div className="space-y-2">
              <Label htmlFor="equipmentType">Equipment</Label>
              <select id="equipmentType" className={fieldClass} value={form.equipmentType} onChange={(event) => setForm({ ...form, equipmentType: event.target.value })}>
                {EQUIPMENT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="brand">Brand</Label>
              <Input id="brand" className="h-12 text-base" value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} placeholder="HP, Dell, Samsung" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="modelName">Model</Label>
              <Input id="modelName" className="h-12 text-base" value={form.modelName} onChange={(event) => setForm({ ...form, modelName: event.target.value })} placeholder="ProBook 450, Galaxy A15" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="serialNumber">Serial number</Label>
              <Input id="serialNumber" className="h-12 text-base" value={form.serialNumber} onChange={(event) => setForm({ ...form, serialNumber: event.target.value })} placeholder="Serial on the device" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="accessories">Checked in with the item</Label>
              <Input id="accessories" className="h-12 text-base" value={form.accessories} onChange={(event) => setForm({ ...form, accessories: event.target.value })} placeholder="Charger, bag, mouse" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="devicePassword">Device password</Label>
              <Input id="devicePassword" className="h-12 text-base" value={form.devicePassword} onChange={(event) => setForm({ ...form, devicePassword: event.target.value })} placeholder="Write none if there is no password" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deleteFiles">Delete files to reinstall if needed?</Label>
              <select id="deleteFiles" className={fieldClass} value={form.deleteFiles} onChange={(event) => setForm({ ...form, deleteFiles: event.target.value })}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="warranty">Under warranty?</Label>
              <select id="warranty" className={fieldClass} value={form.warranty} onChange={(event) => setForm({ ...form, warranty: event.target.value })}>
                <option value="unknown">Don&apos;t know</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="fixChoice">If it is not under warranty</Label>
              <select id="fixChoice" className={fieldClass} value={form.fixChoice} onChange={(event) => setForm({ ...form, fixChoice: event.target.value })}>
                <option value="estimate">Call with an estimate first</option>
                <option value="fix">Just fix it</option>
              </select>
            </div>
            <div className="space-y-2 rounded-2xl border border-[#263C7C]/10 bg-[#F0F2FE] p-3 md:col-span-2">
              <Label>Parts from inventory</Label>
              <p className="text-xs text-gray-500">These prices are added to the bill and are not part of the 40% repair share.</p>
              <Input className="mt-2 h-12 bg-white text-base" value={partQuery} onChange={(event) => setPartQuery(event.target.value)} placeholder="Search stock by name" />
              <div className="mt-2 grid max-h-52 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                {stock.filter((item) => item.name.toLowerCase().includes(partQuery.trim().toLowerCase())).slice(0, 12).map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#263C7C]/10 bg-white px-3 py-3 text-left shadow-sm active:scale-[0.99]"
                    onClick={() => setParts((current) => {
                      const existing = current.find((part) => part.inventoryId === item._id)
                      if (existing) {
                        return current.map((part) => part.inventoryId === item._id ? { ...part, quantity: part.quantity + 1 } : part)
                      }
                      return [...current, { source: 'inventory', inventoryId: item._id, name: item.name, quantity: 1, unitPrice: Number(item.price) || 0 }]
                    })}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.name}</span>
                      <span className="text-xs text-gray-500">{item.stock} in stock</span>
                    </span>
                    <span className="shrink-0 font-semibold text-[#263C7C]">{money.format(Number(item.price) || 0)}</span>
                  </button>
                ))}
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={outsideOpen} onChange={(event) => setOutsideOpen(event.target.checked)} />
                Not in inventory — buy from another shop
              </label>
              {outsideOpen && (
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_140px_auto]">
                  <Input className="h-12 bg-white text-base" value={outsideName} onChange={(event) => setOutsideName(event.target.value)} placeholder="Part name" />
                  <Input className="h-12 bg-white text-base" inputMode="decimal" value={outsidePrice} onChange={(event) => setOutsidePrice(event.target.value)} placeholder="Buy price" />
                  <Button type="button" className="h-12" onClick={() => {
                    const buy = Number(outsidePrice)
                    if (!outsideName.trim() || !Number.isFinite(buy) || buy < 0) return
                    setParts((current) => [...current, { source: 'outside', name: outsideName.trim(), quantity: 1, unitPrice: buy, buyPrice: buy }])
                    setOutsideName('')
                    setOutsidePrice('')
                  }}>Add</Button>
                </div>
              )}
              {parts.length > 0 && (
                <div className="mt-3 space-y-2">
                  {parts.map((part, index) => (
                    <div key={`${part.name}-${index}`} className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate">{part.name} × {part.quantity} {part.source === 'outside' ? '(outside)' : ''}</span>
                      <span className="flex items-center gap-2">
                        {money.format(part.unitPrice * part.quantity)}
                        <button type="button" className="text-red-600" onClick={() => setParts((current) => current.filter((_, item) => item !== index))}>Remove</button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">Repair labour only (Ksh)</Label>
              <Input id="price" className="h-12 text-base" inputMode="decimal" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="Labour charge. 40% is on this only." required />
              <p className="text-xs text-gray-600">
                Parts {money.format(parts.reduce((sum, part) => sum + part.unitPrice * part.quantity, 0))}
                {' · '}Total {money.format((Number(form.price) || 0) + parts.reduce((sum, part) => sum + part.unitPrice * part.quantity, 0))}
                {' · '}Worker 40% of labour {money.format(Math.round((Number(form.price) || 0) * 0.4))}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="amountPaid">Paid now (optional)</Label>
              <Input id="amountPaid" className="h-12 text-base" inputMode="decimal" value={form.amountPaid} onChange={(event) => setForm({ ...form, amountPaid: event.target.value })} placeholder="0" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="problem">Fault reported</Label>
              <Textarea id="problem" className="text-base" value={form.problem} onChange={(event) => setForm({ ...form, problem: event.target.value })} placeholder="Screen cracked, will not charge, leaking gas..." />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="workDone">Work done</Label>
              <Textarea id="workDone" className="text-base" value={form.workDone} onChange={(event) => setForm({ ...form, workDone: event.target.value })} placeholder="Replaced battery, cleaned port, tested..." />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="notes">Notes</Label>
              <Input id="notes" className="h-12 text-base" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Spare part to order, pickup time" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="image">Photo (optional)</Label>
              <Input id="image" className="h-12 text-base" type="file" accept="image/*" onChange={(event) => onImage(event.target.files?.[0] || null)} />
              {imagePreview && <img src={imagePreview} alt="Repair preview" className="h-24 w-24 rounded-md object-cover border" />}
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={saving} className="h-12 w-full bg-[#263C7C] text-base hover:bg-[#1d2f63]">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                {editingId ? 'Update repair' : 'Save repair'}
              </Button>
            </div>
          </form>
        </CardContent>
      )}
    </Card>
  )

  const jobCard = (repair: Repair) => {
    const open = openCard === repair.id
    const tone = repair.status === 'ready' ? 'border-[#1FC77A] bg-[#e9fbf3]' : repair.status === 'in-progress' ? 'border-[#f59e0b] bg-[#fff7e8]' : repair.status === 'waiting-parts' ? 'border-[#8B99B9] bg-[#eef1f6]' : repair.status === 'collected' ? 'border-[#1d6b45] bg-white' : repair.status === 'cancelled' ? 'border-[#dc2626] bg-[#fdecec]' : 'border-[#263C7C] bg-[#e8ebf7]'
    return (
      <div key={repair.id} className={`min-w-0 overflow-hidden rounded-xl border-2 shadow-sm ${open ? 'col-span-full p-3' : 'p-2'} ${tone}`}>
        <button type="button" className="w-full text-left" onClick={() => setOpenCard(open ? null : repair.id)}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight text-[#263C7C]">{repair.item}</p>
              <p className="truncate text-[11px] leading-tight text-gray-600">{repair.repairNumber} · {statusLabel(repair.status)}</p>
              <p className="truncate text-[11px] leading-tight text-gray-600">{repair.customerName}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-bold leading-tight">{money.format(repair.price)}</p>
              <p className="text-[11px] leading-tight text-gray-600">{repair.balance > 0 ? `Left ${money.format(repair.balance)}` : 'Paid'}</p>
            </div>
          </div>
          <p className="mt-1 text-[11px] font-semibold text-[#263C7C]">{open ? 'Hide' : 'Tap for more'}</p>
        </button>
        {open && (
          <div className="mt-3 space-y-2 border-t border-black/10 pt-3 text-sm">
            <p className="break-words text-gray-700">{repair.repairType}{repair.customerPhone ? ` · ${repair.customerPhone}` : ''}</p>
            {isSuperAdmin && <p className="font-medium text-[#263C7C]">Logged by {repair.technicianName}</p>}
            <p className="text-emerald-800">40% of labour to send {money.format(repair.technicianDue || 0)} of {money.format(repair.technicianShare || 0)}</p>
            <p className="text-xs text-gray-500">Paid {money.format(repair.amountPaid)} · {repair.loggedAtLabel}{repair.orderNumber ? ` · Order ${repair.orderNumber}` : ''}</p>
            {(repair.parts || []).map((part, index) => (
              <p key={`${part.name}-${index}`} className={`text-xs ${part.removed ? 'text-red-700 line-through' : 'text-gray-600'}`}>
                {part.removed ? 'Removed' : 'Part'}: {part.name} × {part.quantity}
                {part.originalQuantity && part.originalQuantity !== part.quantity ? ` (started as × ${part.originalQuantity})` : ''}
                {part.removed ? ` by ${part.removedByName || 'staff'} ${part.removedAtLabel || ''}` : ''}
              </p>
            ))}
            {(repair.payments || []).length > 0 && (
              <div className="space-y-1 rounded-lg bg-white/80 p-2 text-xs text-[#263C7C]">
                {(repair.payments || []).map((payment, index) => (
                  <p key={`${payment.paidAtLabel}-${index}`} className="break-words">{payment.paidAtLabel}: {money.format(payment.amount)} · {payment.method}{payment.phone ? ` · ${payment.phone}` : ''}{payment.receipt ? ` · ${payment.receipt}` : ''}</p>
                ))}
              </div>
            )}
            {repair.problem && <p className="break-words"><span className="text-gray-500">Fault: </span>{repair.problem}</p>}
            {repair.workDone && <p className="break-words"><span className="text-gray-500">Work: </span>{repair.workDone}</p>}
            {repair.notes && <p className="break-words"><span className="text-gray-500">Notes: </span>{repair.notes}</p>}
            {repair.imageUrl && (
              <a href={repair.imageUrl} target="_blank" rel="noreferrer">
                <img src={repair.imageUrl} alt="" className="h-20 w-20 rounded-md border object-cover" />
              </a>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select className={fieldClass} value={repair.status} onChange={(event) => void updateRepair(repair, { status: event.target.value })}>
                {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
              </select>
              <Input
                className="h-11 text-base"
                inputMode="decimal"
                defaultValue={String(repair.amountPaid)}
                key={`${repair.id}-${repair.amountPaid}`}
                onBlur={(event) => {
                  const next = Number(event.target.value)
                  if (Number.isFinite(next) && next !== repair.amountPaid) void updateRepair(repair, { amountPaid: next })
                }}
                placeholder="Amount paid"
              />
              <Button variant="outline" className="h-11 w-full border-[#263C7C]/20 text-[#263C7C]" onClick={() => beginEdit(repair)}>Edit</Button>
              <Button variant="outline" className="h-11 w-full border-[#263C7C]/20 text-[#263C7C]" onClick={() => setInfoRepair(repair)}>Info</Button>
              {repair.balance > 0 && (
                <Button className="h-11 w-full bg-[#1FC77A] text-[#06351f] hover:bg-[#19b36e]" onClick={() => {
                  setPayFor(repair)
                  setPayPhone(repair.customerPhone || '')
                  setPayMode('full')
                  setPayAmount(String(repair.balance))
                }}>Prompt M-Pesa</Button>
              )}
              {payFor?.id === repair.id && (
                <div className="space-y-2 rounded-xl bg-white p-3 sm:col-span-2">
                  <Label>Phone to receive the prompt</Label>
                  <Input className="h-11 bg-white text-base" value={payPhone} onChange={(event) => setPayPhone(event.target.value)} placeholder="07..." />
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" className={`h-11 rounded-xl text-sm font-semibold ${payMode === 'full' ? 'bg-[#263C7C] text-white' : 'bg-[#F0F2FE] text-[#263C7C]'}`} onClick={() => { setPayMode('full'); setPayAmount(String(repair.balance)) }}>Full {money.format(repair.balance)}</button>
                    <button type="button" className={`h-11 rounded-xl text-sm font-semibold ${payMode === 'partial' ? 'bg-[#263C7C] text-white' : 'bg-[#F0F2FE] text-[#263C7C]'}`} onClick={() => setPayMode('partial')}>Partial</button>
                  </div>
                  {payMode === 'partial' && (
                    <Input className="h-11 bg-white text-base" inputMode="decimal" value={payAmount} onChange={(event) => setPayAmount(event.target.value)} placeholder="Amount to prompt" />
                  )}
                  <Button className="h-11 w-full bg-[#1FC77A] text-[#06351f] hover:bg-[#19b36e]" disabled={promptingId === repair.id} onClick={() => void promptMpesa(repair, payPhone, payMode, payAmount)}>
                    {promptingId === repair.id ? 'Waiting for M-Pesa...' : 'Send prompt'}
                  </Button>
                </div>
              )}
              <Button variant="outline" className="h-11 w-full" onClick={() => printClaimTicket(repair)}>
                <Printer className="mr-1 h-4 w-4" /> Print
              </Button>
              <Button variant="outline" className="h-11 w-full" onClick={() => void downloadClaimTicket(repair).catch(() => window.alert('Could not download the ticket. Try again.'))}>
                <Download className="mr-1 h-4 w-4" /> PDF
              </Button>
              {isSuperAdmin && (
                <Button variant="outline" className="h-11 w-full text-red-600 sm:col-span-2" onClick={() => void removeRepair(repair)}>
                  <Trash2 className="mr-1 h-4 w-4" /> Delete
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  const layoutToggle = (
    <div className="inline-flex rounded-xl bg-[#F0F2FE] p-1">
      <button type="button" className={`inline-flex h-10 items-center gap-1 rounded-lg px-3 text-sm font-semibold ${jobLayout === 'cards' ? 'bg-[#263C7C] text-white' : 'text-[#263C7C]'}`} onClick={() => setJobLayout('cards')}>
        <LayoutGrid className="h-4 w-4" /> Cards
      </button>
      <button type="button" className={`inline-flex h-10 items-center gap-1 rounded-lg px-3 text-sm font-semibold ${jobLayout === 'table' ? 'bg-[#263C7C] text-white' : 'text-[#263C7C]'}`} onClick={() => setJobLayout('table')}>
        <Table2 className="h-4 w-4" /> Table
      </button>
    </div>
  )

  const jobTable = (
    <div className="overflow-x-auto rounded-2xl border border-[#263C7C]/10 bg-white">
      <table className="w-full min-w-[920px] text-left text-sm">
        <thead className="bg-[#263C7C] text-white">
          <tr>
            <th className="px-3 py-3 font-semibold">Job</th>
            <th className="px-3 py-3 font-semibold">Customer</th>
            {isSuperAdmin && <th className="px-3 py-3 font-semibold">Technician</th>}
            <th className="px-3 py-3 font-semibold">Repair</th>
            <th className="px-3 py-3 font-semibold">Total</th>
            <th className="px-3 py-3 font-semibold">Paid</th>
            <th className="px-3 py-3 font-semibold">Balance</th>
            <th className="px-3 py-3 font-semibold">40% due</th>
            <th className="px-3 py-3 font-semibold">Status</th>
            <th className="px-3 py-3 font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((repair) => (
            <tr key={repair.id} className="border-t border-[#263C7C]/10 align-top">
              <td className="px-3 py-3">
                <p className="font-semibold text-[#263C7C]">{repair.repairNumber}</p>
                <p className="text-xs text-gray-500">{repair.loggedAtLabel}</p>
              </td>
              <td className="px-3 py-3">
                <p>{repair.customerName}</p>
                <p className="text-xs text-gray-500">{repair.customerPhone}</p>
              </td>
              {isSuperAdmin && <td className="px-3 py-3">{repair.technicianName}</td>}
              <td className="px-3 py-3">
                <p>{repair.item}</p>
                <p className="text-xs text-gray-500">{repair.repairType}</p>
              </td>
              <td className="px-3 py-3">{money.format(repair.price)}</td>
              <td className="px-3 py-3">
                <p>{money.format(repair.amountPaid)}</p>
                {(repair.payments || []).map((payment, index) => (
                  <p key={`${payment.paidAtLabel}-${index}`} className="text-xs text-gray-500">{payment.paidAtLabel} {money.format(payment.amount)} {payment.method}</p>
                ))}
              </td>
              <td className="px-3 py-3">{money.format(repair.balance)}</td>
              <td className="px-3 py-3">{money.format(repair.technicianDue || 0)}</td>
              <td className="px-3 py-3">
                <select className="h-10 rounded-lg border border-[#263C7C]/15 px-2" value={repair.status} onChange={(event) => void updateRepair(repair, { status: event.target.value })}>
                  {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                </select>
              </td>
              <td className="px-3 py-3">
                <div className="flex flex-wrap gap-1">
                  <Button size="sm" variant="outline" onClick={() => beginEdit(repair)}>Edit</Button>
                  <Button size="sm" variant="outline" onClick={() => setInfoRepair(repair)}>Info</Button>
                  {repair.balance > 0 && <Button size="sm" className="bg-[#1FC77A] text-[#06351f] hover:bg-[#19b36e]" onClick={() => { setPayFor(repair); setPayPhone(repair.customerPhone || ''); setPayMode('full'); setPayAmount(String(repair.balance)) }}>M-Pesa</Button>}
                  <Button size="sm" variant="outline" onClick={() => printClaimTicket(repair)}>Print</Button>
                  <Button size="sm" variant="outline" onClick={() => void downloadClaimTicket(repair).catch(() => window.alert('Could not download the ticket. Try again.'))}>PDF</Button>
                  {isSuperAdmin && <Button size="sm" variant="outline" className="text-red-600" onClick={() => void removeRepair(repair)}>Delete</Button>}
                </div>
                {payFor?.id === repair.id && (
                  <div className="mt-2 w-64 space-y-2 rounded-xl bg-[#F0F2FE] p-2">
                    <Input className="h-10 bg-white" value={payPhone} onChange={(event) => setPayPhone(event.target.value)} placeholder="07..." />
                    <div className="grid grid-cols-2 gap-1">
                      <button type="button" className={`h-9 rounded-lg text-xs font-semibold ${payMode === 'full' ? 'bg-[#263C7C] text-white' : 'bg-white'}`} onClick={() => { setPayMode('full'); setPayAmount(String(repair.balance)) }}>Full</button>
                      <button type="button" className={`h-9 rounded-lg text-xs font-semibold ${payMode === 'partial' ? 'bg-[#263C7C] text-white' : 'bg-white'}`} onClick={() => setPayMode('partial')}>Partial</button>
                    </div>
                    {payMode === 'partial' && <Input className="h-10 bg-white" inputMode="decimal" value={payAmount} onChange={(event) => setPayAmount(event.target.value)} placeholder="Amount" />}
                    <Button size="sm" className="w-full bg-[#1FC77A] text-[#06351f]" disabled={promptingId === repair.id} onClick={() => void promptMpesa(repair, payPhone, payMode, payAmount)}>
                      {promptingId === repair.id ? 'Waiting...' : 'Send prompt'}
                    </Button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  const jobList = loading ? (
    <div className="flex items-center gap-2 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading repairs...</div>
  ) : visible.length === 0 ? (
    <p className="text-sm text-gray-500">No repairs to show.</p>
  ) : jobLayout === 'cards' ? (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">{visible.map(jobCard)}</div>
  ) : jobTable

  const editModal = editingId ? (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-3 sm:items-center" onClick={() => { setEditingId(null); setFormOpen(false) }}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto" onClick={(event) => event.stopPropagation()}>
        {repairForm}
      </div>
    </div>
  ) : null

  const workNav = (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {([
        ['jobs', 'Jobs', 'bg-[#263C7C]'],
        ['new', 'New repair', 'bg-[#1FC77A] text-[#06351f]'],
        ['payments', 'Payments', 'bg-[#1d6b45]'],
        ...(isSuperAdmin ? [['team', 'Team', 'bg-[#8B99B9]'] as const] : []),
      ] as Array<[typeof section, string, string]>).map(([id, label, color]) => (
        <button key={id} type="button" onClick={() => { setSection(id); if (id !== 'new') setEditingId(null) }} className={`h-10 shrink-0 rounded-xl px-3 text-xs font-semibold sm:h-11 sm:px-4 sm:text-sm ${section === id ? `${color} text-white` : 'bg-white text-[#263C7C]'}`}>
          {label}
        </button>
      ))}
    </div>
  )

  const infoPanel = infoRepair ? (() => {
    const activeParts = (infoRepair.parts || []).filter((part) => !part.removed)
    const removedParts = (infoRepair.parts || []).filter((part) => part.removed)
    const fact = (label: string, value: string) => (
      <div key={label} className="min-w-0 rounded-xl bg-white px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8B99B9]">{label}</p>
        <p className="break-words text-sm font-medium text-[#263C7C]">{value || '—'}</p>
      </div>
    )
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#263C7C]/55 p-0 sm:items-center sm:p-4" onClick={() => setInfoRepair(null)}>
        <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#F0F2FE] shadow-2xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
          <div className="shrink-0 bg-gradient-to-br from-[#263C7C] via-[#2d4a93] to-[#1d6b45] px-4 py-4 text-white">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/70">{infoRepair.repairNumber}</p>
                <h2 className="break-words text-xl font-bold leading-tight">{infoRepair.item}</h2>
                <p className="mt-1 text-sm text-white/85">{infoRepair.repairType}</p>
              </div>
              <button type="button" className="h-10 shrink-0 rounded-xl bg-white/15 px-3 text-sm font-semibold" onClick={() => setInfoRepair(null)}>Close</button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-white px-2.5 py-1 text-[#263C7C]">{statusLabel(infoRepair.status)}</span>
              <span className="rounded-full bg-[#1FC77A] px-2.5 py-1 text-[#06351f]">{infoRepair.paymentStatus === 'paid' ? 'Paid in full' : infoRepair.paymentStatus === 'partial' ? 'Part paid' : 'Not paid'}</span>
            </div>
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3 sm:px-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['Total', money.format(infoRepair.price)],
                ['Paid', money.format(infoRepair.amountPaid)],
                ['Left', money.format(infoRepair.balance)],
                ['Labour', money.format(infoRepair.laborPrice || 0)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-white px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8B99B9]">{label}</p>
                  <p className="break-words text-sm font-bold text-[#263C7C]">{value}</p>
                </div>
              ))}
            </div>
            {infoRepair.imageUrl && (
              <a href={infoRepair.imageUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl bg-white">
                <img src={infoRepair.imageUrl} alt="" className="h-40 w-full object-cover" />
              </a>
            )}
            <section className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#263C7C]">Customer</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {fact('Name', infoRepair.customerName)}
                {fact('Phone', infoRepair.customerPhone)}
              </div>
            </section>
            <section className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#263C7C]">Device</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {fact('Equipment', infoRepair.equipmentType)}
                {fact('Brand', infoRepair.brand)}
                {fact('Model', infoRepair.modelName)}
                {fact('Serial number', infoRepair.serialNumber)}
                {fact('Checked in with', infoRepair.accessories)}
                {fact('Password', infoRepair.devicePassword || 'None')}
                {fact('Delete files if needed', choiceLabel(infoRepair.deleteFiles, { yes: 'Yes', no: 'No' }))}
                {fact('Under warranty', choiceLabel(infoRepair.warranty, { yes: 'Yes', no: 'No', unknown: "Don't know" }))}
                {fact('If not under warranty', choiceLabel(infoRepair.fixChoice, { estimate: 'Call with an estimate first', fix: 'Just fix it' }))}
              </div>
            </section>
            <section className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#263C7C]">The job</p>
              <div className="space-y-2">
                {fact('Fault reported', infoRepair.problem)}
                {fact('Work done', infoRepair.workDone)}
                {fact('Notes', infoRepair.notes)}
              </div>
            </section>
            <section className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#263C7C]">When and who</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {fact('Received', infoRepair.loggedAtLabel)}
                {fact('Ready', infoRepair.readyAtLabel)}
                {fact('Collected', infoRepair.collectedAtLabel)}
                {fact('Logged by', infoRepair.technicianName)}
                {isSuperAdmin && fact('Technician email', infoRepair.technicianEmail)}
                {infoRepair.orderNumber ? fact('Order', infoRepair.orderNumber) : null}
              </div>
            </section>
            <section className="space-y-2 rounded-2xl bg-[#e8ebf7] p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-[#263C7C]">Money split</p>
              <p className="text-sm text-[#263C7C]">Parts {money.format(infoRepair.partsTotal || 0)} are not in the 40%.</p>
              <div className="grid grid-cols-2 gap-2">
                {fact('Worker 40%', money.format(infoRepair.technicianShare || 0))}
                {fact('Already sent', money.format(infoRepair.technicianPaidOut || 0))}
                {fact('Still to send', money.format(infoRepair.technicianDue || 0))}
                {fact('Shop keeps', money.format(infoRepair.shopShare || 0))}
              </div>
            </section>
            <section className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#263C7C]">Parts used</p>
              {activeParts.length === 0 && <p className="rounded-xl bg-white px-3 py-2 text-sm text-[#8B99B9]">No parts on this job.</p>}
              {activeParts.map((part, index) => (
                <div key={`active-${part.name}-${index}`} className="flex items-start justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="break-words font-medium text-[#263C7C]">{part.name} × {part.quantity}</p>
                    <p className="text-xs text-[#8B99B9]">{part.source === 'outside' ? 'Bought outside the shop' : 'From inventory'}{part.originalQuantity && part.originalQuantity !== part.quantity ? ` · started as × ${part.originalQuantity}` : ''}</p>
                  </div>
                  <p className="shrink-0 font-semibold text-[#263C7C]">{money.format((part.unitPrice || 0) * (part.quantity || 0))}</p>
                </div>
              ))}
              {removedParts.length > 0 && <p className="pt-1 text-xs font-bold uppercase tracking-wide text-red-700">Removed, kept for checking</p>}
              {removedParts.map((part, index) => (
                <div key={`removed-${part.name}-${index}`} className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  <p className="break-words line-through">{part.name} × {part.quantity}</p>
                  <p className="text-xs">Removed by {part.removedByName || 'staff'} {part.removedAtLabel}{part.originalQuantity ? ` · started as × ${part.originalQuantity}` : ''}</p>
                </div>
              ))}
            </section>
            <section className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#263C7C]">Payments</p>
              {(infoRepair.payments || []).length === 0 && <p className="rounded-xl bg-white px-3 py-2 text-sm text-[#8B99B9]">No payments recorded yet.</p>}
              {(infoRepair.payments || []).map((payment, index) => (
                <div key={`${payment.paidAtLabel}-${index}`} className="rounded-xl bg-white px-3 py-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-[#1d6b45]">{money.format(payment.amount)}</p>
                    <span className="rounded-full bg-[#F0F2FE] px-2 py-0.5 text-xs font-semibold uppercase text-[#263C7C]">{payment.method}</span>
                  </div>
                  <p className="mt-1 break-words text-xs text-[#4b5568]">{payment.paidAtLabel || 'Time not recorded'}{payment.phone ? ` · ${payment.phone}` : ''}{payment.receipt ? ` · ${payment.receipt}` : ''}</p>
                  {payment.note && <p className="mt-1 break-words text-xs text-[#263C7C]">{payment.note}</p>}
                </div>
              ))}
            </section>
          </div>
          <div className="grid shrink-0 grid-cols-3 gap-2 border-t border-[#263C7C]/10 bg-white px-3 py-3 sm:px-4">
            <Button variant="outline" className="h-11 border-[#263C7C]/20 text-[#263C7C]" onClick={() => { setInfoRepair(null); beginEdit(infoRepair) }}>Edit</Button>
            <Button variant="outline" className="h-11" onClick={() => printClaimTicket(infoRepair)}><Printer className="mr-1 h-4 w-4" /> Print</Button>
            <Button className="h-11 bg-[#263C7C] hover:bg-[#1d2f63]" onClick={() => void downloadClaimTicket(infoRepair).catch(() => window.alert('Could not download the ticket. Try again.'))}>PDF</Button>
          </div>
        </div>
      </div>
    )
  })() : null

  if (repairsOn === false) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#F0F2FE] px-4">
        <div className="max-w-md rounded-2xl bg-[#263C7C] p-8 text-center text-white">
          <h1 className="text-2xl font-bold">Please pay to access the functions</h1>
          <p className="mt-2 text-sm text-white/80">Repairs is switched off until payment is made.</p>
        </div>
      </div>
    )
  }

  if (isSuperAdmin) {
    return (
      <div className="-mx-4 -my-4 min-h-screen overflow-x-hidden bg-[#F0F2FE] sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8">
        {infoPanel}
        {editModal}
        <div className="bg-gradient-to-br from-[#263C7C] via-[#2d4a93] to-[#1FC77A] px-3 py-4 text-white sm:px-6 sm:py-6">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.18em] text-white/70">Superadmin</p>
              <h1 className="text-xl font-bold sm:text-2xl">Repair oversight</h1>
              <p className="text-sm text-white/80">Who logged each job, the labour share to send, and what the client still owes.</p>
            </div>
            <Button variant="secondary" className="h-12 w-full bg-white text-[#263C7C] hover:bg-[#F0F2FE] sm:w-auto" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
          </div>
        </div>
        <div className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-6">
          {workNav}
          {error && <Alert className="border-red-200 bg-red-50"><AlertDescription className="text-red-700">{error}</AlertDescription></Alert>}
          {notice && <Alert className="border-emerald-200 bg-emerald-50"><AlertDescription className="text-emerald-700">{notice}</AlertDescription></Alert>}
          {section === 'new' && !editingId && repairForm}
          {section === 'jobs' && <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
            <Card className="rounded-2xl border-0 shadow-sm"><CardContent className="p-3 sm:p-4"><p className="text-xs text-[#8B99B9]">Jobs</p><p className="text-xl font-bold text-[#263C7C] sm:text-2xl">{visible.length}</p></CardContent></Card>
            <Card className="rounded-2xl border-0 shadow-sm"><CardContent className="p-3 sm:p-4"><p className="text-xs text-[#8B99B9]">Still open</p><p className="text-xl font-bold text-[#263C7C] sm:text-2xl">{totals.open}</p></CardContent></Card>
            <Card className="rounded-2xl border-0 shadow-sm"><CardContent className="p-3 sm:p-4"><p className="text-xs text-[#8B99B9]">Price asked</p><p className="break-words text-lg font-bold text-[#263C7C] sm:text-xl">{money.format(totals.price)}</p></CardContent></Card>
            <Card className="rounded-2xl border-0 shadow-sm"><CardContent className="p-3 sm:p-4"><p className="text-xs text-[#8B99B9]">Still to collect</p><p className="break-words text-lg font-bold text-[#1FC77A] sm:text-xl">{money.format(totals.balance)}</p></CardContent></Card>
          </div>}
          {section === 'team' && <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {team.map((person) => (
              <div key={person.id} className={`rounded-2xl border bg-white p-4 text-left shadow-sm ${technicianFilter === person.name ? 'border-[#263C7C] ring-2 ring-[#263C7C]/30' : 'border-white'}`}>
                <button type="button" className="w-full text-left" onClick={() => setTechnicianFilter(technicianFilter === person.name ? 'all' : person.name)}>
                  <p className="truncate text-base font-semibold text-[#263C7C]">{person.name}</p>
                  <p className="text-sm text-gray-600">{person.jobs} jobs · {person.open} open</p>
                  <p className="text-sm">Client paid {money.format(person.clientPaid)}</p>
                  <p className="text-sm">Their 40% {money.format(person.share)} · shop keeps {money.format(Math.max(0, person.clientPaid - person.share))}</p>
                  <p className="text-sm font-semibold text-[#1d6b45]">Send {money.format(person.due)}</p>
                </button>
                <Button className="mt-3 h-11 w-full bg-[#263C7C] hover:bg-[#1d2f63]" disabled={person.due <= 0 || clearingId === person.id} onClick={() => void clearPayment(person.id, person.name, person.due)}>
                  {clearingId === person.id ? 'Clearing...' : person.due <= 0 ? 'Nothing to send' : `Clear ${money.format(person.due)}`}
                </Button>
              </div>
            ))}
          </div>}
          {section === 'payments' && <Card>
            <CardHeader className="px-4">
              <CardTitle>Payments sent</CardTitle>
              <CardDescription>Each clear stays here with the Kenya date and time.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 px-3 sm:px-6">
              {payouts.length === 0 ? <p className="text-sm text-gray-500">No payments cleared yet.</p> : payouts.map((payout) => (
                <div key={payout.id} className="rounded-md border p-3 text-sm">
                  <p className="font-semibold">{payout.technicianName} · {money.format(payout.amount)}</p>
                  <p className="text-gray-600">{payout.clearedAtLabel} · sent by {payout.clearedByName || 'Superadmin'}</p>
                  <p className="break-words text-gray-500">{payout.jobs.map((job) => `${job.repairNumber} ${money.format(job.shareCleared)}`).join(' · ')}</p>
                </div>
              ))}
            </CardContent>
          </Card>}
          {section === 'jobs' && <Card>
            <CardHeader className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>All repair jobs</CardTitle>
                <CardDescription>Tap a card for parts, payments, and actions. Times are Kenya time.</CardDescription>
              </div>
              {layoutToggle}
            </CardHeader>
            <CardContent className="space-y-3 px-3 sm:px-6">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Input className="h-12 text-base" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search item, customer, job" />
                <select className={fieldClass} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="all">All statuses</option>
                  {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                </select>
                <select className={fieldClass} value={technicianFilter} onChange={(event) => setTechnicianFilter(event.target.value)}>
                  <option value="all">All technicians</option>
                  {technicians.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </div>
              {jobList}
            </CardContent>
          </Card>}
        </div>
      </div>
    )
  }

  return (
    <div className="-mx-4 -my-4 min-h-screen space-y-3 overflow-x-hidden bg-[#F0F2FE] px-3 py-3 pb-20 sm:-mx-6 sm:-my-6 sm:space-y-4 sm:px-6 sm:py-6 lg:-mx-8 lg:-my-8">
      {infoPanel}
      {editModal}
      <div className="rounded-2xl bg-gradient-to-br from-[#263C7C] to-[#1FC77A] p-4 text-white shadow-lg">
        <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
            <Wrench className="h-7 w-7 shrink-0" />
            My repairs
          </h1>
          <p className="mt-1 text-sm text-white/85">Your jobs only. Open New repair when a customer brings an item.</p>
        </div>
        <Button variant="outline" className="h-12 shrink-0 border-white/40 bg-white/15 text-white hover:bg-white/25" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
        </div>
      </div>

      {workNav}
      {error && <Alert className="border-red-200 bg-red-50"><AlertDescription className="text-red-700">{error}</AlertDescription></Alert>}
      {notice && <Alert className="border-emerald-200 bg-emerald-50"><AlertDescription className="text-emerald-700">{notice}</AlertDescription></Alert>}

      {section === 'jobs' && <div className="grid grid-cols-2 gap-2">
        <Card className="rounded-2xl border-0 shadow-sm"><CardContent className="p-3"><p className="text-xs text-[#8B99B9]">My jobs</p><p className="text-2xl font-bold text-[#263C7C]">{visible.length}</p></CardContent></Card>
        <Card className="rounded-2xl border-0 shadow-sm"><CardContent className="p-3"><p className="text-xs text-[#8B99B9]">Still open</p><p className="text-2xl font-bold text-[#263C7C]">{totals.open}</p></CardContent></Card>
      </div>}

      {section === 'payments' && <Card className="rounded-2xl border-0 bg-white shadow-sm">
        <CardContent className="space-y-1 border-l-4 border-[#1FC77A] p-4">
          <p className="text-sm font-semibold text-[#263C7C]">Money Omotech should send you</p>
          <p className="text-3xl font-bold text-[#1d6b45]">{money.format(myPay.due)}</p>
          <p className="text-sm text-[#4b5568]">40% of labour the client has paid. Parts are not included. Already sent {money.format(myPay.sent)} of {money.format(myPay.share)}.</p>
          {payouts.length > 0 && (
            <div className="space-y-1 pt-2">
              {payouts.map((payout) => (
                <p key={payout.id} className="text-sm text-emerald-950">{payout.clearedAtLabel}: {money.format(payout.amount)} sent</p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>}

      {section === 'new' && !editingId && repairForm}

      {section === 'jobs' && <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-semibold text-[#263C7C]">Your repairs</p>
          {layoutToggle}
        </div>
        <Input className="h-12 text-base" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your jobs" />
        <select className={fieldClass} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">All statuses</option>
          {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
        </select>
        {jobList}
      </div>}
    </div>
  )
}
