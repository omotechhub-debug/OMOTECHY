"use client"

import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Camera, ChevronDown, Loader2, Plus, Printer, RefreshCw, Trash2, Wrench } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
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

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function printClaimTicket(repair: Repair) {
  const printWindow = window.open('', '_blank', 'noopener,noreferrer,width=420,height=720')
  if (!printWindow) {
    window.alert('Allow pop-ups to print the customer ticket.')
    return
  }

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
        .page { max-width: 720px; margin: 0 auto; padding: 16px; }
        .stamp { display: inline-block; border: 3px solid #5b21b6; color: #5b21b6; padding: 8px 16px 10px; text-align: center; min-width: 280px; }
        .stamp .name { font-size: 16px; font-weight: 800; letter-spacing: 0.04em; }
        .stamp .tel { margin-top: 4px; font-weight: 700; }
        .stamp .date { margin-top: 8px; text-align: left; font-weight: 700; }
        h2 { font-size: 16px; margin: 14px 0 4px; }
        .jobno { font-size: 20px; font-weight: 800; }
        .row { display: flex; justify-content: space-between; gap: 12px; border-bottom: 1px solid #ddd; padding: 6px 0; font-size: 14px; }
        .row strong { text-align: right; }
        .terms { font-size: 11px; line-height: 1.45; margin-top: 14px; }
        .terms h3 { font-size: 13px; margin: 0 0 6px; }
        .terms p { margin: 0 0 8px; }
        .sign { margin-top: 18px; display: flex; justify-content: space-between; gap: 24px; }
        .line { border-bottom: 1px solid #111; min-width: 180px; height: 28px; }
        @media print { .page { max-width: none; } }
      </style>
    </head>
    <body>
      <div class="page">
        <div class="stamp">
          <div class="name">OMOTECH-HUB COMPUTERS</div>
          <div class="tel">Tel: 0740 802 704</div>
          <div class="date">Date: ${escapeHtml(repair.loggedAtDate || repair.loggedAtLabel)}</div>
        </div>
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
      </div>
    </body>
    </html>`

  printWindow.document.write(html)
  printWindow.document.close()
  printWindow.focus()
  setTimeout(() => {
    printWindow.print()
    printWindow.close()
  }, 300)
}

export default function RepairsPage() {
  const { token, user } = useAuth()
  const isSuperAdmin = user?.role === 'superadmin'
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
    void load()
  }, [token])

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
      if (image) body.append('image', image)
      const response = await fetch('/api/repairs', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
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
      setFormOpen(false)
      setNotice(`Saved ${data.repair.repairNumber}. Print the ticket for ${data.repair.customerName}.`)
      printClaimTicket(data.repair)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the repair')
    } finally {
      setSaving(false)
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

  const fieldClass = 'flex h-12 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base'

  const repairForm = (
    <Card className="overflow-hidden">
      <button type="button" className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left" onClick={() => setFormOpen((open) => !open)}>
        <span>
          <span className="flex items-center gap-2 text-base font-semibold"><Plus className="h-5 w-5" /> New repair</span>
          <span className="mt-1 block text-sm text-gray-500">Date and time are saved automatically. A photo is optional.</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 transition ${formOpen ? 'rotate-180' : ''}`} />
      </button>
      {formOpen && (
        <CardContent className="border-t px-4 pb-4">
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
            <div className="space-y-2">
              <Label htmlFor="price">Price to be paid (Ksh)</Label>
              <Input id="price" className="h-12 text-base" inputMode="decimal" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="1500" required />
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
              <Button type="submit" disabled={saving} className="h-12 w-full text-base">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                Save repair
              </Button>
            </div>
          </form>
        </CardContent>
      )}
    </Card>
  )

  const jobCard = (repair: Repair) => (
    <div key={repair.id} className="min-w-0 space-y-3 rounded-lg border p-3 sm:p-4">
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="break-words font-semibold text-gray-900">{repair.item}</p>
          <p className="break-words text-sm text-gray-600">{repair.repairType} · {repair.repairNumber}</p>
          <p className="break-words text-sm text-gray-600">{repair.customerName}{repair.customerPhone ? ` · ${repair.customerPhone}` : ''}</p>
          {isSuperAdmin && <p className="text-sm font-medium text-blue-800">Logged by {repair.technicianName}</p>}
          <p className="text-sm text-emerald-800">40% to send {money.format(repair.technicianDue || 0)} of {money.format(repair.technicianShare || 0)}</p>
          <p className="text-xs text-gray-500">{repair.loggedAtLabel}</p>
        </div>
        <div className="min-w-0 sm:text-right">
          <p className="font-bold">{money.format(repair.price)}</p>
          <p className="text-xs text-gray-500">Paid {money.format(repair.amountPaid)} · left {money.format(repair.balance)}</p>
          <div className="mt-1 flex flex-wrap gap-2 sm:justify-end">
            <Badge variant="outline">{statusLabel(repair.status)}</Badge>
            <Badge variant={repair.paymentStatus === 'paid' ? 'default' : 'secondary'}>{repair.paymentStatus}</Badge>
          </div>
        </div>
      </div>
      {repair.problem && <p className="break-words text-sm"><span className="text-gray-500">Fault: </span>{repair.problem}</p>}
      {repair.workDone && <p className="break-words text-sm"><span className="text-gray-500">Work: </span>{repair.workDone}</p>}
      {repair.notes && <p className="break-words text-sm"><span className="text-gray-500">Notes: </span>{repair.notes}</p>}
      {repair.imageUrl && (
        <a href={repair.imageUrl} target="_blank" rel="noreferrer">
          <img src={repair.imageUrl} alt="" className="h-24 w-24 rounded-md object-cover border" />
        </a>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <select className={fieldClass} value={repair.status} onChange={(event) => void updateRepair(repair, { status: event.target.value })}>
          {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
        </select>
        <Input
          className="h-12 text-base"
          inputMode="decimal"
          defaultValue={String(repair.amountPaid)}
          key={`${repair.id}-${repair.amountPaid}`}
          onBlur={(event) => {
            const next = Number(event.target.value)
            if (Number.isFinite(next) && next !== repair.amountPaid) void updateRepair(repair, { amountPaid: next })
          }}
          placeholder="Amount paid"
        />
        <Button variant="outline" className="h-12 w-full sm:col-span-2" onClick={() => printClaimTicket(repair)}>
          <Printer className="mr-1 h-4 w-4" /> Print customer ticket
        </Button>
        {isSuperAdmin && (
          <Button variant="outline" className="h-12 w-full text-red-600 sm:col-span-2" onClick={() => void removeRepair(repair)}>
            <Trash2 className="mr-1 h-4 w-4" /> Delete
          </Button>
        )}
      </div>
    </div>
  )

  if (isSuperAdmin) {
    return (
      <div className="min-h-screen overflow-x-hidden bg-slate-100">
        <div className="bg-slate-950 px-4 py-5 text-white sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-slate-400">Superadmin</p>
              <h1 className="text-2xl font-bold">Repair oversight</h1>
              <p className="text-sm text-slate-300">Who logged each job, the price they asked, and what is still unpaid.</p>
            </div>
            <Button variant="secondary" className="h-12 w-full sm:w-auto" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
          </div>
        </div>
        <div className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-6">
          {error && <Alert className="border-red-200 bg-red-50"><AlertDescription className="text-red-700">{error}</AlertDescription></Alert>}
          {notice && <Alert className="border-emerald-200 bg-emerald-50"><AlertDescription className="text-emerald-700">{notice}</AlertDescription></Alert>}
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
            <Card><CardContent className="p-3 sm:p-4"><p className="text-xs text-gray-500">Jobs</p><p className="text-xl font-bold sm:text-2xl">{visible.length}</p></CardContent></Card>
            <Card><CardContent className="p-3 sm:p-4"><p className="text-xs text-gray-500">Still open</p><p className="text-xl font-bold sm:text-2xl">{totals.open}</p></CardContent></Card>
            <Card><CardContent className="p-3 sm:p-4"><p className="text-xs text-gray-500">Price asked</p><p className="break-words text-lg font-bold sm:text-xl">{money.format(totals.price)}</p></CardContent></Card>
            <Card><CardContent className="p-3 sm:p-4"><p className="text-xs text-gray-500">Still to collect</p><p className="break-words text-lg font-bold sm:text-xl">{money.format(totals.balance)}</p></CardContent></Card>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {team.map((person) => (
              <div key={person.id} className={`rounded-lg border bg-white p-3 text-left ${technicianFilter === person.name ? 'border-slate-950 ring-2 ring-slate-950' : ''}`}>
                <button type="button" className="w-full text-left" onClick={() => setTechnicianFilter(technicianFilter === person.name ? 'all' : person.name)}>
                  <p className="truncate font-semibold">{person.name}</p>
                  <p className="text-sm text-gray-600">{person.jobs} jobs · {person.open} open</p>
                  <p className="text-sm">Client paid {money.format(person.clientPaid)}</p>
                  <p className="text-sm">Their 40% {money.format(person.share)} · shop keeps {money.format(Math.max(0, person.clientPaid - person.share))}</p>
                  <p className="text-sm font-semibold text-amber-800">Send {money.format(person.due)}</p>
                </button>
                <Button className="mt-2 h-11 w-full" disabled={person.due <= 0 || clearingId === person.id} onClick={() => void clearPayment(person.id, person.name, person.due)}>
                  {clearingId === person.id ? 'Clearing...' : person.due <= 0 ? 'Nothing to send' : `Clear ${money.format(person.due)}`}
                </Button>
              </div>
            ))}
          </div>
          <Card>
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
          </Card>
          <Card>
            <CardHeader className="px-4">
              <CardTitle>All repair jobs</CardTitle>
              <CardDescription>Tap a person above to see only their work. Times are Kenya time.</CardDescription>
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
              {loading ? <div className="flex items-center gap-2 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading repairs...</div> : visible.length === 0 ? <p className="text-sm text-gray-500">No repairs match.</p> : <div className="space-y-3">{visible.map(jobCard)}</div>}
            </CardContent>
          </Card>
          {repairForm}
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto min-h-screen max-w-3xl space-y-4 overflow-x-hidden bg-white px-3 py-4 pb-24 sm:px-6 sm:py-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <Wrench className="h-7 w-7 shrink-0 text-blue-700" />
            My repairs
          </h1>
          <p className="mt-1 text-sm text-gray-600">Your jobs only. Open New repair when a customer brings an item.</p>
        </div>
        <Button variant="outline" className="h-12 shrink-0" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {error && <Alert className="border-red-200 bg-red-50"><AlertDescription className="text-red-700">{error}</AlertDescription></Alert>}
      {notice && <Alert className="border-emerald-200 bg-emerald-50"><AlertDescription className="text-emerald-700">{notice}</AlertDescription></Alert>}

      <div className="grid grid-cols-2 gap-2">
        <Card><CardContent className="p-3"><p className="text-xs text-gray-500">My jobs</p><p className="text-2xl font-bold">{visible.length}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-xs text-gray-500">Still open</p><p className="text-2xl font-bold">{totals.open}</p></CardContent></Card>
      </div>

      <Card className="border-emerald-200 bg-emerald-50">
        <CardContent className="space-y-1 p-4">
          <p className="text-sm font-semibold text-emerald-950">Money Omotech should send you</p>
          <p className="text-3xl font-bold text-emerald-900">{money.format(myPay.due)}</p>
          <p className="text-sm text-emerald-900">You keep 40% of what the client has paid. Already sent {money.format(myPay.sent)} of {money.format(myPay.share)}.</p>
          {payouts.length > 0 && (
            <div className="space-y-1 pt-2">
              {payouts.map((payout) => (
                <p key={payout.id} className="text-sm text-emerald-950">{payout.clearedAtLabel}: {money.format(payout.amount)} sent</p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {repairForm}

      <div className="space-y-3">
        <Input className="h-12 text-base" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your jobs" />
        <select className={fieldClass} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">All statuses</option>
          {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
        </select>
        {loading ? (
          <div className="flex items-center gap-2 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading repairs...</div>
        ) : visible.length === 0 ? (
          <p className="text-sm text-gray-500">No repairs yet. Tap New repair to log one.</p>
        ) : (
          visible.map(jobCard)
        )}
      </div>
    </div>
  )
}
