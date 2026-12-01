import type { OrderStatus } from '@orida/shared'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { listOrders } from '@/lib/api'
import { formatDistance, timeAgo } from '@/lib/format'
import { orderStatus } from '@/lib/order-status'
import { queryKeys } from '@/lib/query'
import type { OrderSummary } from '@/lib/types'
import { Button, EmptyState, OrderCard, Screen, Stack, Text } from '@/ui'

// A job is active while the rider still has something to do for it.
function isActiveJob(status: OrderStatus): boolean {
  return status === 'confirmed' || status === 'in_transit'
}

export default function JobsScreen() {
  const jobs = useQuery({
    queryKey: queryKeys.orders('jobs'),
    queryFn: () => listOrders({ scope: 'jobs', limit: 30 }),
    refetchInterval: 15_000,
  })
  const all = jobs.data ?? []
  const active = all.filter((job) => isActiveJob(job.status))
  const past = all.filter((job) => !isActiveJob(job.status))

  return (
    <Screen
      title="Jobs"
      tab
      refresh={{ refreshing: jobs.isRefetching, onRefresh: () => void jobs.refetch() }}
    >
      {jobs.isLoading ? (
        <Text variant="body" tone="muted" align="center">
          Loading jobs
        </Text>
      ) : jobs.isError ? (
        <EmptyState
          icon="bike"
          label="Couldn't load your jobs"
          action={
            <Button label="Try again" variant="secondary" onPress={() => void jobs.refetch()} />
          }
        />
      ) : all.length === 0 ? (
        <EmptyState
          icon="bike"
          label="No jobs yet. Accept a request and it will show up here."
          action={<Button label="See requests" onPress={() => router.navigate('/(ride)')} />}
        />
      ) : (
        <Stack space={24}>
          {active.length > 0 ? <Section title="In progress" jobs={active} /> : null}
          {past.length > 0 ? <Section title="Completed" jobs={past} /> : null}
        </Stack>
      )}
    </Screen>
  )
}

function Section({ title, jobs }: { title: string; jobs: OrderSummary[] }) {
  return (
    <Stack space={8}>
      <Text variant="caption" tone="muted" style={{ fontWeight: '500', letterSpacing: 0.6 }}>
        {title.toUpperCase()}
      </Text>
      {jobs.map((job) => (
        <OrderCard
          key={job.id}
          status={statusFor(job)}
          placed={timeAgo(job.createdAt)}
          from={job.pickupText}
          to={job.dropoffText}
          price={job.price.agreed ?? job.price.proposed}
          detail={formatDistance(job.distanceM)}
          onPress={isActiveJob(job.status) ? () => openJob(job) : undefined}
        />
      ))}
    </Stack>
  )
}

// What the rider needs to do next, instead of the customer-facing label.
function statusFor(job: OrderSummary) {
  const base = orderStatus(job.status)
  if (job.status === 'confirmed') return { ...base, label: 'Go to pickup' }
  if (job.status === 'in_transit') return { ...base, label: 'Deliver' }
  return base
}

// Every active job opens its details page, which has the next step for its stage.
function openJob(job: OrderSummary) {
  router.push({ pathname: '/job/[id]', params: { id: job.id } })
}
