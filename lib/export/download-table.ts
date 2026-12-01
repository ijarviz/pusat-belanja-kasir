/*
 * Unduh data tabel (baris yang sedang tampil setelah filter) sebagai CSV
 * atau Excel, langsung di browser. Dipakai tombol "Download Data" di
 * Penjualan, Order Web dan Mutasi Stok. Sel berisi beberapa nilai (mis.
 * produk dalam satu transaksi) dipisah baris baru di dalam sel yang sama.
 */

export type ExportFormat = "csv" | "xlsx"

export type ExportCell = string | number | null | undefined

export type ExportTable = {
  filename: string
  sheetName?: string
  headers: string[]
  rows: ExportCell[][]
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function csvValue(value: ExportCell) {
  const text = value === null || value === undefined ? "" : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function toCsv({ headers, rows }: ExportTable) {
  return [headers, ...rows]
    .map((row) => row.map(csvValue).join(","))
    .join("\r\n")
}

async function toXlsx({ headers, rows, sheetName }: ExportTable) {
  // Build browser exceljs berupa UMD: default bisa ada atau tidak.
  const mod = await import("exceljs")
  const ExcelJS = (mod.default ?? mod) as typeof mod.default
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(sheetName || "Data")

  sheet.addRow(headers)
  sheet.getRow(1).font = { bold: true }

  rows.forEach((row) => {
    sheet.addRow(row.map((value) => value ?? ""))
  })

  sheet.columns.forEach((column, index) => {
    const longest = [headers, ...rows].reduce((max, row) => {
      const lines = String(row[index] ?? "").split("\n")
      return Math.max(max, ...lines.map((line) => line.length))
    }, 8)
    column.width = Math.min(longest + 2, 60)
    column.alignment = { vertical: "top", wrapText: true }
  })

  sheet.views = [{ state: "frozen", ySplit: 1 }]

  return workbook.xlsx.writeBuffer()
}

export async function downloadTable(
  table: ExportTable,
  format: ExportFormat
) {
  if (format === "csv") {
    // BOM supaya Excel membaca UTF-8 dengan benar.
    const blob = new Blob(["﻿" + toCsv(table)], {
      type: "text/csv;charset=utf-8",
    })
    triggerDownload(blob, `${table.filename}.csv`)
    return
  }

  const buffer = await toXlsx(table)
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
  triggerDownload(blob, `${table.filename}.xlsx`)
}

// Gabungkan beberapa nilai jadi satu sel (satu nilai per baris).
export function joinLines(values: ExportCell[]) {
  return values
    .map((value) =>
      value === null || value === undefined || value === "" ? "-" : String(value)
    )
    .join("\n")
}
