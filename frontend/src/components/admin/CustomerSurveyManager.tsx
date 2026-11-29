"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Plus,
  MessageSquare,
  ExternalLink,
  Check,
  Copy,
  Trash2,
  RefreshCw,
  FileSpreadsheet,
  ClipboardPaste,
  HeartHandshake,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { DEFAULT_SURVEY_LINK, formatPhoneForWa } from "@/lib/whatsapp-followup";

export interface SurveyRecord {
  id: string;
  tanggal_service: string; // "DD/MM/YYYY" or "YYYY-MM-DD"
  no_wa: string;           // Digits only e.g. "6289662564737"
  nama_konsumen: string;   // e.g. "ATIQ BAWA ZIR"
  sumber: "Daya Auto" | "Walk-in" | "Website (Selesai)" | "Lainnya";
  link_survey: string;
  status_kirim: "BELUM" | "TERKIRIM";
  waktu_kirim?: string;
  catatan_admin?: string;
}

interface CrmSyncBooking {
  id: string;
  nama_customer?: string;
  no_hp?: string;
  no_telepon?: string;
  tanggal_booking?: string;
  catatan_admin?: string | null;
}

const STORAGE_KEY = "as_putra_csat_survey_records";

const INITIAL_SAMPLE_RECORDS: SurveyRecord[] = [
  {
    id: "sample-1",
    tanggal_service: "09/11/2026",
    no_wa: "6281234567801",
    nama_konsumen: "PELANGGAN CONTOH A",
    sumber: "Daya Auto",
    link_survey: DEFAULT_SURVEY_LINK,
    status_kirim: "BELUM",
  },
  {
    id: "sample-2",
    tanggal_service: "09/11/2026",
    no_wa: "6281234567802",
    nama_konsumen: "PELANGGAN CONTOH B",
    sumber: "Walk-in",
    link_survey: DEFAULT_SURVEY_LINK,
    status_kirim: "BELUM",
  },
  {
    id: "sample-3",
    tanggal_service: "09/11/2026",
    no_wa: "6281234567803",
    nama_konsumen: "PELANGGAN CONTOH C",
    sumber: "Daya Auto",
    link_survey: DEFAULT_SURVEY_LINK,
    status_kirim: "BELUM",
  },
];

export function buildSurveyMessage(nama: string, surveyUrl: string): string {
  const cleanNama = nama.trim() || "Kakak";
  const cleanUrl = surveyUrl.trim() || DEFAULT_SURVEY_LINK;

  return [
    `Terima kasih sudah melakukan service di AHASS kami, Kak *${cleanNama}*.`,
    "",
    "Untuk membantu kami terus meningkatkan kualitas pelayanan, mohon kesediaannya meluangkan waktu untuk mengisi kuisioner kepuasan pelanggan ini ya, Kak:",
    cleanUrl,
    "",
    "Terima kasih banyak.🙏",
  ].join("\n");
}

