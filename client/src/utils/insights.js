export function buildTrendSeries(trends = []) {
  const buckets = new Map()
  for (const row of trends || []) {
    if (!row) continue
    const item = buckets.get(row.bucket) || { bucket: row.bucket, income: 0, expense: 0 }
    item[row.type] = row.total
    buckets.set(row.bucket, item)
  }
  return Array.from(buckets.values())
}

export function buildCategorySeries(categoryTotals = [], { limit = 8 } = {}) {
  const map = new Map()
  for (const row of categoryTotals || []) {
    if (!row) continue
    const item = map.get(row.category) || { category: row.category, income: 0, expense: 0 }
    item[row.type] = row.total
    map.set(row.category, item)
  }

  const items = Array.from(map.values()).map((item) => ({ ...item, _sum: (item.income || 0) + (item.expense || 0) }))
  items.sort((a, b) => b._sum - a._sum)

  return items.slice(0, limit).map((item) => {
    const copy = { ...item }
    delete copy._sum
    return copy
  })
}
