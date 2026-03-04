const STORAGE_KEY = 'bookkeeping_records'

function getRecords() {
  const records = wx.getStorageSync(STORAGE_KEY)
  return Array.isArray(records) ? records : []
}

function saveRecord(record) {
  const records = getRecords()
  const existedIds = new Set(records.map((item) => String(item.id)))

  let id = record && record.id ? String(record.id) : String(Date.now())
  while (existedIds.has(id)) {
    id = `${Date.now()}${Math.floor(Math.random() * 1000)}`
  }

  const newRecord = {
    ...record,
    id,
  }

  records.unshift(newRecord)
  wx.setStorageSync(STORAGE_KEY, records)
  return newRecord
}

function deleteRecord(id) {
  const records = getRecords()
  const nextRecords = records.filter((item) => String(item.id) !== String(id))

  wx.setStorageSync(STORAGE_KEY, nextRecords)
  return nextRecords.length !== records.length
}

function getMonthRecords(year, month) {
  const monthText = String(month).padStart(2, '0')
  const monthPrefix = `${year}-${monthText}`

  return getRecords().filter((record) => {
    if (!record || !record.date) {
      return false
    }
    return String(record.date).startsWith(monthPrefix)
  })
}

module.exports = {
  saveRecord,
  getRecords,
  deleteRecord,
  getMonthRecords,
}
