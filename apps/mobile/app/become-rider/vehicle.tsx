import { useMutation } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { applyRider, errorText } from '@/lib/api'
import { useRiderDraft } from '@/lib/live'
import { bike } from '@/ui/illustrations'
import { Button, FormArt, Option, Screen, Stack, Steps, Text, TextField } from '@/ui'

const STEPS = ['Name', 'Bike', 'Documents'] as const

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
      title="Become a rider"
      back
      footer={
        <Button
          label="Continue"
          onPress={() => mutation.mutate()}
          disabled={
            plate.trim().length < 1 || draft.fullName.trim().length < 2 || mutation.isPending
          }
        />
      }
    >
      <Stack space={32}>
        <FormArt xml={bike} height={168} />
        <Steps steps={STEPS} current={1} />
        <Text variant="title">Your bike</Text>
        <TextField
          label="Number plate"
          value={plate}
          onChangeText={setPlate}
          autoCapitalize="characters"
          placeholder="GT 1234-26"
          error={error}
        />
        <TextField
          label="Make and model"
          value={model}
          onChangeText={setModel}
          placeholder="Honda Ace"
        />
        <TextField label="Colour" value={color} onChangeText={setColor} placeholder="Black" />
        <Stack space={8}>
          <Option
            label="I have a box"
            detail="Parcel rides in a box"
            selected={box}
            onPress={() => setBox(true)}
          />
          <Option
            label="No box"
            detail="Carried by hand or bag"
            selected={!box}
            onPress={() => setBox(false)}
          />
        </Stack>
      </Stack>
    </Screen>
  )
}
