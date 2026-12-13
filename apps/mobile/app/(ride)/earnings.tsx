import { useQuery } from '@tanstack/react-query'
import { fetchEarnings } from '@/lib/api'
import { formatGhsInput } from '@/lib/format'
import { queryKeys } from '@/lib/query'
import {
  Button,
  EmptyState,
  ListRow,
  Price,
  PriceSkeleton,
  RowListSkeleton,
  Screen,
  Stack,
} from '@/ui'

export default function EarningsScreen() {
  const earnings = useQuery({ queryKey: queryKeys.earnings, queryFn: fetchEarnings })
  return (
    <Screen
      title="Earnings"
      refresh={{
        refreshing: earnings.isRefetching,
        onRefresh: () => void earnings.refetch(),
      }}
    >
      {earnings.isError && !earnings.data ? (
        <EmptyState
          art="error"
          label="Couldn't load your earnings"
          action={
            <Button label="Try again" variant="secondary" onPress={() => void earnings.refetch()} />
          }
        />
      ) : earnings.data ? (
        <Stack space={24}>
          <Price pesewas={earnings.data.cashCollected} display />
          <ListRow icon="receipt" label="Today" value={String(earnings.data.todayCount)} />
          <ListRow icon="receipt" label="Week" value={String(earnings.data.weekCount)} />
          <ListRow icon="check" label="Completed" value={String(earnings.data.completedCount)} />
          <ListRow icon="wallet" label="Fees" value={formatGhsInput(earnings.data.platformFees)} />
        </Stack>
      ) : (
        <Stack space={24}>
          <PriceSkeleton />
          <RowListSkeleton count={4} />
        </Stack>
      )}
    </Screen>
  )
}
