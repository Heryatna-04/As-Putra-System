/** Format number to IDR currency string */
export function formatIDR(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(value);
}

/** Build a WhatsApp deep-link URL with pre-filled message */
export function buildWaUrl(partNo: string, partName: string): string {
  const waNumber = process.env.NEXT_PUBLIC_WA_NUMBER ?? '6281111116408';
  const msg = [
    "Halo Admin Dealer Honda AS Putra Cirendang,",
    "Saya ingin menanyakan ketersediaan suku cadang resmi Honda berikut:",
    "",
    `📦 *Nama Part*: ${partName}`,
    `🔢 *Part No*: ${partNo}`,
    "📍 *Tempat*: Dealer Honda AS Putra Cirendang",
    "",
    "Apakah stoknya masih tersedia untuk hari ini ya Kak?",
    "",
    "Terima kasih🙏",
  ].join("\n");
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`;
}

/** Build WhatsApp URL for booking confirmation (Customer -> Admin) */
export function buildBookingWaUrl(data: {
  nama: string;
  noHp: string;
  tipeMotor?: string;
  plat?: string;
  noMesin?: string;
  paketServis?: string;
  tanggal?: string;
  jam?: string;
  catatan?: string;
  ticketNo?: string;
}): string {
  const waNumber = process.env.NEXT_PUBLIC_WA_NUMBER ?? '6281111116408';

  const lines: string[] = [
    "Halo Admin Dealer Honda AS Putra Cirendang,",
    "Saya ingin mengonfirmasi jadwal *Booking Servis* yang sudah saya daftarkan via website:",
    "",
  ];

  if (data.ticketNo) lines.push(`📋 *No. Tiket*: ${data.ticketNo}`);
  if (data.nama) lines.push(`👤 *Nama*: ${data.nama}`);
  if (data.noHp) lines.push(`📱 *No. WhatsApp*: ${data.noHp}`);
  if (data.tipeMotor || data.plat) {
    const motorStr = data.tipeMotor || "Motor Honda";
    const platStr = data.plat && data.plat !== "-" ? ` (${data.plat.toUpperCase()})` : "";
    lines.push(`🛵 *Kendaraan*: ${motorStr}${platStr}`);
  }
  if (data.noMesin && data.noMesin !== "-") {
    lines.push(`⚙️ *No. Mesin*: ${data.noMesin.toUpperCase()}`);
  }
  if (data.paketServis) lines.push(`🛠️ *Paket Servis*: ${data.paketServis}`);
  if (data.tanggal) lines.push(`📅 *Hari/Tanggal*: ${data.tanggal}`);
  if (data.jam) lines.push(`⏰ *Pukul*: ${data.jam} WIB`);
  lines.push("📍 *Tempat*: Dealer Honda AS Putra Cirendang");

  if (data.catatan && data.catatan.trim()) {
    lines.push("");
    lines.push(`📝 *Keluhan/Catatan*: ${data.catatan.trim()}`);
  }

  lines.push("");
  lines.push("Mohon konfirmasinya apakah saya bisa hadir sesuai jadwal di atas ya Kak?");
  lines.push("Jika ada kendala jam/jadwal, silakan beri tahu saya ya Kak.");
  lines.push("");
  lines.push("Terima kasih🙏");

  const msg = lines.join("\n");
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`;
}

/** Build WhatsApp URL for spare part booking confirmation (Customer -> Admin) */
export function buildSparePartBookingWaUrl(data: {
  ticketNo?: string;
  nama: string;
  noHp: string;
  tipeMotor?: string;
  items: Array<{ part_name: string; part_no: string; quantity: number; het: number }>;
  totalHarga: number;
  metodeLayanan: string;
  tanggal?: string;
  jam?: string;
  catatan?: string;
}): string {
  const waNumber = process.env.NEXT_PUBLIC_WA_NUMBER ?? '6281111116408';
  const metodeStr = data.metodeLayanan === 'PASANG' ? 'Sekalian Pasang di Bengkel' : 'Ambil di Toko / Bengkel';

  const lines: string[] = [
    "Halo Admin Dealer Honda AS Putra Cirendang,",
    "Saya ingin mengonfirmasi pemesanan *Suku Cadang Asli Honda (AHM)* via website:",
    "",
  ];

  if (data.ticketNo) lines.push(`📋 *No. Tiket*: ${data.ticketNo}`);
  lines.push(`👤 *Nama*: ${data.nama}`);
  lines.push(`📱 *No. WhatsApp*: ${data.noHp}`);
  if (data.tipeMotor) lines.push(`🛵 *Motor*: ${data.tipeMotor}`);
  lines.push(`🏪 *Metode*: ${metodeStr}`);
  if (data.tanggal) lines.push(`📅 *Jadwal*: ${data.tanggal}`);
  if (data.jam) lines.push(`⏰ *Pukul*: ${data.jam} WIB`);
  lines.push("📍 *Tempat*: Dealer Honda AS Putra Cirendang");

  lines.push("");
  lines.push("📦 *Daftar Suku Cadang*:");
  data.items.forEach((it, idx) => {
    lines.push(`${idx + 1}. ${it.part_name} (${it.part_no}) x${it.quantity} - Rp ${(it.het * it.quantity).toLocaleString('id-ID')}`);
  });

  lines.push("");
  lines.push(`💰 *Total Estimasi: Rp ${data.totalHarga.toLocaleString('id-ID')}*`);
  if (data.catatan && data.catatan.trim()) {
    lines.push(`📝 *Catatan*: ${data.catatan.trim()}`);
  }

  lines.push("");
  lines.push("Mohon konfirmasinya apakah stok suku cadang ini siap ya Kak?");
  lines.push("Jika ada kendala stok/jadwal, silakan beri tahu saya ya Kak.");
  lines.push("");
  lines.push("Terima kasih🙏");

  const msg = lines.join("\n");
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`;
}

/** Clamp string with ellipsis */
export function clamp(str: string, maxLen: number): string {
  return str.length > maxLen ? str.slice(0, maxLen) + '…' : str;
}

/** Calculate total pages */
export function totalPages(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / limit));
}

