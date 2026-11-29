"use client";

import { HeartHandshake } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import CustomerSurveyManager from "@/components/admin/CustomerSurveyManager";

export default function AdminSurveyPage() {
  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
      <AdminPageHeader
        title="Survey Kepuasan Pelanggan (CSAT)"
        subtitle="Manajemen dan pengiriman kuisioner kepuasan servis via WhatsApp untuk konsumen Daya Auto, Walk-in, dan Website."
        breadcrumb="Survey Kepuasan"
        icon={HeartHandshake}
      />

      <CustomerSurveyManager />
    </div>
  );
}
