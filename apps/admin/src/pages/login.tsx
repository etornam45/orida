import { type FormEvent, useState } from 'react'
import { useAuth } from '@/auth'
import { OctagonXIcon, PhoneIcon } from '@/components/icons'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errorMessage, requestOtp, verifyOtp } from '@/lib/api'

export function LoginPage() {
  const { signIn } = useAuth()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (!sent) {
        await requestOtp(phone.trim())
        setSent(true)
      } else {
        signIn(await verifyOtp(phone.trim(), code.trim()))
      }
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-svh items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <form onSubmit={submit} className="contents">
          <CardHeader className="gap-3">
            <img
              src="/favicon.png"
              alt=""
              className="size-10 rounded-md"
              width={40}
              height={40}
            />
            <CardTitle className="text-display">
              Orida <span className="text-brand">Admin</span>
            </CardTitle>
            <CardDescription className="text-body">
              {sent
                ? `Enter the 6-digit code we texted to ${phone.trim()}.`
                : 'Sign in with your staff phone number.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {error ? (
              <Alert variant="destructive">
                <OctagonXIcon />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            <div className="flex flex-col gap-2">
              <Label htmlFor="phone">Phone number</Label>
              <div className="relative">
                <PhoneIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="024 123 4567"
                  className="pl-12"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  disabled={sent}
                  required
                />
              </div>
            </div>
            {sent ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="code">Code</Label>
                <Input
                  id="code"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  className="tracking-[0.4em]"
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
                  autoFocus
                  required
                />
              </div>
            ) : null}
          </CardContent>
          <CardFooter className="flex-col gap-2 border-t-0 bg-transparent pt-2">
            <Button type="submit" className="w-full" disabled={busy || (sent && code.length !== 6)}>
              {sent ? 'Verify' : 'Send code'}
            </Button>
            {sent ? (
              <Button
                type="button"
                variant="quiet"
                className="w-full"
                onClick={() => {
                  setSent(false)
                  setCode('')
                  setError(null)
                }}
              >
                Use a different number
              </Button>
            ) : null}
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
