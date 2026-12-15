export function calculateDurationMinutes(start, end, startTimestamp = null, endTimestamp = null) {
  if (Number.isFinite(startTimestamp) && Number.isFinite(endTimestamp)) {
    return Math.max(0, (endTimestamp - startTimestamp) / 60000);
  }
  if (!start || !end) return 0;
  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);
  let minutes = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  if (minutes < 0) minutes += 1440;
  return minutes;
}

export function calculateExpenseTotal(expenses = []) {
  return expenses.reduce((total, item) => {
    const amount = Number(item.amount);
    return total + (Number.isFinite(amount) && amount > 0 ? amount : 0);
  }, 0);
}

export function calculateNet(gross, expenses) {
  return Number(gross || 0) - calculateExpenseTotal(expenses);
}
