export function formatCurrency(amount: number): string {
  if (isNaN(amount)) return 'Rp 0';
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

export function formatDate(date: Date = new Date()): string {
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime(date: Date = new Date()): string {
  return (
    date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }) + ' WIB'
  );
}

export function formatElapsedTime(createdMs: number): {
  text: string;
  urgency: 'normal' | 'warning' | 'urgent';
} {
  const diffMinutes = Math.floor((Date.now() - createdMs) / (60 * 1000));

  let text = 'Baru saja';
  if (diffMinutes > 0) {
    text = `${diffMinutes} mnt lalu`;
  }

  let urgency: 'normal' | 'warning' | 'urgent' = 'normal';
  if (diffMinutes >= 15) {
    urgency = 'urgent';
  } else if (diffMinutes >= 5) {
    urgency = 'warning';
  }

  return { text, urgency };
}

/**
 * Menghasilkan saran nominal uang tunai dinamis yang selalu >= total tagihan.
 * Contoh: total 24.200 -> [25.000, 30.000, 50.000, 100.000]
 *         total 135.000 -> [140.000, 150.000, 200.000]
 */
export function getSmartCashSuggestions(total: number): number[] {
  const safeTotal = Math.max(0, Math.ceil(Number(total) || 0));
  if (safeTotal <= 0) return [10000, 20000, 50000, 100000];

  const candidates = new Set<number>();
  const roundSteps = [5000, 10000, 20000, 50000, 100000];

  for (const step of roundSteps) {
    const rounded = Math.ceil(safeTotal / step) * step;
    if (rounded > safeTotal) {
      candidates.add(rounded);
    }
  }

  // Tambahkan pecahan populer di atas total
  const popularBills = [10000, 20000, 50000, 100000, 150000, 200000, 300000, 500000, 1000000];
  for (const bill of popularBills) {
    if (bill > safeTotal) {
      candidates.add(bill);
    }
  }

  // Fallback untuk tagihan sangat besar (> 1 juta)
  if (candidates.size < 3) {
    const base100k = Math.ceil(safeTotal / 100000) * 100000;
    candidates.add(base100k + 100000);
    candidates.add(base100k + 200000);
    candidates.add(base100k + 500000);
  }

  return Array.from(candidates)
    .sort((a, b) => a - b)
    .slice(0, 4);
}
