import {
  MAX_TOPUP_PESEWAS,
  MIN_TOPUP_PESEWAS,
  MOMO_NETWORKS,
  type MomoNetwork,
} from '@orida/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { createTopup, errorText, fetchLedger, fetchTopup, fetchWallet, updateMe } from '@/lib/api'
import { formatGhsInput, localPhone, parseGhs } from '@/lib/format'
import { SwitchModeButton } from '@/lib/home-mode-switch'
import { queryKeys } from '@/lib/query'
import { readMomo, saveMomo } from '@/lib/session'
import { useMe } from '@/lib/use-data'
import { pay } from '@/ui/illustrations'
import {
  Button,
  FormArt,
  ListRow,
  Price,
  PriceSkeleton,
  RowListSkeleton,
  Screen,
  Stack,
  Text,
  TextField,
} from '@/ui'

const labels: Record<MomoNetwork, string> = { mtn: 'MTN', telecel: 'Telecel', at: 'AT' }

export default function WalletScreen() {
  const me = useMe()
  const client = useQueryClient()
  const wallet = useQuery({ queryKey: queryKeys.wallet, queryFn: fetchWallet })
  const ledger = useQuery({ queryKey: queryKeys.ledger, queryFn: fetchLedger })
  const [amount, setAmount] = useState('')
  const [network, setNetwork] = useState<MomoNetwork>(me.data?.momoNetwork ?? 'mtn')
  const [number, setNumber] = useState(localPhone(me.data?.phone))
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // The top-up the rider has approved on their phone and is still settling.
  const [pendingTopup, setPendingTopup] = useState<string | null>(null)

  const tracked = useQuery({
    queryKey: ['topup', pendingTopup],
    enabled: pendingTopup != null,
    queryFn: () => fetchTopup(pendingTopup ?? ''),
    // Mobile money approval can take a minute or more: keep checking until it settles.
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'succeeded' || status === 'failed' || status === 'expired' ? false : 3_000
    },
  })
  const settled = tracked.data

  useEffect(() => {
    if (!pendingTopup || !settled) return
    if (settled.status === 'succeeded') {
      setPendingTopup(null)
      setAmount('')
      setNotice(null)
      void client.invalidateQueries({ queryKey: queryKeys.wallet })
      void client.invalidateQueries({ queryKey: queryKeys.ledger })
    } else if (settled.status === 'failed' || settled.status === 'expired') {
      setPendingTopup(null)
      setNotice(null)
      setError(settled.failureReason ?? 'Top up failed')
    }
  }, [client, pendingTopup, settled])

  useEffect(() => {
    void readMomo().then((saved) => {
      if (!saved) return
      setNetwork(saved.network)
      setNumber(saved.number)
    })
  }, [])

  useEffect(() => {
    if (me.data?.momoNetwork) setNetwork(me.data.momoNetwork)
    if (!number && me.data?.phone) setNumber(localPhone(me.data.phone))
  }, [me.data?.momoNetwork, me.data?.phone, number])

  const topup = useMutation({
    mutationFn: async () => {
      const pesewas = parseGhs(amount)
      if (pesewas == null || pesewas < MIN_TOPUP_PESEWAS || pesewas > MAX_TOPUP_PESEWAS) {
        throw new Error(
          `Amount ${formatGhsInput(MIN_TOPUP_PESEWAS)}–${formatGhsInput(MAX_TOPUP_PESEWAS)}`,
        )
      }
      if (!/^0[2-5]\d{8}$/.test(number)) throw new Error('MoMo number')
      await saveMomo({ network, number })
      let networkSaved = true
      await updateMe({ momoNetwork: network }).catch(() => {
        networkSaved = false
      })
      const result = await createTopup({
        amount: pesewas,
        network,
        momoNumber: number,
        idempotencyKey: crypto.randomUUID(),
      })
      if (result.status === 'failed') throw new Error(result.reason ?? 'Top up failed')
      return { topupId: result.topupId, networkSaved }
    },
    onSuccess: ({ topupId, networkSaved }) => {
      setNotice(
        networkSaved
          ? 'Approve the payment on your phone. Your balance updates once it is confirmed.'
          : "Approve the payment on your phone. We couldn't save your network choice, so you may need to pick it again next time.",
      )
      setPendingTopup(topupId)
    },
    onError: (cause) => setError(errorText(cause)),
  })
  const waiting = pendingTopup != null

  return (
    <Screen
      tab
      title="Wallet"
      footer={
        <Button
          label={waiting ? 'Waiting for approval' : 'Top up'}
          onPress={() => {
            setError(null)
            setNotice(null)
            topup.mutate()
          }}
          disabled={topup.isPending || waiting}
        />
      }
    >
      <Stack space={24}>
        <SwitchModeButton to="send" />
        {wallet.data ? (
          <Price pesewas={wallet.data.balance} display />
        ) : wallet.isError ? (
          <Stack space={8}>
            <Text variant="caption" tone="danger">
              Couldn't load your balance
            </Text>
            <Button label="Try again" variant="secondary" onPress={() => void wallet.refetch()} />
          </Stack>
        ) : (
          <PriceSkeleton />
        )}
        <FormArt xml={pay} />
        {notice ? (
          <Text variant="caption" tone="muted">
            {notice}
          </Text>
        ) : null}
        <TextField
          label="Amount"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="20.00"
          error={error}
        />
        <Text variant="caption" tone="muted" style={{ fontWeight: '500' }}>
          Network
        </Text>
        {MOMO_NETWORKS.map((option) => (
          <ListRow
            key={option}
            icon={network === option ? 'check' : 'wallet'}
            label={labels[option]}
            onPress={() => setNetwork(option)}
          />
        ))}
        <TextField
          label="MoMo number"
          value={number}
          onChangeText={setNumber}
          keyboardType="phone-pad"
          placeholder="024 000 0000"
        />
        {ledger.isError && !ledger.data ? (
          <Stack space={8}>
            <Text variant="caption" tone="danger">
              Couldn't load your history
            </Text>
            <Button label="Try again" variant="secondary" onPress={() => void ledger.refetch()} />
          </Stack>
        ) : ledger.isLoading && !ledger.data ? (
          <RowListSkeleton />
        ) : (
          (ledger.data ?? []).map((entry) => (
            <ListRow
              key={entry.id}
              icon="receipt"
              label={entry.type.replaceAll('_', ' ')}
              value={formatGhsInput(entry.amount)}
            />
          ))
        )}
      </Stack>
    </Screen>
  )
}
