import { Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { validateUpdateBookingStatus } from '../validators/booking.validator';
import { rbac } from '../middleware/rbac.middleware';

const router = Router();

// Khusus role CRM (bisa juga diakses ADMIN & KEPALA_BENGKEL)
router.get('/bookings/export', rbac(['CRM', 'ADMIN', 'KEPALA_BENGKEL']), BookingController.exportExcelCrm);
router.get('/bookings', rbac(['CRM', 'ADMIN', 'KEPALA_BENGKEL']), BookingController.getListCrm);
router.get('/bookings/:id', rbac(['CRM', 'ADMIN', 'KEPALA_BENGKEL']), BookingController.getDetailCrm);
router.patch('/bookings/:id/status', rbac(['CRM', 'ADMIN', 'KEPALA_BENGKEL']), validateUpdateBookingStatus, BookingController.updateStatus);

export default router;
