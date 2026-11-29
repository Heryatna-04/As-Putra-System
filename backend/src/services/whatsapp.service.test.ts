import 'dotenv/config';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WhatsAppService } from './whatsapp.service';

describe('WhatsAppService Tests', () => {
  describe('normalizePhoneNumber', () => {
    it('should convert standard 08 Indonesian numbers to 628', () => {
      const normalized = WhatsAppService.normalizePhoneNumber('081111116408');
      assert.strictEqual(normalized, '6281111116408');
    });

    it('should handle numbers with country code and plus sign', () => {
      const normalized = WhatsAppService.normalizePhoneNumber('+6281234567890');
      assert.strictEqual(normalized, '6281234567890');
    });

    it('should strip dashes and whitespaces', () => {
      const normalized = WhatsAppService.normalizePhoneNumber('  0812-3456-7890  ');
      assert.strictEqual(normalized, '6281234567890');
    });

    it('should keep existing 62 prefix intact', () => {
      const normalized = WhatsAppService.normalizePhoneNumber('6281987654321');
      assert.strictEqual(normalized, '6281987654321');
    });

    it('should fallback to default admin phone for empty or non-numeric input', () => {
      const normalized = WhatsAppService.normalizePhoneNumber('   ');
      assert.strictEqual(normalized, '6281111116408');
    });
  });

  describe('formatBookingNotificationMessage', () => {
    it('should format a complete service booking notification message for admin', () => {
      const msg = WhatsAppService.formatBookingNotificationMessage({
        ticket_no: 'SRV-20261122-0001',
        nama_customer: 'Ahmad Fadillah',
        no_hp: '081234567890',
        plat_kendaraan: 'E 1234 YZ',
        no_mesin: 'JMH123456',
        tipe_motor: 'Vario 160',
        tanggal_booking: '2026-11-25',
        jam_booking: '09:00',
        jenis_servis: 'Paket Servis Lengkap',
        detail_lainnya: 'Tarikan motor agak berat saat tanjakan',
        tipe_booking: 'SERVIS',
      });

      assert.ok(msg.includes('SRV-20261122-0001'));
      assert.ok(msg.includes('Ahmad Fadillah'));
      assert.ok(msg.includes('081234567890'));
      assert.ok(msg.includes('Vario 160'));
      assert.ok(msg.includes('E 1234 YZ'));
      assert.ok(msg.includes('JMH123456'));
      assert.ok(msg.includes('2026-11-25'));
      assert.ok(msg.includes('09:00'));
      assert.ok(msg.includes('Paket Servis Lengkap'));
      assert.ok(msg.includes('Tarikan motor agak berat saat tanjakan'));
      assert.ok(msg.includes('/admin/bookings'));
    });

    it('should format a spare part booking notification message for admin', () => {
      const msg = WhatsAppService.formatBookingNotificationMessage({
        ticket_no: 'PRT-20261122-0002',
        nama_customer: 'Budi Santoso',
        no_hp: '081987654321',
        tipe_motor: 'Beat FI',
        tanggal_booking: '2026-11-23',
        jam_booking: '14:00',
        jenis_servis: 'Booking Suku Cadang (1 Item)',
        tipe_booking: 'SPAREPART',
        metode_layanan: 'PASANG',
        total_harga: 65000,
        items: [
          {
            part_no: '08232-2MB-K0NZ1',
            part_name: 'AHM OIL MPX2 0.8L',
            quantity: 1,
            het: 65000,
          },
        ],
      });

      assert.ok(msg.includes('PRT-20261122-0002'));
      assert.ok(msg.includes('Budi Santoso'));
      assert.ok(msg.includes('AHM OIL MPX2 0.8L'));
      assert.ok(msg.includes('08232-2MB-K0NZ1'));
      assert.ok(msg.includes('Rp 65.000'));
      assert.ok(msg.includes('Sekalian Pasang di Bengkel'));
    });
  });

  describe('sendAdminBookingNotification', () => {
    it('should resolve safely without throwing error', async () => {
      const success = await WhatsAppService.sendAdminBookingNotification({
        ticket_no: 'SRV-TEST-0001',
        nama_customer: 'Pengujian Sistem',
        no_hp: '081234567890',
        tanggal_booking: '2026-11-22',
        jam_booking: '10:00',
        jenis_servis: 'Ganti Oli Mesin Saja',
      });

      assert.strictEqual(success, true);
    });
  });
});
