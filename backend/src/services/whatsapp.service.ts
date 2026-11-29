export interface BookingNotificationPartItem {
  part_no: string;
  part_name: string;
  nama_umum?: string | null;
  quantity: number;
  het: number;
}

export interface SendBookingNotificationDTO {
  ticket_no: string;
  nama_customer: string;
  no_hp: string;
  plat_kendaraan?: string | null;
  no_mesin?: string | null;
  tipe_motor?: string | null;
  tanggal_booking: string;
  jam_booking: string;
  jenis_servis: string;
  detail_lainnya?: string | null;
  tipe_booking?: 'SERVIS' | 'SPAREPART';
  items?: BookingNotificationPartItem[] | null;
  total_harga?: number | null;
  metode_layanan?: 'AMBIL' | 'PASANG' | string | null;
}

export class WhatsAppService {
  /**
   * Normalize Indonesian phone number into standard international MSISDN format without '+'
   * Example: "081111116408" -> "6281111116408", "+62811-1111-6408" -> "6281111116408"
   */
  public static normalizePhoneNumber(phone: string): string {
    const digitsOnly = phone.replace(/\D/g, '');
    if (!digitsOnly) return '6281111116408';

    if (digitsOnly.startsWith('0')) {
      return `62${digitsOnly.slice(1)}`;
    }
    if (digitsOnly.startsWith('62')) {
      return digitsOnly;
    }
    return `62${digitsOnly}`;
  }

  /**
   * Format structured WhatsApp notification message for the Bengkel Admin
   */
  public static formatBookingNotificationMessage(dto: SendBookingNotificationDTO): string {
    const isSparepart = dto.tipe_booking === 'SPAREPART';
    const frontendUrl = process.env.FRONTEND_URL || 'https://asputra.vercel.app';
    const adminDashboardUrl = `${frontendUrl}/admin/bookings`;

    if (isSparepart) {
      const itemsList = (dto.items && dto.items.length > 0)
        ? dto.items
            .map((item, idx) => `${idx + 1}. *${item.part_name}* (${item.part_no})\n   Qty: ${item.quantity} pcs x Rp ${item.het.toLocaleString('id-ID')} = Rp ${(item.het * item.quantity).toLocaleString('id-ID')}`)
            .join('\n')
        : '- (Tidak ada rincian item)';

      const totalFormatted = (dto.total_harga || 0).toLocaleString('id-ID');
      const metodeLayananStr = dto.metode_layanan === 'PASANG' ? 'Sekalian Pasang di Bengkel' : 'Ambil di Toko / Bengkel';

      return [
        '📦 *NOTIFIKASI PESANAN SUKU CADANG BARU* 📦',
        '*AHASS AS PUTRA RAHMAT (10870)*',
        '━━━━━━━━━━━━━━━━━━━━━',
        `📋 *No. Tiket*: ${dto.ticket_no}`,
        `👤 *Nama Pemesan*: ${dto.nama_customer}`,
        `📱 *No. WhatsApp*: ${dto.no_hp}`,
        `🛵 *Tipe Motor*: ${dto.tipe_motor || '-'}`,
        `🏪 *Metode Layanan*: ${metodeLayananStr}`,
        `📅 *Jadwal Ambil / Pasang*: ${dto.tanggal_booking} — Pukul ${dto.jam_booking} WIB`,
        '━━━━━━━━━━━━━━━━━━━━━',
        '📑 *Rincian Suku Cadang*:',
        itemsList,
        '━━━━━━━━━━━━━━━━━━━━━',
        `💰 *Estimasi Total*: *Rp ${totalFormatted}*`,
        `📝 *Catatan Pemesan*: ${dto.detail_lainnya || '-'}`,
        '━━━━━━━━━━━━━━━━━━━━━',
        '⚡ *Status*: MENUNGGU KONFIRMASI (PENDING)',
        `🌐 *Kelola di Portal Admin*:\n${adminDashboardUrl}`,
        '━━━━━━━━━━━━━━━━━━━━━',
        '_Pesan otomatis real-time dari Sistem Web Bengkel AS Putra_',
      ].join('\n');
    }

    // Servis Booking
    return [
      '🚨 *NOTIFIKASI BOOKING SERVIS BARU* 🚨',
      '*AHASS AS PUTRA RAHMAT (10870)*',
      '━━━━━━━━━━━━━━━━━━━━━',
      `📋 *No. Tiket*: ${dto.ticket_no}`,
      `👤 *Nama Pelanggan*: ${dto.nama_customer}`,
      `📱 *No. WhatsApp Pelanggan*: ${dto.no_hp}`,
      `🛵 *Tipe Motor*: ${dto.tipe_motor || '-'}`,
      `🔢 *Plat Nomor*: ${dto.plat_kendaraan || '-'}`,
      `⚙️ *No. Mesin*: ${dto.no_mesin || '-'}`,
      `📅 *Jadwal Servis*: ${dto.tanggal_booking} — Pukul ${dto.jam_booking} WIB`,
      `🛠️ *Paket Servis*: ${dto.jenis_servis}`,
      `📝 *Keluhan / Catatan*: ${dto.detail_lainnya || '-'}`,
      '━━━━━━━━━━━━━━━━━━━━━',
      '⚡ *Status*: MENUNGGU KONFIRMASI (PENDING)',
      `🌐 *Kelola di Portal Admin*:\n${adminDashboardUrl}`,
      '━━━━━━━━━━━━━━━━━━━━━',
      '_Pesan otomatis real-time dari Sistem Web Bengkel AS Putra_',
    ].join('\n');
  }

