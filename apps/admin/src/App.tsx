import React, { useState } from 'react'

type Tab = 'riders' | 'wallets' | 'orders' | 'disputes' | 'config'

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('riders')
  const [selectedRider, setSelectedRider] = useState<any>(null)
  const [selectedWalletRider, setSelectedWalletRider] = useState<any>(null)
  const [cashAmount, setCashAmount] = useState('')
  const [topupReason, setTopupReason] = useState('')

  // Mock initial riders
  const [riders, setRiders] = useState([
    {
      id: 'rider-1',
      name: 'Yaw Mensah',
      phone: '+233241234567',
      status: 'pending',
      balance: 1200,
      creditLimit: 1000,
      documents: ['ghana_card.jpg', 'drivers_license.jpg', 'insurance.jpg'],
    },
    {
      id: 'rider-2',
      name: 'Kofi Owusu',
      phone: '+233501234567',
      status: 'approved',
      balance: -400,
      creditLimit: 1000,
      documents: ['ghana_card.jpg'],
    },
  ])

  const [orders, setOrders] = useState([
    {
      id: 'ord-8172',
      customer: 'Kwame A.',
      phone: '+233249876543',
      pickup: 'Kejetia Market, Adum',
      dropoff: 'KNUST Main Gate',
      status: 'confirmed',
      price: 2500,
      channel: 'admin',
    },
  ])

  const handleApproveRider = (id: string) => {
    setRiders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'approved' } : r)),
    )
    if (selectedRider?.id === id) {
      setSelectedRider((prev: any) => ({ ...prev, status: 'approved' }))
    }
  }

  const handleCashTopup = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedWalletRider || !cashAmount || !topupReason) return
    const pesewas = Math.round(parseFloat(cashAmount) * 100)
    setRiders((prev) =>
      prev.map((r) =>
        r.id === selectedWalletRider.id
          ? { ...r, balance: r.balance + pesewas }
          : r,
      ),
    )
    alert(`Top-up of GH₵ ${cashAmount} applied for ${selectedWalletRider.name}. Ledger updated.`)
    setSelectedWalletRider(null)
    setCashAmount('')
    setTopupReason('')
  }

  return (
    <div style={{ display: 'flex', height: '100vh' }}>
      {/* Sidebar Navigation */}
      <nav
        style={{
          width: 220,
          backgroundColor: '#0F172A',
          color: '#FFF',
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <h2 style={{ fontSize: 20, fontWeight: '800', marginBottom: 20 }}>Orida Admin</h2>
        <button
          onClick={() => setActiveTab('riders')}
          style={{
            padding: 10,
            borderRadius: 6,
            textAlign: 'left',
            background: activeTab === 'riders' ? '#54A6FF' : 'transparent',
            color: '#FFF',
            border: 'none',
          }}
        >
          Riders (A-01)
        </button>
        <button
          onClick={() => setActiveTab('wallets')}
          style={{
            padding: 10,
            borderRadius: 6,
            textAlign: 'left',
            background: activeTab === 'wallets' ? '#54A6FF' : 'transparent',
            color: '#FFF',
            border: 'none',
          }}
        >
          Rider Wallets (A-02)
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          style={{
            padding: 10,
            borderRadius: 6,
            textAlign: 'left',
            background: activeTab === 'orders' ? '#54A6FF' : 'transparent',
            color: '#FFF',
            border: 'none',
          }}
        >
          Orders & Phone Order (A-03)
        </button>
      </nav>

      {/* Main Content */}
      <main style={{ flex: 1, padding: 30, overflowY: 'auto' }}>
        {activeTab === 'riders' && (
          <div>
            <h1 style={{ fontSize: 24, marginBottom: 20 }}>Rider Verification & Management</h1>
            <table style={{ width: '100%', borderCollapse: 'collapse', background: '#FFF' }}>
              <thead>
                <tr style={{ background: '#F1F5F9', textAlign: 'left' }}>
                  <th style={{ padding: 12 }}>Name</th>
                  <th style={{ padding: 12 }}>Phone</th>
                  <th style={{ padding: 12 }}>Status</th>
                  <th style={{ padding: 12 }}>Balance</th>
                  <th style={{ padding: 12 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {riders.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: 12 }}>{r.name}</td>
                    <td style={{ padding: 12 }}>{r.phone}</td>
                    <td style={{ padding: 12 }}>
                      <span
                        style={{
                          padding: '4px 8px',
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 700,
                          background: r.status === 'approved' ? '#DCFCE7' : '#FEF3C7',
                          color: r.status === 'approved' ? '#15803D' : '#B45309',
                        }}
                      >
                        {r.status.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: 12 }}>GH₵ {(r.balance / 100).toFixed(2)}</td>
                    <td style={{ padding: 12 }}>
                      <button
                        onClick={() => setSelectedRider(r)}
                        style={{ padding: '6px 12px', borderRadius: 4, background: '#E2E8F0', border: 'none' }}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'wallets' && (
          <div>
            <h1 style={{ fontSize: 24, marginBottom: 20 }}>Rider Wallets & Cash Top-ups</h1>
            <table style={{ width: '100%', borderCollapse: 'collapse', background: '#FFF' }}>
              <thead>
                <tr style={{ background: '#F1F5F9', textAlign: 'left' }}>
                  <th style={{ padding: 12 }}>Rider</th>
                  <th style={{ padding: 12 }}>Current Balance</th>
                  <th style={{ padding: 12 }}>Credit Limit</th>
                  <th style={{ padding: 12 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {riders.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: 12 }}>{r.name}</td>
                    <td style={{ padding: 12, color: r.balance < 0 ? '#DC2626' : 'inherit' }}>
                      GH₵ {(r.balance / 100).toFixed(2)}
                    </td>
                    <td style={{ padding: 12 }}>GH₵ {(r.creditLimit / 100).toFixed(2)}</td>
                    <td style={{ padding: 12 }}>
                      <button
                        onClick={() => setSelectedWalletRider(r)}
                        style={{ padding: '6px 12px', borderRadius: 4, background: '#54A6FF', color: '#FFF', border: 'none' }}
                      >
                        Cash Top-up
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'orders' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
              <h1 style={{ fontSize: 24 }}>Orders & Admin Dispatch</h1>
              <button
                onClick={() => alert('Opening Phone Order Creation Modal')}
                style={{
                  padding: '10px 18px',
                  borderRadius: 6,
                  background: '#54A6FF',
                  color: '#FFF',
                  fontWeight: 700,
                  border: 'none',
                }}
              >
                + Create Phone Order
              </button>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', background: '#FFF' }}>
              <thead>
                <tr style={{ background: '#F1F5F9', textAlign: 'left' }}>
                  <th style={{ padding: 12 }}>ID</th>
                  <th style={{ padding: 12 }}>Customer</th>
                  <th style={{ padding: 12 }}>Route</th>
                  <th style={{ padding: 12 }}>Channel</th>
                  <th style={{ padding: 12 }}>Status</th>
                  <th style={{ padding: 12 }}>Price</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: 12 }}>{o.id}</td>
                    <td style={{ padding: 12 }}>{o.customer} ({o.phone})</td>
                    <td style={{ padding: 12 }}>{o.pickup} ➜ {o.dropoff}</td>
                    <td style={{ padding: 12 }}>
                      <span style={{ padding: '2px 6px', background: '#E0E7FF', color: '#4338CA', borderRadius: 4, fontSize: 12 }}>
                        {o.channel}
                      </span>
                    </td>
                    <td style={{ padding: 12 }}>{o.status}</td>
                    <td style={{ padding: 12 }}>GH₵ {(o.price / 100).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Right Drawer: Rider Detail */}
      {selectedRider && (
        <aside
          style={{
            width: 360,
            borderLeft: '1px solid #CBD5E1',
            background: '#FFF',
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <h3>Rider Details</h3>
            <button onClick={() => setSelectedRider(null)} style={{ border: 'none', background: 'none' }}>✕</button>
          </div>
          <p><strong>Name:</strong> {selectedRider.name}</p>
          <p><strong>Phone:</strong> {selectedRider.phone}</p>
          <p><strong>Status:</strong> {selectedRider.status}</p>
          <div>
            <strong>Documents:</strong>
            <ul>
              {selectedRider.documents.map((doc: string) => (
                <li key={doc}><a href="#">{doc}</a></li>
              ))}
            </ul>
          </div>
          {selectedRider.status !== 'approved' && (
            <button
              onClick={() => handleApproveRider(selectedRider.id)}
              style={{ padding: 12, background: '#54A6FF', color: '#FFF', borderRadius: 6, border: 'none', fontWeight: 700 }}
            >
              Approve Rider
            </button>
          )}
        </aside>
      )}

      {/* Right Drawer: Cash Top-up Modal */}
      {selectedWalletRider && (
        <aside
          style={{
            width: 360,
            borderLeft: '1px solid #CBD5E1',
            background: '#FFF',
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <h3>Cash Top-up: {selectedWalletRider.name}</h3>
            <button onClick={() => setSelectedWalletRider(null)} style={{ border: 'none', background: 'none' }}>✕</button>
          </div>
          <form onSubmit={handleCashTopup} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label>
              Amount in GH₵:
              <input
                type="number"
                step="0.5"
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                placeholder="e.g. 20"
                required
                style={{ width: '100%', padding: 8, marginTop: 4 }}
              />
            </label>
            <label>
              Mandatory Audit Reason:
              <input
                type="text"
                value={topupReason}
                onChange={(e) => setTopupReason(e.target.value)}
                placeholder="e.g. Cash handed over at Adum office"
                required
                style={{ width: '100%', padding: 8, marginTop: 4 }}
              />
            </label>
            <button
              type="submit"
              style={{ padding: 12, background: '#54A6FF', color: '#FFF', borderRadius: 6, border: 'none', fontWeight: 700 }}
            >
              Submit Top-up
            </button>
          </form>
        </aside>
      )}
    </div>
  )
}
