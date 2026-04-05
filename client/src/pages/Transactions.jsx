import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useLocation, useSearchParams } from 'react-router-dom'

import {
  apiCreateTransaction,
  apiDeleteTransaction,
  apiListTransactions,
  apiUpdateTransaction,
} from '../api/transactions'
import { Card } from '../components/Card'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Input } from '../components/Input'
import { Modal } from '../components/Modal'
import { Pagination } from '../components/Pagination'
import { Skeleton } from '../components/Skeleton'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { formatCurrency, formatDate } from '../utils/format'
import { useAuthStore, Roles } from '../stores/authStore'

const csvEscape = (value) => {
  const str = String(value ?? '')
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`
  return str
}

const buildTransactionsCsv = (items) => {
  const header = ['date', 'type', 'category', 'amount', 'description']
  const lines = items.map((tx) => {
    const date = tx.date ? new Date(tx.date).toISOString().slice(0, 10) : ''
    return [
      csvEscape(date),
      csvEscape(tx.type || ''),
      csvEscape(tx.category || ''),
      csvEscape(tx.amount ?? ''),
      csvEscape(tx.description || ''),
    ].join(',')
  })
  return [header.join(','), ...lines].join('\n')
}

const downloadTextFile = (content, filename, mimeType) => {
  const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function TransactionsPage() {
  const location = useLocation()
  return <TransactionsPageInner key={location.search} />
}

function TransactionsPageInner() {
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()

  const selectClassName =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-700'
  const role = useAuthStore((s) => s.user?.role)
  const canWrite = role === Roles.ADMIN

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState(() => searchParams.get('search') || '')
  const [type, setType] = useState(() => searchParams.get('type') || '')
  const [category, setCategory] = useState(() => searchParams.get('category') || '')
  const [from, setFrom] = useState(() => searchParams.get('from') || '')
  const [to, setTo] = useState(() => searchParams.get('to') || '')

  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [newTx, setNewTx] = useState({
    amount: '',
    type: 'income',
    category: '',
    date: new Date().toISOString().slice(0, 10),
    description: '',
  })

  const [editTx, setEditTx] = useState({
    amount: '',
    type: 'income',
    category: '',
    date: new Date().toISOString().slice(0, 10),
    description: '',
  })

  const debouncedSearch = useDebouncedValue(search, 350)

  const params = useMemo(
    () => ({
      page,
      limit: 10,
      search: debouncedSearch || undefined,
      type: type || undefined,
      category: category || undefined,
      from: from || undefined,
      to: to || undefined,
    }),
    [page, debouncedSearch, type, category, from, to]
  )

  const query = useQuery({
    queryKey: ['transactions', params],
    queryFn: ({ signal }) => apiListTransactions(params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 45_000,
  })

  const pages = query.data?.pages || 1

  useEffect(() => {
    const nextPage = page + 1
    if (!query.data || nextPage > pages) return

    const nextParams = {
      ...params,
      page: nextPage,
    }

    queryClient.prefetchQuery({
      queryKey: ['transactions', nextParams],
      queryFn: ({ signal }) => apiListTransactions(nextParams, { signal }),
      staleTime: 45_000,
    })
  }, [queryClient, query.data, params, page, pages])

  const createMutation = useMutation({
    mutationFn: apiCreateTransaction,
    onSuccess: () => {
      toast.success('Transaction created')
      setCreateOpen(false)
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['insights'] })
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Create failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: apiDeleteTransaction,
    onSuccess: () => {
      toast.success('Deleted')
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['insights'] })
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Delete failed'),
  })

  const exportMutation = useMutation({
    mutationFn: async () => {
      const base = {
        page: 1,
        limit: 100,
        search: debouncedSearch || undefined,
        type: type || undefined,
        category: category || undefined,
        from: from || undefined,
        to: to || undefined,
      }

      const first = await apiListTransactions(base)
      const all = [...(first.items || [])]

      const pageCount = Number(first.pages || 1)
      if (pageCount > 1) {
        const rest = await Promise.all(
          Array.from({ length: pageCount - 1 }, (_, i) => apiListTransactions({ ...base, page: i + 2 }))
        )
        for (const res of rest) {
          all.push(...(res.items || []))
        }
      }

      return all
    },
    onSuccess: (items) => {
      if (!items.length) {
        toast.error('No transactions to export')
        return
      }
      const csv = buildTransactionsCsv(items)
      const date = new Date().toISOString().slice(0, 10)
      downloadTextFile(csv, `transactions_${date}.csv`, 'text/csv;charset=utf-8')
      toast.success('CSV downloaded')
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Export failed'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => apiUpdateTransaction(id, payload),
    onSuccess: () => {
      toast.success('Transaction updated')
      setEditOpen(false)
      setEditingId(null)
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['insights'] })
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  })

  const items = query.data?.items || []

  const [deleteId, setDeleteId] = useState(null)

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">Transactions</div>
          <div className="text-sm text-slate-600 dark:text-slate-400">Filter, search, and paginate your records</div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Button variant="ghost" disabled={exportMutation.isPending} onClick={() => exportMutation.mutate()}>
            {exportMutation.isPending ? 'Exporting…' : 'Export CSV'}
          </Button>
          {canWrite ? <Button onClick={() => setCreateOpen(true)}>Add</Button> : null}
        </div>
      </div>

      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            className="sm:col-span-2"
            label="Search"
            placeholder="description / category"
            value={search}
            onChange={(e) => {
              setPage(1)
              setSearch(e.target.value)
            }}
          />
          <label className="block">
            <div className="mb-1 text-xs text-slate-700 dark:text-slate-300">Type</div>
            <select
              className={selectClassName}
              value={type}
              onChange={(e) => {
                setPage(1)
                setType(e.target.value)
              }}
            >
              <option value="">All</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </label>
          <Input
            label="Category"
            placeholder="e.g. Rent"
            value={category}
            onChange={(e) => {
              setPage(1)
              setCategory(e.target.value)
            }}
          />
          <Input
            label="From"
            type="date"
            value={from}
            onChange={(e) => {
              setPage(1)
              setFrom(e.target.value)
            }}
          />
          <Input
            label="To"
            type="date"
            value={to}
            onChange={(e) => {
              setPage(1)
              setTo(e.target.value)
            }}
          />
        </div>
      </Card>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : query.isError ? (
        <Card title="Error" subtitle="Could not load transactions">
          <div className="text-sm text-slate-700 dark:text-slate-300">Try again later.</div>
        </Card>
      ) : items.length === 0 ? (
        <Card title="Empty state" subtitle="No transactions found">
          <div className="text-sm text-slate-700 dark:text-slate-300">Adjust filters or add a transaction.</div>
          {canWrite ? (
            <div className="mt-4">
              <Button onClick={() => setCreateOpen(true)}>Add transaction</Button>
            </div>
          ) : null}
        </Card>
      ) : (
        <Card>
          <div className="space-y-2 md:hidden">
            {items.map((tx) => (
              <article
                key={tx._id}
                className="rounded-xl border border-slate-200 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatDate(tx.date)}</div>
                    <div className="mt-0.5 text-sm font-medium capitalize text-slate-900 dark:text-slate-100">{tx.type}</div>
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(tx.amount)}
                  </div>
                </div>

                <div className="mt-2 text-sm text-slate-800 dark:text-slate-200">{tx.category}</div>
                <div className="mt-1 break-words text-xs text-slate-600 dark:text-slate-300">{tx.description || '—'}</div>

                {canWrite ? (
                  <div className="mt-3 flex gap-2">
                    <Button
                      className="flex-1"
                      variant="ghost"
                      onClick={() => {
                        setEditingId(tx._id)
                        setEditTx({
                          amount: String(tx.amount ?? ''),
                          type: tx.type || 'income',
                          category: tx.category || '',
                          date: tx.date
                            ? new Date(tx.date).toISOString().slice(0, 10)
                            : new Date().toISOString().slice(0, 10),
                          description: tx.description || '',
                        })
                        setEditOpen(true)
                      }}
                    >
                      Edit
                    </Button>
                    <Button variant="danger" className="flex-1" disabled={deleteMutation.isPending} onClick={() => setDeleteId(tx._id)}>
                      Delete
                    </Button>
                  </div>
                ) : null}
              </article>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-[760px] w-full text-left text-sm">
              <thead className="text-xs text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="py-2">Date</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Category</th>
                  <th className="py-2 text-right">Amount</th>
                  <th className="py-2">Description</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {items.map((tx) => (
                  <tr
                    key={tx._id}
                    className="text-slate-900 hover:bg-slate-100/60 dark:text-slate-200 dark:hover:bg-slate-900/30"
                  >
                    <td className="py-2 whitespace-nowrap">{formatDate(tx.date)}</td>
                    <td className="py-2 capitalize">{tx.type}</td>
                    <td className="py-2">{tx.category}</td>
                    <td className="py-2 whitespace-nowrap text-right tabular-nums">{formatCurrency(tx.amount)}</td>
                    <td className="py-2 max-w-[220px] truncate text-slate-600 sm:max-w-[360px] dark:text-slate-300">
                      {tx.description || '—'}
                    </td>
                    <td className="py-2 text-right">
                      {canWrite ? (
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setEditingId(tx._id)
                              setEditTx({
                                amount: String(tx.amount ?? ''),
                                type: tx.type || 'income',
                                category: tx.category || '',
                                date: tx.date
                                  ? new Date(tx.date).toISOString().slice(0, 10)
                                  : new Date().toISOString().slice(0, 10),
                                description: tx.description || '',
                              })
                              setEditOpen(true)
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            disabled={deleteMutation.isPending}
                            onClick={() => setDeleteId(tx._id)}
                          >
                            Delete
                          </Button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <Pagination page={page} pages={pages} onPageChange={setPage} />
          </div>
        </Card>
      )}

      <Modal open={createOpen} title="Add transaction" onClose={() => setCreateOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            createMutation.mutate({
              amount: Number(newTx.amount),
              type: newTx.type,
              category: newTx.category,
              date: new Date(newTx.date),
              description: newTx.description,
            })
          }}
        >
          <Input label="Amount" type="number" value={newTx.amount} onChange={(e) => setNewTx((s) => ({ ...s, amount: e.target.value }))} />
          <label className="block">
            <div className="mb-1 text-xs text-slate-700 dark:text-slate-300">Type</div>
            <select
              className={selectClassName}
              value={newTx.type}
              onChange={(e) => setNewTx((s) => ({ ...s, type: e.target.value }))}
            >
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </label>
          <Input label="Category" value={newTx.category} onChange={(e) => setNewTx((s) => ({ ...s, category: e.target.value }))} />
          <Input label="Date" type="date" value={newTx.date} onChange={(e) => setNewTx((s) => ({ ...s, date: e.target.value }))} />
          <Input label="Description" value={newTx.description} onChange={(e) => setNewTx((s) => ({ ...s, description: e.target.value }))} />

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button className="w-full sm:w-auto" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={editOpen}
        title="Edit transaction"
        onClose={() => {
          setEditOpen(false)
          setEditingId(null)
        }}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!editingId) return

            updateMutation.mutate({
              id: editingId,
              payload: {
                amount: Number(editTx.amount),
                type: editTx.type,
                category: editTx.category,
                date: new Date(editTx.date),
                description: editTx.description,
              },
            })
          }}
        >
          <Input
            label="Amount"
            type="number"
            value={editTx.amount}
            onChange={(e) => setEditTx((s) => ({ ...s, amount: e.target.value }))}
          />
          <label className="block">
            <div className="mb-1 text-xs text-slate-700 dark:text-slate-300">Type</div>
            <select
              className={selectClassName}
              value={editTx.type}
              onChange={(e) => setEditTx((s) => ({ ...s, type: e.target.value }))}
            >
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </label>
          <Input
            label="Category"
            value={editTx.category}
            onChange={(e) => setEditTx((s) => ({ ...s, category: e.target.value }))}
          />
          <Input
            label="Date"
            type="date"
            value={editTx.date}
            onChange={(e) => setEditTx((s) => ({ ...s, date: e.target.value }))}
          />
          <Input
            label="Description"
            value={editTx.description}
            onChange={(e) => setEditTx((s) => ({ ...s, description: e.target.value }))}
          />

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              className="w-full sm:w-auto"
              onClick={() => {
                setEditOpen(false)
                setEditingId(null)
              }}
            >
              Cancel
            </Button>
            <Button className="w-full sm:w-auto" disabled={updateMutation.isPending}>{updateMutation.isPending ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete transaction?"
        description="This transaction will be removed from lists and analytics."
        confirmText="Delete"
        confirmVariant="danger"
        isConfirming={deleteMutation.isPending}
        onClose={() => {
          if (deleteMutation.isPending) return
          setDeleteId(null)
        }}
        onConfirm={() => {
          if (!deleteId) return
          deleteMutation.mutate(deleteId, {
            onSuccess: () => setDeleteId(null),
          })
        }}
      />
    </div>
  )
}
