"use client"

import * as React from "react"
import { Download } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  downloadTable,
  type ExportFormat,
  type ExportTable,
} from "@/lib/export/download-table"

/*
 * Tombol "Download Data" (CSV / Excel). `getTable` dipanggil saat diklik,
 * jadi isinya selalu baris yang sedang tampil sesuai filter.
 */
export function DownloadDataButton({
  getTable,
}: {
  getTable: () => ExportTable
}) {
  const [busy, setBusy] = React.useState(false)

  const handle = async (format: ExportFormat) => {
    const table = getTable()

    if (!table.rows.length) {
      toast.error("Tidak ada data untuk diunduh.")
      return
    }

    setBusy(true)
    try {
      await downloadTable(table, format)
    } catch (error) {
      console.error("[DownloadData]", error)
      toast.error("Gagal mengunduh data.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={busy}>
          <Download className="h-4 w-4" />
          {busy ? "Menyiapkan..." : "Download Data"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => handle("xlsx")}>
          Excel (.xlsx)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handle("csv")}>
          CSV (.csv)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
