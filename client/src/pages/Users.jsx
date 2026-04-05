import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'

import { apiCreateUser, apiListUsers, apiSetUserRole, apiSetUserStatus } from '../api/users'
import { Card } from '../components/Card'
import { Button } from '../components/Button'
import { Input } from '../components/Input'
import { Modal } from '../components/Modal'
import { Pagination } from '../components/Pagination'
import { Skeleton } from '../components/Skeleton'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { RoleBadge } from '../components/RoleBadge'

export function UsersPage() {
  const queryClient = useQueryClient()

  const selectClassName =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-700'
  const selectCompactClassName =
    'rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-700'

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'Viewer' })
  const [statusDialog, setStatusDialog] = useState(null)

  const debouncedSearch = useDebouncedValue(search, 350)

  const params = useMemo(
    () => ({
      page,
      limit: 10,
      search: debouncedSearch || undefined,
      role: role || undefined,
      status: status || undefined,
    }),
    [page, debouncedSearch, role, status]
  )

  const query = useQuery({
    queryKey: ['users', params],
    queryFn: ({ signal }) => apiListUsers(params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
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
      queryKey: ['users', nextParams],
      queryFn: ({ signal }) => apiListUsers(nextParams, { signal }),
      staleTime: 5 * 60_000,
    })
  }, [queryClient, query.data, params, page, pages])

  const createMutation = useMutation({
    mutationFn: apiCreateUser,
    onSuccess: () => {
      toast.success('User created')
      setCreateOpen(false)
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Create failed'),
  })

  const roleMutation = useMutation({
    mutationFn: ({ id, role }) => apiSetUserRole(id, role),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => apiSetUserStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  })

  const items = query.data?.items || []

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">User Management</div>
          <div className="text-sm text-slate-600 dark:text-slate-400">Admin-only user & role management</div>
        </div>
        <Button className="w-full sm:w-auto" onClick={() => setCreateOpen(true)}>Create user</Button>
      </div>

      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Input className="sm:col-span-2 lg:col-span-1" label="Search" placeholder="name / email" value={search} onChange={(e) => {
            setPage(1)
            setSearch(e.target.value)
          }} />
          <label className="block">
            <div className="mb-1 text-xs text-slate-700 dark:text-slate-300">Role</div>
            <select
              className={selectClassName}
              value={role}
              onChange={(e) => {
                setPage(1)
                setRole(e.target.value)
              }}
            >
              <option value="">All</option>
              <option value="Admin">Admin</option>
              <option value="Analyst">Analyst</option>
              <option value="Viewer">Viewer</option>
            </select>
          </label>
          <label className="block">
            <div className="mb-1 text-xs text-slate-700 dark:text-slate-300">Status</div>
            <select
              className={selectClassName}
              value={status}
              onChange={(e) => {
                setPage(1)
                setStatus(e.target.value)
              }}
            >
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>
      </Card>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : query.isError ? (
        <Card title="Error" subtitle="Could not load users">
          <div className="text-sm text-slate-700 dark:text-slate-300">Try again later.</div>
        </Card>
      ) : items.length === 0 ? (
        <Card title="Empty state" subtitle="No users found">
          <div className="text-sm text-slate-700 dark:text-slate-300">Adjust filters.</div>
        </Card>
      ) : (
        <Card>
          <div className="space-y-2 md:hidden">
            {items.map((u) => {
              const isActive = u.status === 'active'
              const nextStatus = isActive ? 'inactive' : 'active'
              const statusBadgeClass = isActive
                ? 'border-green-600/30 bg-green-600/10 text-green-700 dark:bg-green-600/15 dark:text-green-200'
                : 'border-red-600/30 bg-red-600/10 text-red-700 dark:bg-red-600/15 dark:text-red-200'

              return (
                <article
                  key={u._id}
                  className="rounded-xl border border-slate-200 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{u.name}</div>
                      <div className="mt-0.5 break-all text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClass}`}
                    >
                      {u.status}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <RoleBadge role={u.role} />
                      <select
                        className={`${selectCompactClassName} min-w-0 flex-1`}
                        value={u.role}
                        onChange={(e) =>
                          roleMutation.mutate(
                            { id: u._id, role: e.target.value },
                            { onSuccess: () => toast.success('Role updated') }
                          )
                        }
                        disabled={roleMutation.isPending}
                      >
                        <option value="Admin">Admin</option>
                        <option value="Analyst">Analyst</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                    </div>

                    <Button
                      variant={isActive ? 'danger' : 'primary'}
                      className="w-full"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        setStatusDialog({
                          id: u._id,
                          email: u.email,
                          nextStatus,
                        })
                      }
                    >
                      {isActive ? 'Deactivate' : 'Activate'}
                    </Button>

                    <div className="truncate text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{u._id}</div>
                  </div>
                </article>
              )
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-[780px] w-full text-left text-sm">
              <thead className="text-xs text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="py-2">Name</th>
                  <th className="py-2">Email</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Status</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {items.map((u) => {
                  const isActive = u.status === 'active'
                  const nextStatus = isActive ? 'inactive' : 'active'
                  const statusBadgeClass = isActive
                    ? 'border-green-600/30 bg-green-600/10 text-green-700 dark:bg-green-600/15 dark:text-green-200'
                    : 'border-red-600/30 bg-red-600/10 text-red-700 dark:bg-red-600/15 dark:text-red-200'

                  return (
                    <tr
                      key={u._id}
                      className="text-slate-900 hover:bg-slate-100/60 dark:text-slate-200 dark:hover:bg-slate-900/30"
                    >
                      <td className="py-2">{u.name}</td>
                      <td className="py-2 text-slate-600 dark:text-slate-300">{u.email}</td>
                      <td className="py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <RoleBadge role={u.role} />
                          <select
                            className={selectCompactClassName}
                            value={u.role}
                            onChange={(e) =>
                              roleMutation.mutate(
                                { id: u._id, role: e.target.value },
                                { onSuccess: () => toast.success('Role updated') }
                              )
                            }
                            disabled={roleMutation.isPending}
                          >
                            <option value="Admin">Admin</option>
                            <option value="Analyst">Analyst</option>
                            <option value="Viewer">Viewer</option>
                          </select>
                        </div>
                      </td>
                      <td className="py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClass}`}
                          >
                            {u.status}
                          </span>
                          <Button
                            variant={isActive ? 'danger' : 'primary'}
                            className="px-3 py-1 text-xs"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              setStatusDialog({
                                id: u._id,
                                email: u.email,
                                nextStatus,
                              })
                            }
                          >
                            {isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                      <td className="py-2 text-right text-xs text-slate-500 tabular-nums">{u._id}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <Pagination page={page} pages={pages} onPageChange={setPage} />
          </div>
        </Card>
      )}

      <Modal open={createOpen} title="Create user" onClose={() => setCreateOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            createMutation.mutate(newUser)
          }}
        >
          <Input label="Name" value={newUser.name} onChange={(e) => setNewUser((s) => ({ ...s, name: e.target.value }))} />
          <Input label="Email" value={newUser.email} onChange={(e) => setNewUser((s) => ({ ...s, email: e.target.value }))} />
          <Input label="Password" type="password" value={newUser.password} onChange={(e) => setNewUser((s) => ({ ...s, password: e.target.value }))} />
          <label className="block">
            <div className="mb-1 text-xs text-slate-700 dark:text-slate-300">Role</div>
            <select
              className={selectClassName}
              value={newUser.role}
              onChange={(e) => setNewUser((s) => ({ ...s, role: e.target.value }))}
            >
              <option value="Admin">Admin</option>
              <option value="Analyst">Analyst</option>
              <option value="Viewer">Viewer</option>
            </select>
          </label>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button className="w-full sm:w-auto" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Creating…' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(statusDialog)}
        title={statusDialog?.nextStatus === 'inactive' ? 'Deactivate user?' : 'Activate user?'}
        description={
          statusDialog?.nextStatus === 'inactive'
            ? `This will set ${statusDialog?.email} to inactive. They will not be able to start a session.`
            : `This will set ${statusDialog?.email} back to active.`
        }
        confirmText={statusDialog?.nextStatus === 'inactive' ? 'Deactivate' : 'Activate'}
        confirmVariant={statusDialog?.nextStatus === 'inactive' ? 'danger' : 'primary'}
        isConfirming={statusMutation.isPending}
        onClose={() => {
          if (statusMutation.isPending) return
          setStatusDialog(null)
        }}
        onConfirm={() => {
          if (!statusDialog?.id || !statusDialog?.nextStatus) return
          statusMutation.mutate(
            { id: statusDialog.id, status: statusDialog.nextStatus },
            {
              onSuccess: () => {
                toast.success('Status updated')
                setStatusDialog(null)
              },
            }
          )
        }}
      />
    </div>
  )
}
