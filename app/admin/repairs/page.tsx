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
  readyAtLabel: string
  collectedAtLabel: string
}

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

  const html = `<!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>Repair ticket ${escapeHtml(repair.repairNumber)}</title>
      <style>
        * { box-sizing: border-box; }
        body { margin: 0; font-family: Arial, sans-serif; color: #111; }
        .ticket { max-width: 360px; margin: 0 auto; padding: 16px; }
        .center { text-align: center; }
        h1 { font-size: 18px; margin: 0; letter-spacing: 0.04em; }
        h2 { font-size: 14px; margin: 6px 0 0; }
        .job { font-size: 26px; font-weight: 800; letter-spacing: 0.04em; margin: 12px 0 4px; }
        .bring { border: 2px solid #111; padding: 8px; font-weight: 700; margin: 12px 0; }
        .row { display: flex; justify-content: space-between; gap: 12px; border-bottom: 1px dashed #999; padding: 7px 0; font-size: 14px; }
        .row span { color: #333; }
        .row strong { text-align: right; }
        .balance { font-size: 18px; }
        .foot { margin-top: 14px; font-size: 12px; text-align: center; line-height: 1.45; }
        @media print { .ticket { max-width: none; } }
      </style>
    </head>
    <body>
      <div class="ticket">
        <div class="center">
          <h1>OMOTECH HUB COMPUTERS</h1>
          <h2>REPAIR CLAIM TICKET</h2>
          <div class="job">${escapeHtml(repair.repairNumber)}</div>
          <div>${escapeHtml(repair.loggedAtLabel)}</div>
        </div>
        <div class="bring center">Bring this ticket when you come to collect your item.</div>
        ${row('Customer', repair.customerName)}
        ${row('Phone', repair.customerPhone)}
        ${row('Item', repair.item)}
        ${row('Repair', repair.repairType)}
        ${row('Fault', repair.problem)}
        ${row('Price', money.format(repair.price))}
        ${row('Paid now', money.format(repair.amountPaid))}
        <div class="row balance"><span>Balance on collection</span><strong>${escapeHtml(money.format(repair.balance))}</strong></div>
        ${row('Received by', repair.technicianName)}
        <div class="foot">
          Collection is matched to this job number.<br />
          Without this ticket, collection may be delayed.<br /><br />
          Call / WhatsApp: 0740 802 704<br />
          Thank you for choosing Omotech Hub Computers.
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
    const groups = new Map<string, { name: string; jobs: number; open: number; price: number; balance: number }>()
    for (const repair of repairs) {
      const name = repair.technicianName || 'Unknown'
      const row = groups.get(name) || { name, jobs: 0, open: 0, price: 0, balance: 0 }
      row.jobs += 1
      row.price += repair.price
      row.balance += repair.balance
      if (repair.status !== 'collected' && repair.status !== 'cancelled') row.open += 1
      groups.set(name, row)
    }
    return [...groups.values()].sort((a, b) => b.jobs - a.jobs)
  }, [repairs])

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
              <button key={person.name} type="button" onClick={() => setTechnicianFilter(technicianFilter === person.name ? 'all' : person.name)} className={`rounded-lg border bg-white p-3 text-left ${technicianFilter === person.name ? 'border-slate-950 ring-2 ring-slate-950' : ''}`}>
                <p className="truncate font-semibold">{person.name}</p>
                <p className="text-sm text-gray-600">{person.jobs} jobs · {person.open} open</p>
                <p className="text-sm">Asked {money.format(person.price)}</p>
                <p className="text-sm text-amber-800">Owed {money.format(person.balance)}</p>
              </button>
            ))}
          </div>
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