export default function CustomerSurveyManager() {
  const { user, token, authFetch } = useAuth();

  const [records, setRecords] = useState<SurveyRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sumberFilter, setSumberFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string>("DONE");
  const [syncDate, setSyncDate] = useState<string>("");
  const [isLoadingWebsiteBookings, setIsLoadingWebsiteBookings] = useState(false);

  // Form State
  const [formTanggal, setFormTanggal] = useState("");
  const [formNama, setFormNama] = useState("");
  const [formNoWa, setFormNoWa] = useState("");
  const [formSumber, setFormSumber] = useState<SurveyRecord["sumber"]>("Daya Auto");
  const [formLink, setFormLink] = useState<string>(DEFAULT_SURVEY_LINK);
  const [defaultSurveyUrl, setDefaultSurveyUrl] = useState<string>(DEFAULT_SURVEY_LINK);

  // Paste Textarea State
  const [pasteContent, setPasteContent] = useState("");

  // Load from LocalStorage
  useEffect(() => {
    try {
      const savedUrl = localStorage.getItem("as_putra_csat_survey_url");
      if (savedUrl && !savedUrl.includes("forms.gle/DiEsdVdhAPbSCEiq5")) {
        setDefaultSurveyUrl(savedUrl);
        setFormLink(savedUrl);
      } else {
        setDefaultSurveyUrl(DEFAULT_SURVEY_LINK);
        setFormLink(DEFAULT_SURVEY_LINK);
        try {
          localStorage.setItem("as_putra_csat_survey_url", DEFAULT_SURVEY_LINK);
        } catch {
          // ignore
        }
      }
      const savedData = localStorage.getItem(STORAGE_KEY);
      if (savedData) {
        const parsed = JSON.parse(savedData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setRecords(parsed);
          return;
        }
      }
      setRecords(INITIAL_SAMPLE_RECORDS);
    } catch {
      setRecords(INITIAL_SAMPLE_RECORDS);
    }
  }, []);

  const handleUpdateDefaultUrl = (newUrl: string) => {
    setDefaultSurveyUrl(newUrl);
    setFormLink(newUrl);
    try {
      localStorage.setItem("as_putra_csat_survey_url", newUrl);
      toast.success("Link kuisioner berhasil diperbarui");
    } catch {
      // ignore
    }
  };

  // Save to LocalStorage
  const persistRecords = useCallback((newRecords: SurveyRecord[]) => {
    setRecords(newRecords);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newRecords));
    } catch {
      // ignore
    }
  }, []);

  // Sync finished bookings from website database with cross-user persistence
  const handleSyncWebsiteBookings = useCallback(
    async (silent: boolean = false) => {
      if (!token) {
        if (!silent) toast.error("Silakan login terlebih dahulu untuk sinkronisasi data");
        return;
      }

      if (!silent) setIsLoadingWebsiteBookings(true);
      try {
        const baseUrl = process.env.NEXT_PUBLIC_API_URL || "https://backend-beta-murex-36.vercel.app/api/v1";
        const params = new URLSearchParams({ limit: "100" });
        if (syncStatus && syncStatus !== "ALL") {
          params.append("status", syncStatus);
        }
        if (syncDate) {
          params.append("tanggal_from", syncDate);
          params.append("tanggal_to", syncDate);
        }

        const res = await authFetch(`${baseUrl}/crm/bookings?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();

        if (res.ok && data.success && Array.isArray(data.data?.bookings)) {
          const bookingsList: CrmSyncBooking[] = data.data.bookings;
          if (bookingsList.length === 0) {
            if (!silent) {
              toast.error(
                `Tidak ada data booking dengan status "${syncStatus}"${syncDate ? ` pada tanggal ${syncDate}` : ""}. Pastikan tiket di menu Booking Servis sudah diubah statusnya.`
              );
            }
            return;
          }

          let addedCount = 0;
          setRecords((prev) => {
            const existingIds = new Set(prev.map((r) => r.id));
            const newEntries: SurveyRecord[] = [];

            for (const b of bookingsList) {
              const entryId = `web-${b.id}`;
              let tgl = b.tanggal_booking || new Date().toISOString().slice(0, 10);
              if (tgl.includes("-")) {
                const p = tgl.split("-");
                if (p.length === 3 && p[0].length === 4) {
                  tgl = `${p[2]}/${p[1]}/${p[0]}`;
                }
              }

              // Check if already sent in database catatan_admin!
              const note = b.catatan_admin || "";
              const isSentDb = Boolean(note.includes("WA Terkirim") || note.includes("Survey CSAT"));
              let waktuKirimDb: string | undefined = undefined;
              if (isSentDb) {
                const m = note.match(/WA Terkirim:\s*([^\]]+)/i) || note.match(/Survey CSAT[^:]*:\s*([^\]]+)/i);
                waktuKirimDb = m ? m[1].trim() : "Terkirim di Database";
              }

              if (!existingIds.has(entryId)) {
                newEntries.push({
                  id: entryId,
                  tanggal_service: tgl,
                  no_wa: formatPhoneForWa(b.no_hp || b.no_telepon),
                  nama_konsumen: b.nama_customer || "Pelanggan",
                  sumber: "Website (Selesai)",
                  link_survey: formLink || defaultSurveyUrl || DEFAULT_SURVEY_LINK,
                  status_kirim: isSentDb ? "TERKIRIM" : "BELUM",
                  waktu_kirim: waktuKirimDb,
                  catatan_admin: note,
                });
                addedCount++;
              }
            }

            // Sync updated status for existing records if database shows newly sent by other user
            const updatedPrev = prev.map((item) => {
              if (item.id.startsWith("web-")) {
                const rawId = item.id.replace("web-", "");
                const matchBooking = bookingsList.find((b) => b.id === rawId);
                if (matchBooking) {
                  const note = matchBooking.catatan_admin || "";
                  const isSentDb = Boolean(note.includes("WA Terkirim") || note.includes("Survey CSAT"));
                  if (isSentDb && item.status_kirim !== "TERKIRIM") {
                    const m = note.match(/WA Terkirim:\s*([^\]]+)/i) || note.match(/Survey CSAT[^:]*:\s*([^\]]+)/i);
                    return {
                      ...item,
                      status_kirim: "TERKIRIM" as const,
                      waktu_kirim: m ? m[1].trim() : "Terkirim di Database",
                      catatan_admin: note,
                    };
                  }
                  if (note && note !== item.catatan_admin) {
                    return {
                      ...item,
                      catatan_admin: note,
                    };
                  }
                }
              }
              return item;
            });

            const combined = [...newEntries, ...updatedPrev];
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(combined));
            } catch {
              // ignore
            }
            return combined;
          });

          if (!silent) {
            if (addedCount === 0) {
              toast.info(
                `Semua (${bookingsList.length}) data booking yang ditemukan sudah ada di daftar tabel (tidak diduplikasi).`
              );
            } else {
              toast.success(`Berhasil menarik ${addedCount} data booking dari website!`);
            }
            setIsSyncModalOpen(false);
          }
        } else {
          if (!silent) toast.error("Gagal mengambil data dari server");
        }
      } catch (err) {
        console.error(err);
        if (!silent) toast.error("Gagal sinkronisasi data dari server");
      } finally {
        if (!silent) setIsLoadingWebsiteBookings(false);
      }
    },
    [token, authFetch, syncStatus, syncDate, formLink, defaultSurveyUrl]
  );

  // Auto-sync on mount & poll every 30s to keep survey statuses synchronized across all users/devices
  useEffect(() => {
    if (!token) return;
    handleSyncWebsiteBookings(true);
    const interval = setInterval(() => {
      handleSyncWebsiteBookings(true);
    }, 30000);
    return () => clearInterval(interval);
  }, [token, handleSyncWebsiteBookings]);

  // Add Single Record
  const handleAddSingleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNama.trim()) {
      toast.error("Nama konsumen wajib diisi");
      return;
    }
    if (!formNoWa.trim()) {
      toast.error("Nomor WhatsApp wajib diisi");
      return;
    }

    const cleanPhone = formatPhoneForWa(formNoWa);
    if (!cleanPhone || cleanPhone.length < 9) {
      toast.error("Format nomor WhatsApp tidak valid");
      return;
    }

    const todayStr = formTanggal || new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    const newRecord: SurveyRecord = {
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tanggal_service: todayStr,
      no_wa: cleanPhone,
      nama_konsumen: formNama.trim().toUpperCase(),
      sumber: formSumber,
      link_survey: formLink || defaultSurveyUrl || DEFAULT_SURVEY_LINK,
      status_kirim: "BELUM",
    };

    persistRecords([newRecord, ...records]);
    toast.success(`Konsumen "${newRecord.nama_konsumen}" berhasil ditambahkan`);

    // Reset Form
    setFormNama("");
    setFormNoWa("");
    setIsAddModalOpen(false);
  };

  // Bulk Paste Record
  const handleBulkPaste = () => {
    if (!pasteContent.trim()) {
      toast.error("Tempelkan teks data terlebih dahulu");
      return;
    }

    const lines = pasteContent.trim().split(/\r?\n/);
    const parsedRecords: SurveyRecord[] = [];
    const today = new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" });

    lines.forEach((line, idx) => {
      // Split by tab (Excel copy) or multiple spaces or comma or semicolon
      let parts = line.split("\t");
      if (parts.length === 1) parts = line.split(/[,;|]/);
      if (parts.length === 1) parts = line.trim().split(/\s{2,}/);

      const cleanParts = parts.map((p) => p.trim()).filter(Boolean);
      if (cleanParts.length === 0) return;

      // Handle row format: [No, Tanggal, No_WA, Nama, ...] or [Tanggal, No_WA, Nama] or [No_WA, Nama]
      let tanggal = today;
      let noWa = "";
      let nama = "";

      if (cleanParts.length >= 4) {
        // [No, Tanggal, No_WA, Nama]
        tanggal = cleanParts[1] || today;
        noWa = formatPhoneForWa(cleanParts[2]);
        nama = cleanParts[3];
      } else if (cleanParts.length === 3) {
        // [Tanggal, No_WA, Nama]
        tanggal = cleanParts[0];
        noWa = formatPhoneForWa(cleanParts[1]);
        nama = cleanParts[2];
      } else if (cleanParts.length === 2) {
        // [No_WA, Nama]
        noWa = formatPhoneForWa(cleanParts[0]);
        nama = cleanParts[1];
      }

      if (noWa && nama) {
        parsedRecords.push({
          id: `bulk-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          tanggal_service: tanggal,
          no_wa: noWa,
          nama_konsumen: nama.toUpperCase(),
          sumber: "Daya Auto",
          link_survey: defaultSurveyUrl,
          status_kirim: "BELUM",
        });
      }
    });

    if (parsedRecords.length === 0) {
      toast.error("Gagal mengenali format teks. Pastikan minimal ada kolom Nomor WA dan Nama");
      return;
    }

    persistRecords([...parsedRecords, ...records]);
    toast.success(`Berhasil mengimpor ${parsedRecords.length} data konsumen`);
    setPasteContent("");
    setIsPasteModalOpen(false);
  };

  // Action: Mark as TERKIRIM and persist to database for cross-user synchronization
  const handleMarkSent = async (recordId: string) => {
    const nowStr = new Date().toLocaleString("id-ID", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const currentRec = records.find((r) => r.id === recordId);
    const existingNote = currentRec?.catatan_admin || "";
    const roleLabel = user?.role ? `[${user.role}]` : "Petugas";
    const logEntry = `[WA Terkirim: ${nowStr} WIB oleh ${roleLabel} (Survey CSAT)]`;
    const nextNote = existingNote ? `${existingNote}\n${logEntry}` : logEntry;

    const updated = records.map((r) =>
      r.id === recordId
        ? {
            ...r,
            status_kirim: "TERKIRIM" as const,
            waktu_kirim: nowStr,
            catatan_admin: nextNote,
          }
        : r
    );
    persistRecords(updated);

    // If website booking, persist to Supabase database so Kepala Bengkel & CRM instantly see it on their devices!
    if (recordId.startsWith("web-") && token) {
      const bookingId = recordId.replace("web-", "");
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || "https://backend-beta-murex-36.vercel.app/api/v1";
      try {
        await authFetch(`${baseUrl}/crm/bookings/${bookingId}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "DONE",
            catatan_admin: nextNote,
          }),
        });
      } catch (err) {
        console.error("Gagal mencatat log survei ke database:", err);
      }
    }
  };

  // Copy Message to Clipboard
  const handleCopyMessage = async (record: SurveyRecord) => {
    const message = buildSurveyMessage(record.nama_konsumen, record.link_survey);
    try {
      await navigator.clipboard.writeText(message);
      setCopiedId(record.id);
      toast.success("Isi pesan WhatsApp berhasil disalin");
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error("Gagal menyalin teks");
    }
  };

  // Delete Record
  const handleDeleteRecord = (id: string) => {
    const updated = records.filter((r) => r.id !== id);
    persistRecords(updated);
    toast.success("Baris berhasil dihapus");
  };

  // Export to CSV
  const handleExportCsv = () => {
    if (records.length === 0) {
      toast.error("Tidak ada data untuk diexport");
      return;
    }

    const headers = ["No", "TANGGAL SERVICE", "No WhatsApp", "Nama Konsumen", "Sumber", "Link Survey", "Status Kirim"];
    const rows = filteredRecords.map((r, i) => [
      i + 1,
      r.tanggal_service,
      `'${r.no_wa}`,
      `"${r.nama_konsumen}"`,
      r.sumber,
      r.link_survey,
      r.status_kirim,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Data_Kuisioner_Kepuasan_AS_Putra_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast.success("File CSV berhasil diexport");
  };

  // Filtered List
  const filteredRecords = records.filter((r) => {
    const matchSearch =
      searchQuery.trim() === "" ||
      r.nama_konsumen.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.no_wa.includes(searchQuery) ||
      r.tanggal_service.includes(searchQuery);

    const matchSumber = sumberFilter === "ALL" || r.sumber === sumberFilter;
    const matchStatus = statusFilter === "ALL" || r.status_kirim === statusFilter;

    return matchSearch && matchSumber && matchStatus;
  });

  const totalCount = records.length;
  const terkirimCount = records.filter((r) => r.status_kirim === "TERKIRIM").length;
  const belumCount = totalCount - terkirimCount;
  const counts = { total: totalCount, terkirim: terkirimCount, belum: belumCount };

  return (
    <div className="space-y-6 pb-16">
      {/* Top Banner & Stat Bar */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight font-display flex items-center gap-2">
                <HeartHandshake className="w-5 h-5 text-red-600" />
                Kuisioner &amp; Survey Kepuasan Servis (CSAT)
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300 border border-red-200 dark:border-red-900">
                AHASS Honda
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Kirimkan kuisioner kepuasan kepada pelanggan yang sudah servis via Website, Daya Auto, maupun Walk-in langsung.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition shadow-sm cursor-pointer"
            >
              <Plus size={14} /> + Input Servis Mandiri
            </button>
            <button
              onClick={() => setIsPasteModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
              title="Paste data langsung dari Excel/Spreadsheet"
            >
              <ClipboardPaste size={14} className="text-blue-600" /> Paste dari Excel
            </button>
            <button
              onClick={() => setIsSyncModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
              title="Tarik data pelanggan dari database booking website"
            >
              <RefreshCw size={13} className="text-emerald-600" />
              Tarik Data Website
            </button>
            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition cursor-pointer"
            >
              <FileSpreadsheet size={13} /> Export CSV
            </button>
          </div>
        </div>

        {/* Global Survey URL Config */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs bg-slate-50/70 dark:bg-slate-900/40 p-3 rounded-xl">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <span className="font-bold text-slate-700 dark:text-slate-200">Link Kuisioner:</span>
            <a
              href={defaultSurveyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 font-mono break-all"
            >
              {defaultSurveyUrl}
              <ExternalLink size={12} />
            </a>
          </div>
          <button
            onClick={() => {
              const input = prompt("Masukkan Link Google Form Kuisioner baru:", defaultSurveyUrl);
              if (input && input.trim()) handleUpdateDefaultUrl(input.trim());
            }}
            className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white underline cursor-pointer shrink-0"
          >
            Ubah Link Form
          </button>
        </div>

        {/* Metric Badges */}
        <div className="grid grid-cols-3 gap-3 mt-4">
          <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-center">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">Total Konsumen</span>
            <span className="text-lg font-bold text-slate-900 dark:text-white">{counts.total}</span>
          </div>
          <div className="bg-emerald-50/70 dark:bg-emerald-950/20 p-3 rounded-xl border border-emerald-100 dark:border-emerald-900/50 text-center">
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium block">Sudah Dikirim</span>
            <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400">{counts.terkirim}</span>
          </div>
          <div className="bg-amber-50/70 dark:bg-amber-950/20 p-3 rounded-xl border border-amber-100 dark:border-amber-900/50 text-center">
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium block">Belum Dikirim</span>
            <span className="text-lg font-bold text-amber-700 dark:text-amber-400">{counts.belum}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nama konsumen, nomor WA, tanggal..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sumber Filter */}
          <select
            value={sumberFilter}
            onChange={(e) => setSumberFilter(e.target.value)}
            className="text-xs py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-hidden"
          >
            <option value="ALL">Semua Sumber</option>
            <option value="Daya Auto">Daya Auto</option>
            <option value="Walk-in">Walk-in Langsung</option>
            <option value="Website (Selesai)">Website (Selesai)</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-hidden"
          >
            <option value="ALL">Semua Status</option>
            <option value="BELUM">Belum Dikirim</option>
            <option value="TERKIRIM">Sudah Dikirim</option>
          </select>
        </div>
      </div>

      {/* Main Table: Matches User Request Columns */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-3 text-center w-12">No</th>
                <th className="py-3 px-4 w-32">TANGGAL SERVICE</th>
                <th className="py-3 px-4 w-36">No WhatsApp</th>
                <th className="py-3 px-4 w-44">Nama Konsumen</th>
                <th className="py-3 px-3 w-28 text-center">Sumber</th>
                <th className="py-3 px-4 w-40">Link Survey</th>
                <th className="py-3 px-4 min-w-[280px]">Isi Pesan</th>
                <th className="py-3 px-4 text-center w-36">Link WhatsApp</th>
                <th className="py-3 px-2 text-center w-10">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Tidak ada data konsumen servis. Silakan klik tombol &quot;+ Input Servis Mandiri&quot; atau &quot;Paste dari Excel&quot;.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record, index) => {
                  const messageText = buildSurveyMessage(record.nama_konsumen, record.link_survey);
                  const isSent = record.status_kirim === "TERKIRIM";
                  const cleanPhone = formatPhoneForWa(record.no_wa);
                  const waUrl = cleanPhone
                    ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(messageText)}`
                    : "";

                  return (
                    <tr
                      key={record.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* No */}
                      <td className="py-3.5 px-3 text-center font-bold text-slate-500 dark:text-slate-400">
                        {index + 1}
                      </td>

                      {/* TANGGAL SERVICE */}
                      <td className="py-3.5 px-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {record.tanggal_service}
                      </td>

                      {/* No WhatsApp */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                        {record.no_wa}
                      </td>

                      {/* Nama Konsumen */}
                      <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white uppercase">
                        {record.nama_konsumen}
                      </td>

                      {/* Sumber */}
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            record.sumber === "Daya Auto"
                              ? "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                              : record.sumber === "Walk-in"
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                          }`}
                        >
                          {record.sumber}
                        </span>
                      </td>

                      {/* Link Survey */}
                      <td className="py-3.5 px-4">
                        <a
                          href={record.link_survey}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 dark:text-blue-400 hover:underline font-mono text-[11px] truncate block max-w-[140px]"
                          title={record.link_survey}
                        >
                          {record.link_survey}
                        </a>
                      </td>

                      {/* Isi Pesan (Snippet with copy button) */}
                      <td className="py-3.5 px-4">
                        <div className="relative group bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-sm">
                          <p className="line-clamp-2">{messageText}</p>
                          <button
                            onClick={() => handleCopyMessage(record)}
                            className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                          >
                            {copiedId === record.id ? (
                              <>
                                <Check size={11} className="text-emerald-600" /> Tersalin!
                              </>
                            ) : (
                              <>
                                <Copy size={11} /> Salin Pesan
                              </>
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Link WhatsApp Button */}
                      <td className="py-3.5 px-4 text-center">
                        {cleanPhone ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              handleMarkSent(record.id);
                              toast.success(`Membuka WhatsApp untuk ${record.nama_konsumen}...`);
                            }}
                            className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                              isSent
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100"
                                : "bg-emerald-600 hover:bg-emerald-700 text-white"
                            }`}
                          >
                            <MessageSquare size={13} />
                            {isSent ? "Kirim Ulang" : "Kirim WhatsApp"}
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              toast.error(`Nomor WhatsApp untuk ${record.nama_konsumen} tidak valid atau kosong`)
                            }
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-200 dark:border-slate-700"
                          >
                            <MessageSquare size={13} />
                            No WA Kosong
                          </button>
                        )}
                        {isSent && (
                          <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-1">
                            ✓ Terkirim {record.waktu_kirim ? `(${record.waktu_kirim})` : ""}
                          </span>
                        )}
                      </td>

                      {/* Delete */}
                      <td className="py-3.5 px-2 text-center">
                        <button
                          onClick={() => handleDeleteRecord(record.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition cursor-pointer"
                          title="Hapus baris"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Input Servis Mandiri */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus size={16} className="text-red-600" />
                Input Pelanggan Servis Mandiri
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSingleRecord} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tanggal Service
                </label>
                <input
                  type="text"
                  placeholder="Contoh: 09/11/2026 atau hari ini"
                  value={formTanggal}
                  onChange={(e) => setFormTanggal(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Konsumen *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: BUDI SANTOSO"
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  No. WhatsApp *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 081234567890 atau 6281234567890"
                  value={formNoWa}
                  onChange={(e) => setFormNoWa(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Otomatis dikonversi ke format 62 (contoh: 0812... menjadi 62812...)
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Sumber Servis
                </label>
                <select
                  value={formSumber}
                  onChange={(e) => setFormSumber(e.target.value as SurveyRecord["sumber"])}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="Daya Auto">Daya Auto</option>
                  <option value="Walk-in">Walk-in Langsung ke Bengkel</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Link Survey
                </label>
                <input
                  type="text"
                  value={formLink}
                  onChange={(e) => setFormLink(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-[11px]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-xs"
                >
                  Simpan &amp; Tambahkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Bulk Paste from Excel / Daya Auto */}
      {isPasteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full p-6 animate-in fade-in zoom-in-95 duration-150 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardPaste size={16} className="text-blue-600" />
                Paste Cepat dari Excel / Daya Auto
              </h3>
              <button
                onClick={() => setIsPasteModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 mt-4">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Salin baris kolom dari Excel / spreadsheet Daya Auto dan tempel langsung di bawah ini.
                Format kolom yang didukung: <br />
                <code className="text-[11px] bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded font-mono">
                  [No] [Tanggal] [No WhatsApp] [Nama Konsumen]
                </code>
              </p>

              <textarea
                rows={6}
                placeholder={`1\t09/11/2026\t6281234567801\tPELANGGAN CONTOH A\n2\t09/11/2026\t6281234567802\tPELANGGAN CONTOH B\n3\t09/11/2026\t6281234567803\tPELANGGAN CONTOH C`}
                value={pasteContent}
                onChange={(e) => setPasteContent(e.target.value)}
                className="w-full p-3 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white leading-relaxed focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
              />

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsPasteModalOpen(false)}
                  className="px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleBulkPaste}
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs"
                >
                  Proses &amp; Masukkan ke Tabel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Tarik Data Website */}
      {isSyncModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <RefreshCw size={16} className="text-emerald-600" />
                Tarik Data Booking Website
              </h3>
              <button
                type="button"
                onClick={() => setIsSyncModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Filter Status Booking
                </label>
                <select
                  value={syncStatus}
                  onChange={(e) => setSyncStatus(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium"
                >
                  <option value="DONE">Selesai (DONE) — Rekomendasi CSAT</option>
                  <option value="CONFIRMED">Dikonfirmasi (CONFIRMED)</option>
                  <option value="IN_PROGRESS">Sedang Dikerjakan (IN_PROGRESS)</option>
                  <option value="PENDING">Menunggu (PENDING)</option>
                  <option value="ALL">Semua Status Booking</option>
                </select>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  *Pilih DONE untuk menarik pelanggan yang motornya sudah beres diservis.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Filter Tanggal Servis (Opsional)
                </label>
                <input
                  type="date"
                  value={syncDate}
                  onChange={(e) => setSyncDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Kosongkan untuk menarik data terbaru tanpa batasan tanggal.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsSyncModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => handleSyncWebsiteBookings(false)}
                  disabled={isLoadingWebsiteBookings}
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw size={13} className={isLoadingWebsiteBookings ? "animate-spin" : ""} />
                  {isLoadingWebsiteBookings ? "Menarik..." : "Tarik Data Sekarang"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