  /**
   * Dispatches WhatsApp notification directly to Admin WA number in real-time.
   * Supports:
   * 1. Fonnte (FONNTE_TOKEN / WA_API_TOKEN)
   * 2. Custom WA Gateway Webhook (WA_GATEWAY_URL)
   * 3. Safe fallback simulation when token is not configured yet.
   */
  public static async sendAdminBookingNotification(dto: SendBookingNotificationDTO): Promise<boolean> {
    const rawAdminPhone = process.env.ADMIN_WA_NUMBER || process.env.NEXT_PUBLIC_WA_NUMBER || '6281111116408';
    const targetPhone = this.normalizePhoneNumber(rawAdminPhone);
    const message = this.formatBookingNotificationMessage(dto);

    const fonnteToken = process.env.FONNTE_TOKEN || process.env.WA_API_TOKEN;
    const customGatewayUrl = process.env.WA_GATEWAY_URL;

    // 1. Send via Fonnte Gateway (Standard Indonesian WA API)
    if (fonnteToken) {
      try {
        const response = await fetch('https://api.fonnte.com/send', {
          method: 'POST',
          headers: {
            Authorization: fonnteToken.trim(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            target: targetPhone,
            message,
          }),
        });

        if (!response.ok) {
          const errText = await response.text();
          console.warn(`[WhatsAppService] Fonnte API dispatch error (HTTP ${response.status}): ${errText}`);
          return false;
        }

        interface FonnteResponse {
          status?: boolean;
          reason?: string;
        }
        const resData = (await response.json().catch(() => null)) as FonnteResponse | null;
        console.log(`[WhatsAppService] WA notification sent via Fonnte to admin ${targetPhone} (Ticket: ${dto.ticket_no})`);
        return Boolean(resData?.status ?? true);
      } catch (err) {
        console.error('[WhatsAppService] Error dispatching to Fonnte:', err);
        return false;
      }
    }

    // 2. Send via Custom Gateway / Webhook if configured
    if (customGatewayUrl) {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (fonnteToken) {
          headers['Authorization'] = `Bearer ${fonnteToken.trim()}`;
        }

        const response = await fetch(customGatewayUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            target: targetPhone,
            phone: targetPhone,
            message,
            ticket_no: dto.ticket_no,
          }),
        });

        if (!response.ok) {
          const errText = await response.text();
          console.warn(`[WhatsAppService] Custom gateway error (HTTP ${response.status}): ${errText}`);
          return false;
        }

        console.log(`[WhatsAppService] WA notification sent via custom gateway to admin ${targetPhone} (Ticket: ${dto.ticket_no})`);
        return true;
      } catch (err) {
        console.error('[WhatsAppService] Error dispatching to custom WA gateway:', err);
        return false;
      }
    }

    // 3. Fallback simulation (No token yet in development or initial setup)
    console.info(
      `[WhatsAppService] (Simulated) Real-time WA notification ready for Admin (${targetPhone}):\n${message}\n[Tip: Isi FONNTE_TOKEN di backend/.env untuk pengiriman WA langsung ke handphone admin]`
    );
    return true;
  }
}
