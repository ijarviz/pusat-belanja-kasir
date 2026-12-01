"use client"

import { ColumnDef } from "@tanstack/react-table"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { updateTransactionField, cancelShipment } from "@/lib/transactions/mutations"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"
import { formatDateTime } from "@/lib/utils/format-date"
import { HugeiconsIcon } from "@hugeicons/react"
import { WhatsappIcon } from "@hugeicons/core-free-icons"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import {
  MoreHorizontal,
} from "lucide-react"

import { DataTableColumnHeader } from "@/components/data-table-column-header"
import { ImageDefault } from "@/components/image-default"
import { TrackingDialog } from "@/components/tracking-dialog"

import { shipmentStatus } from "@/lib/transactions/stage"
import type { Transaction } from "@/lib/transactions/types"
import { getTotalItems, formatPaymentMethod } from "@/lib/transactions/utils"
import { formatCurrency } from "@/lib/utils/format-currency"


function ActionsCell({
  transaction,
  storefrontUrl,
}: {
  transaction: Transaction
  storefrontUrl: string | null
}) {
  const router = useRouter()
  const [trackOpen, setTrackOpen] = useState(false)

  // const hasShipment = Boolean(transaction.shipping_ref1)
  // const isPaid = transaction.payment_status === "paid"
  const hasShipment =
    Boolean(transaction.awb) ||
    transaction.payment_status === "paid"

  const handleCancel = async () => {
    if (
      !window.confirm(
        "Batalkan pengiriman (void AWB) untuk transaksi ini? Tindakan ini tidak bisa dibatalkan."
      )
    ) {
      return
    }

    try {
      await cancelShipment(transaction.id)

      router.refresh()

      toast.success("Pengiriman dibatalkan")
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal membatalkan pengiriman"
      )
    }
  }

  return (
    <>
    <TrackingDialog
      transactionId={transaction.id}
      awb={transaction.awb}
      open={trackOpen}
      onOpenChange={setTrackOpen}
    />
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-8 w-8 p-0"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start">
        {hasShipment ? (
          <>
            {/* CETAK RESI */}
            <DropdownMenuItem
              onClick={() =>
                window.open(
                  `/print/${transaction.id}/pdf`,
                  "_blank"
                )
              }
            >
              Cetak Resi
            </DropdownMenuItem>

            {/* LACAK PENGIRIMAN */}
            <DropdownMenuItem
              disabled={!transaction.awb}
              onClick={() => setTrackOpen(true)}
            >
              Lacak Pengiriman
            </DropdownMenuItem>

            {/* BATALKAN PENGIRIMAN: tidak ada untuk order yang sudah batal */}
            {transaction.status !== "cancelled" && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={(e) => {
                    e.preventDefault()
                    handleCancel()
                  }}
                >
                  Batalkan Pengiriman
                </DropdownMenuItem>
              </>
            )}
          </>
        ) : (
          /* BELUM PAID */
          <DropdownMenuItem
            disabled={!storefrontUrl}
            onClick={() => {
              if (!storefrontUrl) return

              const base = storefrontUrl.replace(/\/+$/, "")

              window.open(
                `${base}/payment/${transaction.id}`,
                "_blank"
              )
            }}
          >
            Lihat Link Pembayaran
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
    </>
  )
}

function displayPaymentStatus(status: unknown) {
  const value = typeof status === "string" && status ? status : "unpaid"
  return value === "expired" ? "failed" : value
}

