"use client"

import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Camera, Loader2, Plus, Printer, RefreshCw, Trash2, Wrench } from 'lucide-react'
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
  const [form, setForm] = useState({
    item: '',
    repairType: 'Screen replacement',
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
        problem: '',
        workDone: '',
        customerName: '',
        customerPhone: '',
        price: '',
        amountPaid: '',
        notes: '',
      })
      onImage(null)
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

  return (
    <div className="container mx-auto p-3 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-2">
            <Wrench className="h-7 w-7 text-blue-700" />
            {isSuperAdmin ? 'Repair desk' : 'My repairs'}
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            {isSuperAdmin
              ? 'Every repair logged by the team, with who did it and the price asked.'
              : 'Log the device, the repair, the customer, and the price. Date and time are saved for you.'}
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <Alert className="border-red-200 bg-red-50">
          <AlertDescription className="text-red-700">{error}</AlertDescription>
        </Alert>
      )}
      {notice && (
        <Alert className="border-emerald-200 bg-emerald-50">
          <AlertDescription className="text-emerald-700">{notice}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">Jobs</p><p className="text-2xl font-bold">{visible.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">Still open</p><p className="text-2xl font-bold">{totals.open}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">Price asked</p><p className="text-xl font-bold">{money.format(totals.price)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">Still to collect</p><p className="text-xl font-bold">{money.format(totals.balance)}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Plus className="h-5 w-5" /> New repair</CardTitle>
          <CardDescription>Kenya date and time are recorded when you save. A photo is optional.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="item">What is being repaired</Label>
              <Input id="item" value={form.item} onChange={(event) => setForm({ ...form, item: event.target.value })} placeholder="HP laptop, Samsung A15, gas cooker" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="repairType">What repair is it?</Label>
              <select id="repairType" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.repairType} onChange={(event) => setForm({ ...form, repairType: event.target.value })}>
                {REPAIR_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="customerName">Customer</Label>
              <Input id="customerName" value={form.customerName} onChange={(event) => setForm({ ...form, customerName: event.target.value })} placeholder="Person bringing the item" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customerPhone">Phone</Label>
              <Input id="customerPhone" value={form.customerPhone} onChange={(event) => setForm({ ...form, customerPhone: event.target.value })} placeholder="07..." />
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">Price to be paid (Ksh)</Label>
              <Input id="price" inputMode="decimal" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="1500" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amountPaid">Paid now (optional)</Label>
              <Input id="amountPaid" inputMode="decimal" value={form.amountPaid} onChange={(event) => setForm({ ...form, amountPaid: event.target.value })} placeholder="0" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="problem">Fault reported</Label>
              <Textarea id="problem" value={form.problem} onChange={(event) => setForm({ ...form, problem: event.target.value })} placeholder="Screen cracked, will not charge, leaking gas..." />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="workDone">Work done</Label>
              <Textarea id="workDone" value={form.workDone} onChange={(event) => setForm({ ...form, workDone: event.target.value })} placeholder="Replaced battery, cleaned port, tested..." />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="notes">Notes</Label>
              <Input id="notes" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Password, spare part to order, pickup time" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="image">Photo (optional)</Label>
              <Input id="image" type="file" accept="image/*" onChange={(event) => onImage(event.target.files?.[0] || null)} />
              {imagePreview && (
                <img src={imagePreview} alt="Repair preview" className="h-24 w-24 rounded-md object-cover border" />
              )}
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={saving} className="w-full md:w-auto">
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Camera className="h-4 w-4 mr-2" />}
                Save repair
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{isSuperAdmin ? 'All repairs' : 'Your repairs'}</CardTitle>
          <CardDescription>Times are Kenya time.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search item, customer, or job number" />
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
            </select>
            {isSuperAdmin && (
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={technicianFilter} onChange={(event) => setTechnicianFilter(event.target.value)}>
                <option value="all">All technicians</option>
                {technicians.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            )}
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading repairs...</div>
          ) : visible.length === 0 ? (
            <p className="text-sm text-gray-500">No repairs yet.</p>
          ) : (
            <div className="space-y-3">
              {visible.map((repair) => (
                <div key={repair.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div>
                      <p className="font-semibold text-gray-900">{repair.item}</p>
                      <p className="text-sm text-gray-600">{repair.repairType} · {repair.repairNumber}</p>
                      <p className="text-sm text-gray-600">{repair.customerName}{repair.customerPhone ? ` · ${repair.customerPhone}` : ''}</p>
                      {isSuperAdmin && (
                        <p className="text-sm font-medium text-blue-800">Logged by {repair.technicianName}</p>
                      )}
                      <p className="text-xs text-gray-500">{repair.loggedAtLabel}</p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="font-bold">{money.format(repair.price)}</p>
                      <p className="text-xs text-gray-500">Paid {money.format(repair.amountPaid)} · left {money.format(repair.balance)}</p>
                      <div className="flex gap-2 mt-1 sm:justify-end">
                        <Badge variant="outline">{statusLabel(repair.status)}</Badge>
                        <Badge variant={repair.paymentStatus === 'paid' ? 'default' : 'secondary'}>{repair.paymentStatus}</Badge>
                      </div>
                    </div>
                  </div>
                  {repair.problem && <p className="text-sm"><span className="text-gray-500">Fault: </span>{repair.problem}</p>}
                  {repair.workDone && <p className="text-sm"><span className="text-gray-500">Work: </span>{repair.workDone}</p>}
                  {repair.notes && <p className="text-sm"><span className="text-gray-500">Notes: </span>{repair.notes}</p>}
                  {repair.imageUrl && (
                    <a href={repair.imageUrl} target="_blank" rel="noreferrer">
                      <img src={repair.imageUrl} alt="" className="h-28 w-28 rounded-md object-cover border" />
                    </a>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      className="flex h-10 rounded-md border border-input bg-background px-3 text-sm"
                      value={repair.status}
                      onChange={(event) => void updateRepair(repair, { status: event.target.value })}
                    >
                      {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                    </select>
                    <Input
                      className="sm:max-w-[160px]"
                      inputMode="decimal"
                      defaultValue={String(repair.amountPaid)}
                      key={`${repair.id}-${repair.amountPaid}`}
                      onBlur={(event) => {
                        const next = Number(event.target.value)
                        if (Number.isFinite(next) && next !== repair.amountPaid) {
                          void updateRepair(repair, { amountPaid: next })
                        }
                      }}
                      placeholder="Amount paid"
                    />
                    <Button variant="outline" onClick={() => printClaimTicket(repair)}>
                      <Printer className="h-4 w-4 mr-1" /> Print customer ticket
                    </Button>
                    {isSuperAdmin && (
                      <Button variant="outline" className="text-red-600" onClick={() => void removeRepair(repair)}>
                        <Trash2 className="h-4 w-4 mr-1" /> Delete
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
