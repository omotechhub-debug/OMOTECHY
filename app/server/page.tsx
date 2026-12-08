"use client"

import { useEffect, useState } from 'react'
import { AuthProvider, useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'

type Features = { omotechAi: boolean; repairs: boolean }

export default function ServerPage() {
  return (
    <AuthProvider>
      <ServerControls />
    </AuthProvider>
  )
}

function ServerControls() {
  const { token, user, isLoading } = useAuth()
  const [features, setFeatures] = useState<Features>({ omotechAi: true, repairs: true })
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    void fetch('/api/server').then((response) => response.json()).then((data) => {
      if (data.features) setFeatures(data.features)
    }).catch(() => setError('Could not load server switches'))
  }, [])

  const update = async (patch: Partial<Features>) => {
    if (!token) return
    setSaving(Object.keys(patch)[0] || 'save')
    setError('')
    try {
      const response = await fetch('/api/server', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(patch),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not save')
      setFeatures(data.features)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setSaving('')
    }
  }

  if (isLoading) {
    return <main className="grid min-h-screen place-items-center bg-[#F0F2FE] text-[#263C7C]">Loading...</main>
  }

  if (!user || user.role !== 'superadmin') {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F0F2FE] px-4 text-center text-[#263C7C]">
        <p className="text-lg font-semibold">Only a superadmin can open the server page.</p>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#F0F2FE] px-4 py-8">
      <div className="mx-auto max-w-xl space-y-4">
        <div className="rounded-2xl bg-gradient-to-br from-[#263C7C] to-[#1FC77A] p-6 text-white">
          <p className="text-xs uppercase tracking-[0.18em] text-white/70">Server</p>
          <h1 className="text-3xl font-bold">Feature switches</h1>
          <p className="mt-1 text-sm text-white/85">Turn a page off and it stops working for everyone.</p>
        </div>
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <section className="flex items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <div>
            <h2 className="font-semibold text-[#263C7C]">OMOTECH AI</h2>
            <p className="text-sm text-[#8B99B9]">Off shows “Pay to activate” and the assistant stops.</p>
          </div>
          <Switch checked={features.omotechAi} disabled={saving === 'omotechAi'} onCheckedChange={(checked) => void update({ omotechAi: checked })} />
        </section>
        <section className="flex items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <div>
            <h2 className="font-semibold text-[#263C7C]">Repairs</h2>
            <p className="text-sm text-[#8B99B9]">Off shows “Please pay to access the functions” and the repair desk stops.</p>
          </div>
          <Switch checked={features.repairs} disabled={saving === 'repairs'} onCheckedChange={(checked) => void update({ repairs: checked })} />
        </section>
        <Button variant="outline" className="border-[#263C7C]/20 text-[#263C7C]" onClick={() => { window.location.href = '/admin' }}>
          Back to admin
        </Button>
      </div>
    </main>
  )
}
