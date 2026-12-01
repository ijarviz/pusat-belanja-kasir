import { joinLines, type ExportTable } from "@/lib/export/download-table"
import { formatDateTime } from "@/lib/utils/format-date"

import { shipmentStatus } from "./stage"
import type { Transaction, TransactionProduct } from "./types"
import { formatPaymentMethod } from "./utils"

/*
 * Baris "Download Data" untuk Penjualan dan Order Web. Kolom Produk, SKU,
 * Varian dan SKU Varian berisi satu baris per produk (urutannya sama di
 * keempat kolom); produk tanpa varian diisi "-".
 */

function productCells(products: TransactionProduct[] | null | undefined) {
  const list = products ?? []
  return [
    joinLines(list.map((p) => p.name || p.snapshot?.name)),
    joinLines(list.map((p) => p.sku)),
    joinLines(list.map((p) => p.variantName || p.snapshot?.variantName)),
    joinLines(
      list.map((p) =>
        p.variantName || p.snapshot?.variantName || p.variantId
          ? p.variantSku
          : null
      )
    ),
  ]
}

const invoiceOf = (t: Transaction) => (t.invoice ? `PB${t.invoice}` : "-")
const dateOf = (t: Transaction) => (t.order_date ? formatDateTime(t.order_date) : "-")

function stamp() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
}

export function penjualanExport(rows: Transaction[]): ExportTable {
  return {
    filename: `penjualan-${stamp()}`,
    sheetName: "Penjualan",
    headers: [
      "Tanggal",
      "Invoice",
      "Payment",
      "Total Bayar",
      "Nama Customer",
      "Nomor WA",
      "Kasir",
      "Produk",
      "SKU",
      "Varian",
      "SKU Varian",
    ],
    rows: rows.map((t) => [
      dateOf(t),
      invoiceOf(t),
      t.payment_method === "cash"
        ? "Tunai"
        : formatPaymentMethod(t.payment_type, t.payment_method),
      Number(t.total) || 0,
      t.buyer_name || "-",
      t.buyer_phone || "-",
      t.processed_by_name || "-",
      ...productCells(t.products),
    ]),
  }
}

function paymentStatusLabel(status: unknown) {
  const value = typeof status === "string" && status ? status : "unpaid"
  return (value === "expired" ? "failed" : value).toUpperCase()
}

export function orderWebExport(rows: Transaction[]): ExportTable {
  return {
    filename: `order-web-${stamp()}`,
    sheetName: "Order Web",
    headers: [
      "Tanggal",
      "Invoice",
      "Status",
      "Payment",
      "Total Belanja",
      "Nama Customer",
      "Nomor WA",
      "Kecamatan",
      "Alamat",
      "Produk",
      "SKU",
      "Varian",
      "SKU Varian",
    ],
    rows: rows.map((t) => {
      const area = t.destination_area
      const method = formatPaymentMethod(t.payment_type, t.payment_method)
      return [
        dateOf(t),
        invoiceOf(t),
        shipmentStatus(t)?.label ?? (t.shipping_order_status || "-"),
        method === "-"
          ? paymentStatusLabel(t.payment_status)
          : `${paymentStatusLabel(t.payment_status)} - ${method}`,
        Number(t.total) || 0,
        t.buyer_name || "-",
        t.buyer_phone || "-",
        area
          ? [area.district_name, area.regency_name, area.province_name]
              .filter(Boolean)
              .join(", ")
          : "-",
        t.buyer_address || "-",
        ...productCells(t.products),
      ]
    }),
  }
}
