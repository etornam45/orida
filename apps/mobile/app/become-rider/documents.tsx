import { DOC_TYPES, type DocType } from '@orida/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { addDocument, errorText, listDocuments, uploadImage } from '@/lib/api'
import { getPhoto } from '@/lib/photo'
import { queryKeys } from '@/lib/query'
import { Button, ListRow, Screen, Stack, Text } from '@/ui'

const labels: Record<DocType, string> = {
  ghana_card: 'Ghana card',
  drivers_license: 'Licence',
  bike_registration: 'Registration',
  insurance: 'Insurance',
  selfie: 'Selfie',
}

export default function RiderDocuments() {
  const client = useQueryClient()
  const documents = useQuery({ queryKey: queryKeys.documents, queryFn: listDocuments })
  const [error, setError] = useState<string | null>(null)
  const upload = useMutation({
    mutationFn: async (type: DocType) => {
      const photo = await getPhoto()
      if (!photo) return
      const storageKey = await uploadImage('document', photo.uri, photo.contentType)
      await addDocument({ type, storageKey })
    },
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.documents }),
    onError: (cause) => setError(errorText(cause)),
  })
  const ready = DOC_TYPES.every((type) =>
    documents.data?.some((document) => document.type === type),
  )

  return (
    <Screen
      title="Documents"
      back
      footer={
        <Button
          label="Done"
          onPress={() => router.replace('/become-rider/pending')}
          disabled={!ready}
        />
      }
    >
      <Stack space={8}>
        {DOC_TYPES.map((type) => {
          const saved = documents.data?.some((document) => document.type === type)
          return (
            <ListRow
              key={type}
              icon={type === 'selfie' ? 'camera' : 'idCard'}
              label={labels[type]}
              value={saved ? 'Added' : 'Add'}
              onPress={() => upload.mutate(type)}
            />
          )
        })}
        {error ? (
          <Text variant="caption" tone="danger">
            {error}
          </Text>
        ) : null}
      </Stack>
    </Screen>
  )
}
