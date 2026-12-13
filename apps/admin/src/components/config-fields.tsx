import { useId, useState } from 'react'
import { Field } from '@/components/common'
import { PlusIcon, XIcon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ghsToPesewas } from '@/lib/format'

const MONEY_KEYS = new Set([
  'base',
  'perKm',
  'fee',
  'min',
  'max',
  'minOnlineAvailable',
  'maxOnlineFee',
])
const NULLABLE_NUMBER_KEYS = new Set(['uptoM'])

const LABELS: Record<string, string> = {
  base: 'Base fare (GHS)',
  perKm: 'Per kilometre (GHS)',
  minFactor: 'Minimum factor',
  maxFactor: 'Maximum factor',
  uptoM: 'Up to (metres)',
  fee: 'Fee (GHS)',
  min: 'Minimum (GHS)',
  max: 'Maximum (GHS)',
  minOnlineAvailable: 'Minimum available to go online (GHS)',
  maxOnlineFee: 'Maximum online fee (GHS)',
  restrictAfterDays: 'Restrict after (days)',
  blockAfterDays: 'Block after (days)',
  reversalWeeklyCap: 'Fee reversals per week',
  lat: 'Latitude',
  lng: 'Longitude',
  radiusM: 'Service radius (metres)',
  quoteMinM: 'Shortest trip (metres)',
  quoteMaxM: 'Longest trip (metres)',
  ttlMs: 'Offer lifetime (ms)',
  maxRounds: 'Negotiation rounds',
  searchTtlMs: 'Search lifetime (ms)',
  widenDelayMs: 'Widen search after (ms)',
  maxActiveOrders: 'Active orders per customer',
  savedPlacesMax: 'Saved places',
  maxPackageWeightKg: 'Maximum package weight (kg)',
}

const HINTS: Record<string, string> = {
  base: 'Default is 3.00.',
  perKm: 'Default is 1.50.',
  minFactor: 'Default is 0.7. The lowest a fare can go, as a share of the calculated fare.',
  maxFactor: 'Default is 1.6. The highest a fare can go.',
  uptoM: 'Blank means this tier covers every longer trip.',
  fee: 'Taken from the rider wallet when a trip is confirmed.',
}

type FieldKind = 'text' | 'number' | 'amount' | 'bool' | 'group' | 'list'

interface FormField {
  id: string
  name: string
  node: FormNode
}

type FormNode =
  | { kind: 'text'; value: string }
  | { kind: 'number'; value: string; money: boolean; nullable: boolean }
  | { kind: 'bool'; value: boolean }
  | { kind: 'group'; fields: FormField[] }
  | { kind: 'list'; items: { id: string; node: FormNode }[] }

function fieldId(): string {
  return crypto.randomUUID()
}

