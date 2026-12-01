import { useQuery } from '@tanstack/react-query'
import { fetchMe } from './api'
import { queryKeys } from './query'
import { useSession } from './session'

export function useMe() {
  const session = useSession((state) => state.session)
  return useQuery({
    queryKey: queryKeys.me,
    enabled: Boolean(session),
    queryFn: fetchMe,
  })
}
