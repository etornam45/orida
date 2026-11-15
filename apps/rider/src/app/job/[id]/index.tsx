import { Redirect, useLocalSearchParams } from 'expo-router'

export default function JobSmartRouter() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <Redirect href={`/job/${id}/navigate`} />
}
