import { Linking, Platform, Share } from 'react-native';
import * as Print from 'expo-print';
import { StoreProfile } from '../types/auth.types';
import { CartItem, PaymentMethod } from '../types/pos.types';
import { ZReportData } from '../types/shift.types';
import { KdsOrder } from '../types/kds.types';
import { formatCurrency, formatDate, formatTime } from './formatters';

export interface PrintableReceipt {
  orderId: string;
  table: string;
  cashier: string;
  customerName?: string;
  items: CartItem[];
  subtotal: number;
  discount?: number;
  tax: number;
  taxRate?: number;
  total: number;
  method: PaymentMethod;
  amountPaid: number;
  change: number;
  time: string;
  date: string;
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeWaPhone(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('62')) return digits;
  return '62' + digits;
}

export function buildReceiptText(
  receipt: PrintableReceipt,
  store?: StoreProfile | null
): string {
  const storeName = (store?.name || 'DEEPOS WARUNG & RESTO').toUpperCase();
  const methodLabel =
    receipt.method === 'cash'
      ? 'Tunai'
      : receipt.method === 'debt'
      ? 'Piutang / Kasbon'
      : 'QRIS';

  const lines: string[] = [
    `*${storeName}*`,
    store?.tagline || 'Kasir Warung & Resto Modern',
    ...(store?.address ? [store.address] : []),
    ...(store?.phone ? [`Telp: ${store.phone}`] : []),
    '--------------------------------',
    `Order  : ${receipt.orderId}`,
    `Meja   : ${receipt.table}`,
    `Kasir  : ${receipt.cashier}`,
    ...(receipt.customerName ? [`Tamu   : ${receipt.customerName}`] : []),
    `Waktu  : ${receipt.date} ${receipt.time}`,
    `Bayar  : ${methodLabel}`,
    '--------------------------------',
    ...receipt.items.map(
      (it) =>
        `${it.qty}x ${it.name}\n   ${formatCurrency(it.price * it.qty)}${
          it.notes ? ` (${it.notes})` : ''
        }`
    ),
    '--------------------------------',
    `Subtotal : ${formatCurrency(receipt.subtotal)}`,
    ...((receipt.discount ?? 0) > 0
      ? [`Diskon   : -${formatCurrency(receipt.discount ?? 0)}`]
      : []),
    `Pajak    : ${formatCurrency(receipt.tax)}`,
    `*TOTAL   : ${formatCurrency(receipt.total)}*`,
  ];

  if (receipt.method === 'cash') {
    lines.push(`Tunai    : ${formatCurrency(receipt.amountPaid)}`);
    lines.push(`Kembali  : ${formatCurrency(receipt.change)}`);
  } else if (receipt.method === 'debt') {
    lines.push(`STATUS   : BELUM LUNAS (KASBON)`);
  }

  lines.push('--------------------------------');
  lines.push('Terima kasih atas kunjungan Anda!');
  return lines.join('\n');
}

export function buildZReportText(data: ZReportData): string {
  const statusShort = data.statusText.includes('SEIMBANG')
    ? 'SEIMBANG'
    : data.statusText.includes('LEBIH')
    ? 'LEBIH'
    : 'TEKOR';

  const lines: string[] = [
    `*LAPORAN TUTUP SHIFT (Z-REPORT)*`,
    (data.storeName || 'DEEPOS WARUNG & RESTO').toUpperCase(),
    '================================',
    `ID Laporan : ${data.reportId}`,
    `Kasir      : ${data.cashier}`,
    `Supervisor : ${data.supervisor}`,
    `Tanggal    : ${data.createdAt ? formatDate(new Date(data.createdAt)) : formatDate()}`,
    `Jam Shift  : ${data.startTime} - ${data.endTime}`,
    '--------------------------------',
    `Modal Awal     : ${formatCurrency(data.initialCash)}`,
    ...((data.cashInTotal ?? 0) > 0
      ? [`Kas Masuk      : +${formatCurrency(data.cashInTotal ?? 0)}`]
      : []),
    `Penjualan Tunai: +${formatCurrency(data.cashSales)}`,
    `Penjualan QRIS : +${formatCurrency(data.qrisSales)}`,
    `Kas Keluar     : -${formatCurrency(data.cashExpenses)}`,
    '--------------------------------',
    `Kas Seharusnya : ${formatCurrency(data.expectedCash)}`,
    `Kas Fisik Laci : ${formatCurrency(data.actualCash)}`,
    `*SELISIH KAS   : ${formatCurrency(data.variance)} (${statusShort})*`,
    '================================',
  ];

  return lines.join('\n');
}

export async function shareTextOrWhatsApp(
  message: string,
  phone?: string
): Promise<void> {
  const normalizedPhone = normalizeWaPhone(phone);
  if (normalizedPhone) {
    const waUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
    try {
      await Linking.openURL(waUrl);
      return;
    } catch {
      // Fallback to native share sheet
    }
  }

  if (Platform.OS === 'web') {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    try {
      await Linking.openURL(waUrl);
      return;
    } catch {}
  }

  await Share.share({ message });
}