export function getColumns(
  storefrontUrl: string | null
): ColumnDef<Transaction>[] {
  return [
  {
    id: "select",

    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (
            table.getIsSomePageRowsSelected() &&
            "indeterminate"
          )
        }
        onCheckedChange={(value) =>
          table.toggleAllPageRowsSelected(!!value)
        }
        aria-label="Select all"
      />
    ),

    cell: ({ row }) => (
      <Checkbox
        className="mt-2"
        checked={row.getIsSelected()}
        onCheckedChange={(value) =>
          row.toggleSelected(!!value)
        }
        aria-label="Select row"
      />
    ),

    enableSorting: false,
    enableHiding: false,
  },
  {
    id: "actions",

    cell: ({ row }) => (
      <ActionsCell transaction={row.original} storefrontUrl={storefrontUrl} />
    ),
  },

  {
    accessorKey: "products",
    header: "Items",
    cell: ({ row }) => {
      const products = row.original.products || []

      return (
        <div className="text-sm space-y-3 w-[312px]">
          {products.map((p: any, idx: number) => (
            <div key={idx} className="flex gap-2">
              
              <div className="relative w-10 h-10 shrink-0">
                <ImageDefault
                  src={p.image || p.snapshot?.image}
                  alt={p.name}
                  iconSize={16}
                />
              </div>

              <div className="leading-snug whitespace-normal break-words">
                <div className="flex flex-row gap-4">
                  <div className="w-[244px]">
                    <div className="font-medium">
                      {p.name}
                    </div>
                    {(p.variantName || p.snapshot?.variantName) && (
                      <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                        
                        <span>
                          Varian: {p.variantName || p.snapshot?.variantName}
                        </span>
                      </div>
                    )}
                    {(p.variantSku || p.sku) && (
                      <div className="text-xs text-muted-foreground mt-0.5">
                        SKU: {p.variantSku || p.sku}
                      </div>
                    )}
                  </div>
                  <div className="font-medium">
                    {p.qty}x
                  </div>
                </div>

              </div>
            </div>
          ))}
        </div>
      )
    },
  },

  {
    id: "shipping",
    header: "Ekspedisi",
    cell: ({ row }) => {
      const data = row.original

      const courier = data.shipping_courier || "-"
      const service = data.shipping_service || "-"
      const shipment = shipmentStatus(data)

      return (
        <div className="text-sm">
          <div className="font-medium">{courier}</div>
          <div className="text-xs text-muted-foreground">
            {service}
          </div>
          {data.awb && (
            <div className="mt-1 text-xs">
              <span className="text-muted-foreground">AWB: </span>
              <span className="font-mono font-semibold">{data.awb}</span>
            </div>
          )}
          {!data.awb && data.payment_status === "paid" && data.status !== "cancelled" && (
            <div className="mt-1 text-xs text-amber-600">
              {data.shipping_order_status === "failed"
                ? `Resi gagal: ${data.shipping_order_error || "coba lagi otomatis"}`
                : "Menunggu resi..."}
            </div>
          )}
          {/* Badge status pengiriman (id status AL, lib/transactions/stage.ts).
              Order lama pra-AL tidak punya id: tampilkan teks mentahnya. */}
          {shipment ? (
            <span className={`mt-1.5 inline-block rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${shipment.className}`}>
              {shipment.label}
            </span>
          ) : (
            <div className="mt-1 text-xs text-muted-foreground">{data.shipping_order_status ?? "-"}</div>
          )}
        </div>
      )
    },
  },

  // {
  //   accessorKey: "status",
  //   header: "Status",
  //   cell: ({ row }) => {
  //     const router = useRouter()
  //     const data = row.original

  //     return (
  //       <select
  //         className="border rounded px-2 py-1 text-[12px]"
  //         value={data.status}
  //         onChange={async (e) => {
  //           try {
  //             await updateTransactionField(data.id, {
  //               status: e.target.value,
  //             })

  //             router.refresh()
  //             toast.success("Status diupdate")
  //           } catch (err) {
  //             toast.error("Gagal update status")
  //           }
  //         }}
  //       >
  //         <option value="order">Order</option>
  //         <option value="pending">Pending</option>
  //         <option value="process">Process</option>
  //         <option value="completed">Completed</option>
  //         <option value="refund">Refund</option>
  //         <option value="cancelled">Cancelled</option>
  //       </select>
  //     )
  //   },
  // },

  {
    accessorKey: "payment_status",
    // expired (lewat batas bayar 5 menit) dan failed (ditolak/dibatalkan di
    // AL) sama-sama berarti tidak jadi dibayar: tampil & difilter sebagai FAILED.
    filterFn: (row, id, value) => {
      if (!value) return true
      return displayPaymentStatus(row.getValue(id)) === value
    },
    header: "Payment",
    cell: ({ row }) => {
      const data = row.original

      const status = displayPaymentStatus(data.payment_status)

      const statusColor =
        status === "paid"
          ? "text-green-600 bg-green-100"
          : status === "failed"
          ? "text-gray-600 bg-gray-100"
          : "text-yellow-600 bg-yellow-100"

      return (
        <div className="">

          <span className={`text-xs px-2 py-0.5 rounded ${statusColor}`}>
            {status.toUpperCase()}
          </span>

          <div className="mt-2 text-xs text-muted-foreground">
            {formatPaymentMethod(data.payment_type, data.payment_method)}
          </div>

        </div>
      )
    },
  },

  {
    accessorKey: "total",
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Total Belanja"
      />
    ),

    cell: ({ row }) => {
      return (
        <div className="font-medium">
          {formatCurrency(row.original.total)}
        </div>
      )
    },
  },

  {
  accessorKey: "buyer_name",
  header: "Pembeli",

  filterFn: (row, id, value) => {
    const search = value.toLowerCase()

    const name =
      row.original.buyer_name?.toLowerCase() || ""

    const phone =
      row.original.buyer_phone?.toLowerCase() || ""

    const area = row.original.destination_area

    const district =
      area?.district_name?.toLowerCase() || ""

    const regency =
      area?.regency_name?.toLowerCase() || ""

    const province =
      area?.province_name?.toLowerCase() || ""

    return (
      name.includes(search) ||
      phone.includes(search) ||
      district.includes(search) ||
      regency.includes(search) ||
      province.includes(search)
    )
  },

  cell: ({ row }) => {
    const data = row.original
    const area = data.destination_area

    return (
      <div className="min-w-[240px] space-y-1.5">
        {/* NAME */}
        <div className="font-medium">
          {data.buyer_name || "-"}
        </div>

        {/* PHONE */}
        <div className="flex items-center gap-1">
          <div className="text-xs text-muted-foreground">
            {data.buyer_phone || "-"}
          </div>

          {data.buyer_phone && (
            <button
              type="button"
              onClick={() => {
                const phone = data.buyer_phone
                  ?.replace(/\D/g, "")
                  ?.replace(/^0/, "62")

                window.open(
                  `https://wa.me/${phone}`,
                  "_blank"
                )
              }}
              className="text-green-600 hover:text-green-700"
            >
              <HugeiconsIcon
                icon={WhatsappIcon}
                size={14}
              />
            </button>
          )}
        </div>

        {/* AREA */}
        {area && (
  <div className="text-xs text-muted-foreground leading-relaxed">
    {[
      area.district_name,
      area.regency_name,
      area.province_name,
    ]
      .filter(Boolean)
      .join(", ")}
  </div>
)}

<div className="text-xs text-muted-foreground leading-relaxed whitespace-normal break-words">
  {data.buyer_address || "-"}
</div>

        {/* ORDER DATE */}
        <div className="text-[11px] text-muted-foreground">
          {data.order_date
            ? formatDateTime(data.order_date)
            : "-"}
        </div>

        {/* INVOICE */}
        <div className="text-[11px] text-muted-foreground">
          Invoice:{" "}
          <span className="font-mono font-semibold text-foreground">
            PB{data.invoice ?? "-"}
          </span>
        </div>
      </div>
    )
  },
},

  ]
}