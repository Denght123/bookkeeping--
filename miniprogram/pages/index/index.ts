const storage = require('../../utils/storage.js')

type BillType = 'income' | 'expense'
type GroupKey = 'today' | 'yesterday' | 'earlier'

interface SavedRecord {
  id?: string | number
  date?: string
  type?: BillType
  category?: string
  icon?: string
  note?: string
  amount?: number | string
}

interface BillRecord {
  id: string
  date: string
  type: BillType
  category: string
  icon: string
  note: string
  amount: number
  amountText: string
  displayAmountText: string
}

interface RecordGroup {
  groupKey: GroupKey
  groupLabel: string
  records: BillRecord[]
}

interface MonthSelection {
  year: number
  month: number
}

function formatAmount(amount: number): string {
  return amount.toFixed(2)
}

function compareRecordDesc(a: BillRecord, b: BillRecord): number {
  if (a.date !== b.date) {
    return b.date.localeCompare(a.date)
  }

  const aId = Number(a.id)
  const bId = Number(b.id)
  if (Number.isFinite(aId) && Number.isFinite(bId)) {
    return bId - aId
  }

  return b.id.localeCompare(a.id)
}

function getBeijingTodayParts() {
  const now = new Date()
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60 * 1000
  const beijingMs = utcMs + 8 * 60 * 60 * 1000
  const beijingDate = new Date(beijingMs)

  const year = beijingDate.getUTCFullYear()
  const month = beijingDate.getUTCMonth() + 1
  const day = beijingDate.getUTCDate()

  return {
    year,
    month,
    day,
    date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  }
}

function getDefaultMonthSelection(): MonthSelection {
  const { year, month } = getBeijingTodayParts()
  return { year, month }
}

function formatMonthLabel(year: number, month: number): string {
  return `${year}年${String(month).padStart(2, '0')}月`
}

Component({
  data: {
    monthIncomeText: '0.00',
    monthExpenseText: '0.00',
    monthBalanceText: '0.00',
    groupedRecords: [] as RecordGroup[],
    refresherTriggered: false,
    selectedYear: 0,
    selectedMonth: 0,
    selectedMonthLabel: '',
    selectedMonthValue: '',
  },
  lifetimes: {
    attached() {
      this.refreshPageData(getDefaultMonthSelection())
    },
  },
  pageLifetimes: {
    show() {
      this.refreshPageData()
    },
  },
  methods: {
    updateSelectedMonth(year: number, month: number) {
      this.setData({
        selectedYear: year,
        selectedMonth: month,
        selectedMonthLabel: formatMonthLabel(year, month),
        selectedMonthValue: `${year}-${String(month).padStart(2, '0')}`,
      })
    },
    refreshPageData(monthSelection?: MonthSelection) {
      const currentYear = monthSelection?.year || this.data.selectedYear || getDefaultMonthSelection().year
      const currentMonth = monthSelection?.month || this.data.selectedMonth || getDefaultMonthSelection().month

      this.updateSelectedMonth(currentYear, currentMonth)

      const records = this.normalizeRecords(storage.getRecords())
      const groupedRecords = this.groupRecordsByDate(records)
      const { income, expense } = this.calculateMonthlyTotals(records, currentYear, currentMonth)

      this.setData({
        groupedRecords,
        monthIncomeText: formatAmount(income),
        monthExpenseText: formatAmount(expense),
        monthBalanceText: formatAmount(income - expense),
      })
    },
    normalizeRecords(records: SavedRecord[]): BillRecord[] {
      return records
        .filter((record) => record && record.date && (record.type === 'income' || record.type === 'expense'))
        .map((record, index) => {
          const amount = Number(record.amount)
          const safeAmount = Number.isFinite(amount) ? amount : 0
          const amountText = formatAmount(safeAmount)
          const type = record.type as BillType

          return {
            id: String(record.id ?? `${Date.now()}-${index}`),
            date: String(record.date),
            type,
            category: record.category || '其他',
            icon: record.icon || '📦',
            note: record.note || '',
            amount: safeAmount,
            amountText,
            displayAmountText: `${type === 'income' ? '+' : '-'}¥${amountText}`,
          }
        })
        .sort(compareRecordDesc)
    },
    groupRecordsByDate(records: BillRecord[]): RecordGroup[] {
      const beijingToday = getBeijingTodayParts()
      const today = beijingToday.date

      const yesterdayDate = new Date(Date.UTC(beijingToday.year, beijingToday.month - 1, beijingToday.day))
      yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1)
      const yesterday = `${yesterdayDate.getUTCFullYear()}-${String(yesterdayDate.getUTCMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getUTCDate()).padStart(2, '0')}`

      const groups: RecordGroup[] = [
        { groupKey: 'today', groupLabel: '今天', records: [] },
        { groupKey: 'yesterday', groupLabel: '昨天', records: [] },
        { groupKey: 'earlier', groupLabel: '更早', records: [] },
      ]

      records.forEach((record) => {
        if (record.date === today) {
          groups[0].records.push(record)
          return
        }

        if (record.date === yesterday) {
          groups[1].records.push(record)
          return
        }

        groups[2].records.push(record)
      })

      return groups.filter((group) => group.records.length > 0)
    },
    calculateMonthlyTotals(records: BillRecord[], year: number, month: number) {
      const monthPrefix = `${year}-${String(month).padStart(2, '0')}`

      return records.reduce(
        (totals, record) => {
          if (!record.date.startsWith(monthPrefix)) {
            return totals
          }

          if (record.type === 'income') {
            totals.income += record.amount
          } else {
            totals.expense += record.amount
          }

          return totals
        },
        { income: 0, expense: 0 },
      )
    },
    onMonthChange(e: any) {
      const value = String(e.detail.value || '')
      const [yearText, monthText] = value.split('-')
      const year = Number(yearText)
      const month = Number(monthText)

      if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
        return
      }

      this.refreshPageData({ year, month })
    },
    onLongPressRecord(e: any) {
      const { id, category } = e.currentTarget.dataset as { id?: string; category?: string }
      if (!id) {
        return
      }

      wx.showModal({
        title: '删除记录',
        content: `确定删除这条${category || ''}记录吗？`,
        confirmColor: '#ef4444',
        success: (res) => {
          if (!res.confirm) {
            return
          }

          const deleted = storage.deleteRecord(id)
          if (!deleted) {
            wx.showToast({
              title: '记录不存在',
              icon: 'none',
            })
            return
          }

          this.refreshPageData()
          wx.showToast({
            title: '已删除',
            icon: 'success',
          })
        },
      })
    },
    onRefresherRefresh() {
      this.setData({
        refresherTriggered: true,
      })

      this.refreshPageData()

      this.setData({
        refresherTriggered: false,
      })

      wx.stopPullDownRefresh()
    },
    onPullDownRefresh() {
      this.refreshPageData()
      wx.stopPullDownRefresh()
    },
    goToAdd() {
      wx.navigateTo({
        url: '/pages/add/add',
      })
    },
  },
})