export async function printThermalReceipt(
  receipt: PrintableReceipt,
  store?: StoreProfile | null
): Promise<void> {
  const storeName = escapeHtml((store?.name || 'DEEPOS WARUNG & RESTO').toUpperCase());
  const methodLabel =
    receipt.method === 'cash'
      ? 'Tunai (Cash)'
      : receipt.method === 'debt'
      ? 'Piutang / Kasbon'
      : 'QRIS';

  const itemsHtml = receipt.items
    .map(
      (it) => `
      <div class="row">
        <span>${it.qty}x ${escapeHtml(it.name)}</span>
        <span>${formatCurrency(it.price * it.qty)}</span>
      </div>
      ${it.notes ? `<div class="note">* ${escapeHtml(it.notes)}</div>` : ''}
    `
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          @page { size: 58mm auto; margin: 4mm; }
          body { font-family: monospace; font-size: 11px; color: #000; width: 54mm; margin: 0 auto; }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .div { border-top: 1px dashed #000; margin: 6px 0; }
          .row { display: flex; justify-content: space-between; margin: 2px 0; gap: 6px; }
          .note { font-size: 9px; color: #333; margin-left: 10px; }
        </style>
      </head>
      <body>
        <div class="center bold" style="font-size:13px;">${storeName}</div>
        <div class="center">${escapeHtml(store?.tagline || 'Kasir Warung & Resto Modern')}</div>
        ${store?.address ? `<div class="center">${escapeHtml(store.address)}</div>` : ''}
        <div class="div"></div>
        <div>Order: ${escapeHtml(receipt.orderId)}</div>
        <div>Meja : ${escapeHtml(receipt.table)}</div>
        <div>Kasir: ${escapeHtml(receipt.cashier)}</div>
        ${receipt.customerName ? `<div>Tamu : ${escapeHtml(receipt.customerName)}</div>` : ''}
        <div>Waktu: ${escapeHtml(receipt.date)} ${escapeHtml(receipt.time)}</div>
        <div>Bayar: ${methodLabel}</div>
        <div class="div"></div>
        ${itemsHtml}
        <div class="div"></div>
        <div class="row"><span>Subtotal</span><span>${formatCurrency(receipt.subtotal)}</span></div>
        ${
          (receipt.discount ?? 0) > 0
            ? `<div class="row"><span>Diskon</span><span>-${formatCurrency(receipt.discount ?? 0)}</span></div>`
            : ''
        }
        <div class="row"><span>Pajak (${receipt.taxRate ?? store?.taxRate ?? 10}%)</span><span>${formatCurrency(receipt.tax)}</span></div>
        <div class="row bold" style="font-size:12px;"><span>TOTAL</span><span>${formatCurrency(receipt.total)}</span></div>
        ${
          receipt.method === 'cash'
            ? `<div class="row"><span>Tunai</span><span>${formatCurrency(receipt.amountPaid)}</span></div>
               <div class="row"><span>Kembalian</span><span>${formatCurrency(receipt.change)}</span></div>`
            : receipt.method === 'debt'
            ? `<div class="center bold" style="margin-top:4px;">*** BELUM LUNAS (KASBON) ***</div>`
            : ''
        }
        <div class="div"></div>
        <div class="center">Terima kasih atas kunjungan Anda!</div>
      </body>
    </html>
  `;

  await Print.printAsync({ html });
}

export async function printZReportThermal(data: ZReportData): Promise<void> {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          @page { size: 58mm auto; margin: 4mm; }
          body { font-family: monospace; font-size: 11px; color: #000; width: 54mm; margin: 0 auto; }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .div { border-top: 1px dashed #000; margin: 6px 0; }
          .row { display: flex; justify-content: space-between; margin: 2px 0; }
        </style>
      </head>
      <body>
        <div class="center bold" style="font-size:12px;">LAPORAN TUTUP SHIFT (Z-REPORT)</div>
        <div class="center bold">${escapeHtml((data.storeName || 'DEEPOS WARUNG & RESTO').toUpperCase())}</div>
        <div class="div"></div>
        <div class="row"><span>ID</span><span>${escapeHtml(data.reportId)}</span></div>
        <div class="row"><span>Kasir</span><span>${escapeHtml(data.cashier)}</span></div>
        <div class="row"><span>Owner</span><span>${escapeHtml(data.supervisor)}</span></div>
        <div class="row"><span>Shift</span><span>${escapeHtml(data.startTime)} - ${escapeHtml(data.endTime)}</span></div>
        <div class="div"></div>
        <div class="row"><span>Modal Awal</span><span>${formatCurrency(data.initialCash)}</span></div>
        ${
          (data.cashInTotal ?? 0) > 0
            ? `<div class="row"><span>Kas Masuk</span><span>+${formatCurrency(data.cashInTotal ?? 0)}</span></div>`
            : ''
        }
        <div class="row"><span>Penj. Tunai</span><span>+${formatCurrency(data.cashSales)}</span></div>
        <div class="row"><span>Penj. QRIS</span><span>+${formatCurrency(data.qrisSales)}</span></div>
        <div class="row"><span>Kas Keluar</span><span>-${formatCurrency(data.cashExpenses)}</span></div>
        <div class="div"></div>
        <div class="row bold"><span>Seharusnya</span><span>${formatCurrency(data.expectedCash)}</span></div>
        <div class="row bold"><span>Fisik Laci</span><span>${formatCurrency(data.actualCash)}</span></div>
        <div class="row bold"><span>Selisih</span><span>${formatCurrency(data.variance)}</span></div>
        <div class="center bold" style="margin-top:4px;">${escapeHtml(data.statusText)}</div>
        <div class="div"></div>
        <div class="center">Dicetak via DeePOS Kasir Warung & Resto</div>
      </body>
    </html>
  `;

  await Print.printAsync({ html });
}

export async function printKitchenChecker(
  order: KdsOrder,
  store?: StoreProfile | null
): Promise<void> {
  const itemsHtml = order.items
    .map(
      (it) => `
      <div class="item">[ ] ${it.qty}x ${escapeHtml(it.name)} (${it.station === 'bar' ? 'BAR' : 'DAPUR'})</div>
      ${it.notes ? `<div class="note">* ${escapeHtml(it.notes)}</div>` : ''}
    `
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          @page { size: 58mm auto; margin: 4mm; }
          body { font-family: monospace; font-size: 12px; color: #000; width: 54mm; margin: 0 auto; }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .div { border-top: 1px dashed #000; margin: 6px 0; }
          .item { font-weight: bold; margin: 4px 0 2px; }
          .note { font-size: 10px; margin-left: 12px; }
        </style>
      </head>
      <body>
        <div class="center bold">TIKET DAPUR (CHECKER)</div>
        <div class="center">${escapeHtml((store?.name || 'DEEPOS WARUNG & RESTO').toUpperCase())}</div>
        <div class="div"></div>
        <div class="bold">MEJA : ${escapeHtml(order.table)}</div>
        <div>ORDER: ${escapeHtml(order.orderCode || order.id)}</div>
        <div>JAM  : ${formatTime(new Date(order.createdAt))}</div>
        <div class="div"></div>
        ${itemsHtml}
        <div class="div"></div>
      </body>
    </html>
  `;

  await Print.printAsync({ html });
}

export async function printSalesReport(params: {
  store?: StoreProfile | null;
  periodLabel: string;
  orderCount: number;
  totalRevenue: number;
  totalHpp: number;
  grossProfit: number;
  marginPercent: number;
  cashTotal: number;
  qrisTotal: number;
  debtTotal: number;
  topMenus: { name: string; qty: number; revenue: number }[];
}): Promise<void> {
  const topHtml = params.topMenus
    .slice(0, 8)
    .map(
      (m, idx) =>
        `<div class="row"><span>${idx + 1}. ${escapeHtml(m.name)} (${m.qty}x)</span><span>${formatCurrency(m.revenue)}</span></div>`
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: monospace; font-size: 12px; color: #000; padding: 16px; max-width: 420px; margin: 0 auto; }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .div { border-top: 1px dashed #000; margin: 8px 0; }
          .row { display: flex; justify-content: space-between; margin: 3px 0; }
        </style>
      </head>
      <body>
        <div class="center bold" style="font-size:14px;">LAPORAN PENJUALAN & LABA RUGI</div>
        <div class="center">${escapeHtml((params.store?.name || 'DEEPOS WARUNG & RESTO').toUpperCase())}</div>
        <div class="center">Periode: ${escapeHtml(params.periodLabel)} • ${formatDate()}</div>
        <div class="div"></div>
        <div class="row"><span>Jumlah Transaksi</span><span>${params.orderCount}</span></div>
        <div class="row bold"><span>Total Omzet</span><span>${formatCurrency(params.totalRevenue)}</span></div>
        <div class="row"><span>Total HPP (Modal)</span><span>-${formatCurrency(params.totalHpp)}</span></div>
        <div class="row bold"><span>Laba Kotor</span><span>${formatCurrency(params.grossProfit)} (${params.marginPercent.toFixed(1)}%)</span></div>
        <div class="div"></div>
        <div class="row"><span>Tunai</span><span>${formatCurrency(params.cashTotal)}</span></div>
        <div class="row"><span>QRIS</span><span>${formatCurrency(params.qrisTotal)}</span></div>
        <div class="row"><span>Piutang Belum Lunas</span><span>${formatCurrency(params.debtTotal)}</span></div>
        <div class="div"></div>
        <div class="bold">Menu Terlaris:</div>
        ${topHtml || '<div>Belum ada data penjualan.</div>'}
      </body>
    </html>
  `;

  await Print.printAsync({ html });
}
