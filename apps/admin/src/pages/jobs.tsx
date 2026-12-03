import { useState } from 'react'
import { EmptyState, LoadError } from '@/components/common'
import { type DataColumn, DataTable, listQuery } from '@/components/data-table'
import { ServerIcon } from '@/components/icons'
import { DetailRows, RecordSheet } from '@/components/record-sheet'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { del, get, type JobRow, type ListPage, post } from '@/lib/api'
import { dateTime } from '@/lib/format'
import { useAction, useDialogTarget, useLoad } from '@/lib/hooks'

const columns: DataColumn<JobRow>[] = [
  {
    id: 'task',
    header: 'Task',
    sortValue: (row) => row.task,
    cell: (row) => <span className="font-mono text-caption">{row.task}</span>,
  },
  {
    id: 'failed',
    header: 'Failed',
    sortValue: (row) => row.failed_at ?? '',
    cell: (row) => <span className="text-muted-foreground">{dateTime(row.failed_at)}</span>,
  },
  {
    id: 'attempts',
    header: 'Attempts',
    desktop: true,
    align: 'right',
    sortValue: (row) => row.attempts,
    cell: (row) => (
      <span className="tabular-nums text-muted-foreground">
        {row.attempts}/{row.max_attempts}
      </span>
    ),
  },
]

export function JobsPage() {
  const [scope, setScope] = useState('dead')
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, error, loading, reload } = useLoad(
    () => get<ListPage<JobRow>>(`/admin/jobs?${listQuery(page, q, { status: scope })}`),
    `${scope}:${page}:${q}`,
  )
  const action = useAction(reload)
  const sheet = useDialogTarget<JobRow>()
  const confirmDelete = useDialogTarget<JobRow>()
  const job = sheet.target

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
        filters={
          <ToggleGroup
            type="single"
            value={scope}
            onValueChange={(value) => {
              if (value) {
                setScope(value)
                setPage(1)
              }
            }}
            aria-label="Which jobs"
          >
            <ToggleGroupItem value="dead">Dead</ToggleGroupItem>
            <ToggleGroupItem value="all">All</ToggleGroupItem>
          </ToggleGroup>
        }
        rowKey={(row) => row.id}
        searchLabel="Search jobs"
        haystack={(row) => `${row.task} ${row.id} ${row.last_error ?? ''}`}
        onRow={sheet.show}
        empty={
          <EmptyState icon={ServerIcon} title="No jobs here">
            {scope === 'dead' ? 'Nothing has failed for good.' : 'The queue is empty.'}
          </EmptyState>
        }
      />

      <RecordSheet
        open={sheet.open}
        onOpenChange={sheet.setOpen}
        title={job?.task ?? 'Job'}
        description={job ? `Job ${job.id}` : undefined}
        footer={
          job ? (
            <>
              {job.failed_at ? (
                <Button
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      await post(`/admin/jobs/${job.id}/retry`)
                      sheet.close()
                    }, `Job ${job.id} queued again`)
                  }
                >
                  Retry
                </Button>
              ) : null}
              <Button
                variant="destructive-outline"
                disabled={action.busy}
                onClick={() => confirmDelete.show(job)}
              >
                Delete
              </Button>
            </>
          ) : null
        }
      >
        {job ? (
          <DetailRows
            rows={[
              { label: 'Id', value: <span className="font-mono text-caption">{job.id}</span> },
              { label: 'Attempts', value: `${job.attempts}/${job.max_attempts}` },
              { label: 'Failed', value: dateTime(job.failed_at) },
              { label: 'Last error', value: job.last_error ?? '-' },
            ]}
          />
        ) : null}
      </RecordSheet>

      <AlertDialog open={confirmDelete.open} onOpenChange={confirmDelete.setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete job {confirmDelete.target?.id}?</AlertDialogTitle>
            <AlertDialogDescription>
              The {confirmDelete.target?.task} job will be removed and won’t run again. This can’t
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="secondary">Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={action.busy}
              onClick={() => {
                const target = confirmDelete.target
                if (!target) return
                void action.run(async () => {
                  await del(`/admin/jobs/${target.id}`)
                  sheet.close()
                }, `Job ${target.id} deleted`)
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
