export function calcProjectStats(statistics: any) {
  if (!statistics) return { completed: 0, total: 0, percentage: 0 };
  const get = (k: number) => Math.max(0, statistics[k] || statistics[String(k)] || 0);
  const completed = get(2) + get(3);
  const total = get(0) + get(1) + completed;
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, percentage };
}
