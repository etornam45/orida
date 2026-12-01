import { useMutation } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { applyRider, errorText } from '@/lib/api'
import { useRiderDraft } from '@/lib/live'
import { Button, ListRow, Screen, Stack, TextField } from '@/ui'

export default function RiderVehicle() {
  const draft = useRiderDraft()
  const [plate, setPlate] = useState(draft.plateNo)
  const [model, setModel] = useState(draft.makeModel)
  const [color, setColor] = useState(draft.color)
  const [box, setBox] = useState(draft.hasBox)
  const [error, setError] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: () =>
      applyRider({
        fullName: draft.fullName,
        vehicle: {
          plateNo: plate.trim(),
          makeModel: model.trim() || null,
          color: color.trim() || null,
          hasBox: box,
        },
      }),
    onSuccess: () => {
      draft.setVehicle({
        plateNo: plate.trim(),
        makeModel: model.trim(),
        color: color.trim(),
        hasBox: box,
      })
      router.push('/become-rider/documents')
    },
    onError: (cause) => setError(errorText(cause)),
  })

  return (
    <Screen
      title="Vehicle"
      back
      footer={
        <Button
          label="Apply"
          onPress={() => mutation.mutate()}
          disabled={
            plate.trim().length < 1 || draft.fullName.trim().length < 2 || mutation.isPending
          }
        />
      }
    >
      <Stack space={24}>
        <TextField value={plate} onChangeText={setPlate} placeholder="Plate" error={error} />
        <TextField value={model} onChangeText={setModel} placeholder="Make" />
        <TextField value={color} onChangeText={setColor} placeholder="Color" />
        <ListRow
          icon={box ? 'check' : 'package'}
          label="Box"
          onPress={() => setBox((value) => !value)}
        />
      </Stack>
    </Screen>
  )
}