function fieldLabel(name: string): string {
  if (LABELS[name]) return LABELS[name]
  if (!name) return 'Value'
  const spaced = name.replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

function nodeForKind(kind: FieldKind): FormNode {
  switch (kind) {
    case 'text':
      return { kind: 'text', value: '' }
    case 'number':
      return { kind: 'number', value: '', money: false, nullable: false }
    case 'amount':
      return { kind: 'number', value: '', money: true, nullable: false }
    case 'bool':
      return { kind: 'bool', value: false }
    case 'group':
      return { kind: 'group', fields: [] }
    case 'list':
      return { kind: 'list', items: [] }
  }
}

function blankLike(node: FormNode): FormNode {
  switch (node.kind) {
    case 'text':
      return { kind: 'text', value: '' }
    case 'number':
      return { kind: 'number', value: '', money: node.money, nullable: node.nullable }
    case 'bool':
      return { kind: 'bool', value: false }
    case 'group':
      return {
        kind: 'group',
        fields: node.fields.map((field) => ({
          id: fieldId(),
          name: field.name,
          node: blankLike(field.node),
        })),
      }
    case 'list':
      return { kind: 'list', items: [] }
  }
}

export function formFromValue(value: unknown): FormNode {
  return nodeFromValue(value)
}

function nodeFromValue(value: unknown, key?: string): FormNode {
  if (Array.isArray(value)) {
    return {
      kind: 'list',
      items: value.map((item) => ({ id: fieldId(), node: nodeFromValue(item) })),
    }
  }
  if (value && typeof value === 'object') {
    return {
      kind: 'group',
      fields: Object.entries(value).map(([name, child]) => ({
        id: fieldId(),
        name,
        node: nodeFromValue(child, name),
      })),
    }
  }
  if (typeof value === 'boolean') return { kind: 'bool', value }
  if (typeof value === 'number') {
    const money = key ? MONEY_KEYS.has(key) : false
    return {
      kind: 'number',
      money,
      nullable: key ? NULLABLE_NUMBER_KEYS.has(key) : false,
      value: money ? (value / 100).toFixed(2) : String(value),
    }
  }
  if (value === null && key && NULLABLE_NUMBER_KEYS.has(key)) {
    return { kind: 'number', value: '', money: false, nullable: true }
  }
  return { kind: 'text', value: value == null ? '' : String(value) }
}

export function emptyForm(): FormNode {
  return { kind: 'group', fields: [] }
}

function parsePlainNumber(raw: string): number | null {
  const trimmed = raw.trim()
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

/** Turns the form back into JSON. Field errors are keyed by their path, such as `0.fee`. */
export function compileForm(node: FormNode): { value: unknown; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const value = compileNode(node, '', undefined, errors)
  return { value, errors }
}

function compileNode(
  node: FormNode,
  path: string,
  name: string | undefined,
  errors: Record<string, string>,
): unknown {
  switch (node.kind) {
    case 'text':
      return node.value
    case 'bool':
      return node.value
    case 'number':
      return compileNumber(node, path, name, errors)
    case 'group':
      return compileGroup(node, path, errors)
    case 'list':
      return node.items.map((item, index) =>
        compileNode(item.node, path ? `${path}.${index}` : String(index), undefined, errors),
      )
  }
}

function compileNumber(
  node: Extract<FormNode, { kind: 'number' }>,
  path: string,
  name: string | undefined,
  errors: Record<string, string>,
): number | null {
  const raw = node.value.trim()
  if (!raw) {
    if (node.nullable) return null
    errors[path] = node.money ? 'Enter an amount in GHS, like 3 or 1.50' : 'Enter a number'
    return null
  }
  if (node.money) {
    const pesewas = ghsToPesewas(raw)
    if (pesewas === null) errors[path] = 'Enter an amount in GHS, like 3 or 1.50'
    return pesewas
  }
  const value = parsePlainNumber(raw)
  if (value === null) {
    errors[path] = 'Enter a number'
    return null
  }
  if (name && NULLABLE_NUMBER_KEYS.has(name) && (!Number.isInteger(value) || value < 0)) {
    errors[path] = 'Enter a whole number of metres, or leave it blank'
    return null
  }
  return value
}

function compileGroup(
  node: Extract<FormNode, { kind: 'group' }>,
  path: string,
  errors: Record<string, string>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  const seen = new Set<string>()
  for (const field of node.fields) {
    const name = field.name.trim()
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
      errors[`name:${field.id}`] = 'Use a name like baseFare'
      continue
    }
    if (seen.has(name)) {
      errors[`name:${field.id}`] = 'This name is already used'
      continue
    }
    seen.add(name)
    const childPath = path ? `${path}.${name}` : name
    result[name] = compileNode(field.node, childPath, name, errors)
  }
  return result
}

export function ConfigFields({
  node,
  onChange,
  errors,
  listNoun = 'Item',
}: {
  node: FormNode
  onChange: (node: FormNode) => void
  errors: Record<string, string>
  listNoun?: string
}) {
  return <NodeEditor node={node} path="" errors={errors} listNoun={listNoun} onChange={onChange} />
}

function NodeEditor({
  node,
  path,
  label,
  name,
  errors,
  listNoun,
  addFields = true,
  onChange,
  onRemove,
}: {
  node: FormNode
  path: string
  label?: string
  name?: string
  errors: Record<string, string>
  listNoun: string
  addFields?: boolean
  onChange: (node: FormNode) => void
  onRemove?: () => void
}) {
  if (node.kind === 'group') {
    return (
      <div className="flex flex-col gap-4">
        {label ? <p className="text-caption text-muted-foreground">{label}</p> : null}
        {node.fields.map((field, index) => (
          <FieldRow
            key={field.id}
            field={field}
            path={path ? `${path}.${field.name}` : field.name}
            errors={errors}
            listNoun="Item"
            onChange={(next) => {
              const fields = node.fields.slice()
              fields[index] = next
              onChange({ kind: 'group', fields })
            }}
            onRemove={() =>
              onChange({
                kind: 'group',
                fields: node.fields.filter((item) => item.id !== field.id),
              })
            }
          />
        ))}
        {addFields ? (
          <AddField
            onAdd={(fieldName, kind) =>
              onChange({
                kind: 'group',
                fields: [
                  ...node.fields,
                  { id: fieldId(), name: fieldName, node: nodeForKind(kind) },
                ],
              })
            }
          />
        ) : null}
      </div>
    )
  }

  if (node.kind === 'list') {
    const noun = path === '' ? listNoun : 'Item'
    return (
      <div className="flex flex-col gap-3">
        {node.items.map((item, index) => (
          <div key={item.id} className="flex flex-col gap-4 rounded-lg border p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-caption text-muted-foreground">
                {noun} {index + 1}
              </p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  onChange({
                    kind: 'list',
                    items: node.items.filter((entry) => entry.id !== item.id),
                  })
                }
              >
                <XIcon />
                Remove
              </Button>
            </div>
            <NodeEditor
              node={item.node}
              path={path ? `${path}.${index}` : String(index)}
              errors={errors}
              listNoun="Item"
              addFields={false}
              onChange={(next) => {
                const items = node.items.slice()
                items[index] = { ...item, node: next }
                onChange({ kind: 'list', items })
              }}
            />
          </div>
        ))}
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="self-start"
          onClick={() =>
            onChange({
              kind: 'list',
              items: [
                ...node.items,
                {
                  id: fieldId(),
                  node: node.items[0]
                    ? blankLike(node.items[0].node)
                    : { kind: 'group', fields: [] },
                },
              ],
            })
          }
        >
          <PlusIcon />
          Add {noun.toLowerCase()}
        </Button>
      </div>
    )
  }

  const control =
    node.kind === 'bool' ? (
      <Select
        value={node.value ? 'yes' : 'no'}
        onValueChange={(next) => onChange({ kind: 'bool', value: next === 'yes' })}
      >
        <SelectTrigger id={path || 'value'} className="w-full" aria-label={label ?? 'Value'}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="yes">Yes</SelectItem>
          <SelectItem value="no">No</SelectItem>
        </SelectContent>
      </Select>
    ) : (
      <Input
        id={path || 'value'}
        inputMode={node.kind === 'number' ? 'decimal' : 'text'}
        value={node.value}
        aria-invalid={errors[path] ? true : undefined}
        onChange={(event) =>
          onChange(
            node.kind === 'number'
              ? { ...node, value: event.target.value }
              : { kind: 'text', value: event.target.value },
          )
        }
      />
    )

  return (
    <div className="flex items-start gap-2">
      <Field
        id={path || 'value'}
        className="min-w-0 flex-1"
        label={label ?? 'Value'}
        hint={name ? HINTS[name] : undefined}
        error={errors[path] ?? null}
      >
        {control}
      </Field>
      {onRemove ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="mt-7"
          aria-label={`Remove ${label ?? 'field'}`}
          onClick={onRemove}
        >
          <XIcon />
        </Button>
      ) : null}
    </div>
  )
}

