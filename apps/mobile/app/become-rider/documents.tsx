import { DOC_TYPES, type DocType } from '@orida/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { addDocument, errorText, listDocuments, uploadImage } from '@/lib/api'
import { getPhoto } from '@/lib/photo'
import { queryKeys } from '@/lib/query'
import { documents as documentsArt } from '@/ui/illustrations'
import { Button, FormArt, ListRow, Screen, Stack, Steps, Text } from '@/ui'

const STEPS = ['Name', 'Bike', 'Documents'] as const

const labels: Record<DocType, { title: string; detail: string }> = {
  ghana_card: { title: 'Ghana card', detail: 'Name readable' },
  drivers_license: { title: 'Licence', detail: 'Still valid' },
  bike_registration: { title: 'Registration', detail: 'For this bike' },
  insurance: { title: 'Insurance', detail: 'Still in date' },
  selfie: { title: 'Selfie', detail: 'Your face' },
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
      title="Become a rider"
      back
      footer={
        <Button
          label="Submit"
          onPress={() => router.replace('/become-rider/pending')}
          disabled={!ready}
        />
      }
    >
      <Stack space={32}>
        <FormArt xml={documentsArt} height={168} />
        <Steps steps={STEPS} current={2} />
        <Text variant="title">Photos for review</Text>
        <Stack space={8}>
        {DOC_TYPES.map((type) => {
          const saved = documents.data?.some((document) => document.type === type)
          return (
            <ListRow
              key={type}
              icon={type === 'selfie' ? 'camera' : 'idCard'}
              label={labels[type].title}
              detail={labels[type].detail}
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
      </Stack>
    </Screen>
  )
}
