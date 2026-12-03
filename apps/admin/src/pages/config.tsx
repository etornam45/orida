import { useState } from 'react'
import { EmptyState, Field, LoadError } from '@/components/common'
import { ConfigFields, compileForm, emptyForm, formFromValue } from '@/components/config-fields'
import { type DataColumn, DataTable, listQuery } from '@/components/data-table'
import { BracesIcon, PlusIcon } from '@/components/icons'
import { RecordSheet } from '@/components/record-sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { type ConfigRow, get, type ListPage, put } from '@/lib/api'
import { dateTime } from '@/lib/format'
import { useAction, useDialogTarget, useLoad } from '@/lib/hooks'

const columns: DataColumn<ConfigRow>[] = [
  {
    id: 'key',
    header: 'Key',
    sortValue: (row) => row.key,
    cell: (row) => <span className="font-mono text-caption">{row.key}</span>,
  },
  {
    id: 'updated',
    header: 'Updated',
    sortValue: (row) => row.updated_at,
    cell: (row) => <span className="text-muted-foreground">{dateTime(row.updated_at)}</span>,
  },
  {
    id: 'value',
    header: 'Value',
    desktop: true,
    sortValue: (row) => valueSummary(row.value),
    cell: (row) => (
      <span className="block max-w-64 truncate text-muted-foreground">
        {valueSummary(row.value)}
      </span>
    ),
  },
]

function valueSummary(value: unknown): string {
  if (Array.isArray(value)) return `${value.length} ${value.length === 1 ? 'item' : 'items'}`
  if (value && typeof value === 'object') return Object.keys(value).join(', ')
  if (value == null) return ''
  return String(value)
}

export function ConfigPage() {
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, error, loading, reload } = useLoad(
    () => get<ListPage<ConfigRow>>(`/admin/config?${listQuery(page, q)}`),
    `${page}:${q}`,
  )
  const action = useAction(reload)
  const sheet = useDialogTarget<ConfigRow>()
  const [creating, setCreating] = useState(false)
  const [draftId, setDraftId] = useState(0)
  const editing = sheet.target

  return (
    <>
      {error ? <LoadError message={error} onRetry={() => void reload()} /> : null}
      <DataTable
        rows={data?.rows ?? []}
        total={data?.total ?? 0}
        page={page}
        onPageChange={setPage}
        onQueryChange={(next) => {
          setQ(next)
          setPage(1)
        }}
        columns={columns}
        loading={loading}
        actions={
          <Button
            size="sm"
            onClick={() => {
              setCreating(true)
              setDraftId((value) => value + 1)
              sheet.show({ key: '', value: {}, updated_at: '' })
            }}
          >
            <PlusIcon />
            New key
          </Button>
        }
        rowKey={(row) => row.key}
        searchLabel="Search config"
        haystack={(row) => row.key}
        onRow={(row) => {
          setCreating(false)
          sheet.show(row)
        }}
        empty={
          <EmptyState icon={BracesIcon} title="No config keys">
            Every setting is on its default. Add a key to override one.
          </EmptyState>
        }
      />
      {editing ? (
        <ConfigSheet
          key={`${creating ? `new-${draftId}` : editing.key}:${editing.updated_at}`}
          open={sheet.open}
          onOpenChange={(next) => {
            sheet.setOpen(next)
            if (!next) setCreating(false)
          }}
          row={editing}
          creating={creating}
          busy={action.busy}
          onSave={(key, value) =>
            action.run(
              () => put(`/admin/config/${encodeURIComponent(key)}`, { value }),
              `${key} saved`,
            )
          }
          onSaved={() => sheet.close()}
        />
      ) : null}
    </>
  )
}

function ConfigSheet({
  open,
  onOpenChange,
  row,
  creating,
  busy,
  onSave,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  row: ConfigRow
  creating: boolean
  busy: boolean
  onSave: (key: string, value: unknown) => Promise<boolean>
  onSaved: () => void
}) {
  const [keyName, setKeyName] = useState(creating ? '' : row.key)
  const [node, setNode] = useState(() => (creating ? emptyForm() : formFromValue(row.value)))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const key = creating ? keyName.trim() : row.key

  async function save() {
    setFormError(null)
    if (!key) {
      setFormError('Enter a key name')
      return
    }
    const compiled = compileForm(node)
    const shape = shapeErrors(key, compiled.value)
    const { _form, ...fieldErrors } = shape
    const nextErrors = { ...compiled.errors, ...fieldErrors }
    setErrors(nextErrors)
    if (_form) setFormError(_form)
    if (Object.keys(nextErrors).length > 0 || _form) return
    if (key === 'fees' && Array.isArray(compiled.value) && compiled.value.length === 0) {
      setFormError('Add at least one tier')
      return
    }
    if (await onSave(key, compiled.value)) onSaved()
  }

  return (
    <RecordSheet
      open={open}
      onOpenChange={onOpenChange}
      title={creating ? 'New config key' : row.key}
      description={
        creating
          ? 'Takes effect for new requests right away.'
          : `Updated ${dateTime(row.updated_at)}. Takes effect for new requests right away.`
      }
      footer={
        <Button disabled={busy} onClick={() => void save()}>
          Save
        </Button>
      }
    >
      <div className="flex flex-col gap-4 py-5">
        {creating ? (
          <Field
            id="config-key"
            label="Key"
            hint="Use pricing for the fare settings."
            error={!key ? formError : null}
          >
            <Input
              id="config-key"
              className="font-mono"
              value={keyName}
              maxLength={64}
              placeholder="pricing"
              onChange={(event) => setKeyName(event.target.value)}
            />
          </Field>
        ) : null}
        <ConfigFields
          node={node}
          onChange={setNode}
          errors={errors}
          listNoun={key === 'fees' ? 'Tier' : 'Item'}
        />
        {formError && key ? <p className="text-caption text-destructive">{formError}</p> : null}
      </div>
    </RecordSheet>
  )
}

function shapeErrors(key: string, value: unknown): Record<string, string> {
  if (key !== 'pricing' || !value || typeof value !== 'object' || Array.isArray(value)) return {}
  const record = value as Record<string, unknown>
  const errors: Record<string, string> = {}
  const missing = (['base', 'perKm', 'minFactor', 'maxFactor'] as const).filter(
    (field) => !(field in record),
  )
  if (missing.length > 0) {
    errors._form = 'Pricing needs a base fare, a per kilometre fare, and both factors.'
  }
  const minFactor = record.minFactor
  const maxFactor = record.maxFactor
  if (
    typeof minFactor === 'number' &&
    typeof maxFactor === 'number' &&
    (!(minFactor > 0) || !(maxFactor > 0) || minFactor > maxFactor)
  ) {
    errors.minFactor = 'Min factor must be greater than 0 and no higher than max factor'
  }
  return errors
}