function FieldRow({
  field,
  path,
  errors,
  listNoun,
  onChange,
  onRemove,
}: {
  field: FormField
  path: string
  errors: Record<string, string>
  listNoun: string
  onChange: (field: FormField) => void
  onRemove: () => void
}) {
  const named = !field.name || /^[A-Za-z_][A-Za-z0-9_]*$/.test(field.name)
  const showName = !named || errors[`name:${field.id}`] !== undefined || field.name === ''
  return (
    <div className="flex flex-col gap-3">
      {showName ? (
        <Field
          id={`name-${field.id}`}
          label="Field name"
          error={errors[`name:${field.id}`] ?? null}
        >
          <Input
            id={`name-${field.id}`}
            className="font-mono"
            value={field.name}
            placeholder="baseFare"
            onChange={(event) => onChange({ ...field, name: event.target.value })}
          />
        </Field>
      ) : null}
      <NodeEditor
        node={field.node}
        path={path}
        name={field.name}
        label={fieldLabel(field.name)}
        errors={errors}
        listNoun={listNoun}
        onChange={(node) => onChange({ ...field, node })}
        onRemove={field.node.kind === 'group' || field.node.kind === 'list' ? undefined : onRemove}
      />
      {field.node.kind === 'group' || field.node.kind === 'list' ? (
        <Button type="button" size="sm" variant="ghost" className="self-start" onClick={onRemove}>
          <XIcon />
          Remove {fieldLabel(field.name).toLowerCase()}
        </Button>
      ) : null}
    </div>
  )
}

function AddField({ onAdd }: { onAdd: (name: string, kind: FieldKind) => void }) {
  const inputId = useId()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<FieldKind>('text')
  const [error, setError] = useState<string | null>(null)

  function add() {
    const trimmed = name.trim()
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(trimmed)) {
      setError('Use a name like baseFare')
      return
    }
    setError(null)
    setName('')
    onAdd(trimmed, kind)
  }

  return (
    <div className="flex flex-col gap-3 border-t pt-4">
      <div className="flex flex-wrap items-end gap-2">
        <Field id={inputId} label="New field" error={error} className="min-w-40 flex-1">
          <Input
            id={inputId}
            className="font-mono"
            value={name}
            placeholder="baseFare"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                add()
              }
            }}
          />
        </Field>
        <Select value={kind} onValueChange={(next) => setKind(next as FieldKind)}>
          <SelectTrigger className="w-40" aria-label="Field type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="text">Text</SelectItem>
            <SelectItem value="number">Number</SelectItem>
            <SelectItem value="amount">Amount (GHS)</SelectItem>
            <SelectItem value="bool">Yes or no</SelectItem>
            <SelectItem value="group">Group</SelectItem>
            <SelectItem value="list">List</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button type="button" size="sm" variant="secondary" className="self-start" onClick={add}>
        <PlusIcon />
        Add field
      </Button>
    </div>
  )
}
