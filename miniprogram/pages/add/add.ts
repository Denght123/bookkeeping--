const storage = require('../../utils/storage.js')

type BillType = 'income' | 'expense'

interface TypeTab {
  label: string
  value: BillType
}

interface CategoryItem {
  name: string
  icon: string
}

const TYPE_TABS: TypeTab[] = [
  { label: '收入', value: 'income' },
  { label: '支出', value: 'expense' },
]

const CATEGORY_MAP: Record<BillType, CategoryItem[]> = {
  income: [
    { name: '工资', icon: '💰' },
    { name: '奖金', icon: '🎁' },
    { name: '理财', icon: '📈' },
    { name: '其他', icon: '📦' },
  ],
  expense: [
    { name: '餐饮', icon: '🍜' },
    { name: '交通', icon: '🚌' },
    { name: '购物', icon: '🛍️' },
    { name: '娱乐', icon: '🎮' },
    { name: '医疗', icon: '💊' },
    { name: '其他', icon: '📦' },
  ],
}

function toDateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function normalizeAmount(value: string | number | undefined): string {
  const normalized = String(value || '').replace(/[^\d.]/g, '')
  if (!normalized) {
    return ''
  }

  const firstDotIndex = normalized.indexOf('.')
  if (firstDotIndex < 0) {
    return normalized
  }

  const intPart = normalized.slice(0, firstDotIndex) || '0'
  const decimalPart = normalized
    .slice(firstDotIndex + 1)
    .replace(/\./g, '')
    .slice(0, 2)

  return `${intPart}.${decimalPart}`
}

Component({
  data: {
    tabs: TYPE_TABS,
    activeType: 'expense' as BillType,
    categories: CATEGORY_MAP.expense,
    selectedCategoryIndex: 0,
    amountInput: '',
    note: '',
    date: toDateString(new Date()),
  },
  methods: {
    onTypeChange(e: any) {
      const { type } = e.currentTarget.dataset as { type?: BillType }
      if (!type || type === this.data.activeType) {
        return
      }

      this.setData({
        activeType: type,
        categories: CATEGORY_MAP[type],
        selectedCategoryIndex: 0,
      })
    },
    onAmountInput(e: any) {
      this.setData({
        amountInput: normalizeAmount(e.detail.value),
      })
    },
    onCategorySelect(e: any) {
      const { index } = e.currentTarget.dataset as { index?: number }
      if (typeof index !== 'number') {
        return
      }

      this.setData({
        selectedCategoryIndex: index,
      })
    },
    onNoteInput(e: any) {
      this.setData({
        note: e.detail.value || '',
      })
    },
    onDateChange(e: any) {
      this.setData({
        date: e.detail.value,
      })
    },
    onSave() {
      const amount = Number(this.data.amountInput)
      if (!Number.isFinite(amount) || amount <= 0) {
        wx.showToast({
          title: '请输入有效金额',
          icon: 'none',
        })
        return
      }

      const selectedCategory = this.data.categories[this.data.selectedCategoryIndex] as CategoryItem | undefined
      if (!selectedCategory) {
        wx.showToast({
          title: '请选择分类',
          icon: 'none',
        })
        return
      }

      storage.saveRecord({
        type: this.data.activeType,
        category: selectedCategory.name,
        icon: selectedCategory.icon,
        note: this.data.note.trim(),
        amount,
        date: this.data.date,
      })

      wx.showToast({
        title: '保存成功',
        icon: 'success',
        duration: 800,
      })

      setTimeout(() => {
        wx.navigateBack({
          delta: 1,
          fail: () => {
            wx.reLaunch({
              url: '/pages/index/index',
            })
          },
        })
      }, 800)
    },
  },
})
