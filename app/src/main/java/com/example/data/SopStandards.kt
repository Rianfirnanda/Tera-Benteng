package com.example.data

data class SopStep(
    val no: Int,
    val tahapan: String,
    val waktu: String,
    val prosedur: String
)

data class QrSopPreset(
    val id: String,
    val label: String,
    val division: Division,
    val frequency: TaskFrequency,
    val scheduleWindow: String,
    val proofMode: ProofMode,
    val checklistItems: List<String>
)

data class ShiftSopReminder(
    val apelLabel: String,
    val targetLabel: String
)

object SopStandards {
    val cleaningSteps: List<SopStep> = listOf(
        SopStep(
            1,
            "Apel & Persiapan Alat",
            "15 menit sebelum shift",
            "Memakai seragam lengkap, tanda pengenal, dan APD (sarung tangan, masker). Memeriksa stok chemical, kain lap mikrofiber, dan mesin pembersih. Melakukan Check-in aplikasi."
        ),
        SopStep(
            2,
            "General Cleaning Pagi",
            "06.30 – 08.30 WIB",
            "Prioritas area publik (Lobi, Koridor Utama, Toilet, Ruang Pimpinan). Memindai QR ruangan, dusting, menyapu, mengepel, mengosongkan tempat sampah, dan mengunggah foto akhir."
        ),
        SopStep(
            3,
            "Mobile Stand-by & Toilet Check",
            "Setiap 1 jam sekali",
            "Memeriksa kebersihan, aroma, ketersediaan tisu/sabun, dan kekeringan lantai toilet. Memindai QR Toilet setiap jam dan mengunggah foto wastafel/lantai."
        ),
        SopStep(
            4,
            "Respon Keluhan / Reject",
            "Maks. 15 mnt respon (≤ 30 mnt selesai)",
            "Segera menuju lokasi saat menerima notifikasi tiket kotor atau Reject Supervisor. Menyelesaikan pembersihan dan mengunggah foto perbaikan maksimal dalam 30 menit."
        ),
        SopStep(
            5,
            "Pembersihan Alat & Check-Out",
            "15 menit sebelum pulang",
            "Mencuci kain pel/lap, menata peralatan di ruang janitor, memastikan tidak ada sampah tertinggal, lalu melakukan Check-out di aplikasi."
        )
    )

    val securitySteps: List<SopStep> = listOf(
        SopStep(
            1,
            "Serah Terima Shift",
            "15 menit sebelum shift",
            "Melaksanakan apel pergantian jaga, memeriksa buku mutasi, mengecek jumlah kunci ruangan, HT, senter, dan inventaris pos. Melakukan Check-in GPS di pos jaga."
        ),
        SopStep(
            2,
            "Penjagaan Akses & Tamu",
            "Kontinu (Jam Kerja)",
            "Menerapkan 3S (Senyum, Sapa, Salam), memeriksa barang bawaan mencurigakan, menginput data tamu/kurir ke Logbook Digital, dan menukar kartu identitas dengan Visitor Pass."
        ),
        SopStep(
            3,
            "Patroli Rutin (Guard Tour)",
            "Per 2 jam (Siang) / Per 1 jam (Malam)",
            "Menyusuri seluruh titik patroli sesuai urutan rute, memindai tag QR, memeriksa segel pintu, lampu, panel listrik, keran air, serta memotret kondisi area."
        ),
        SopStep(
            4,
            "Penanganan Insiden & Darurat",
            "Seketika saat kejadian",
            "Mengamankan lokasi kejadian, menekan tombol SOS / Lapor Insiden di aplikasi, mendokumentasikan foto/kronologi, dan berkoordinasi dengan Danru/Manajemen Gedung."
        ),
        SopStep(
            5,
            "Penguncian Gedung & Check-Out",
            "Akhir Jam Operasional",
            "Memastikan seluruh pintu akses terkunci rapat, perangkat elektronik yang tidak terpakai telah dimatikan, mengisi laporan akhir shift, dan melakukan Check-out."
        )
    )

    val qrPresets: List<QrSopPreset> = listOf(
        QrSopPreset(
            id = "cs-general-pagi",
            label = "General Cleaning Pagi",
            division = Division.CLEANING,
            frequency = TaskFrequency.DAILY,
            scheduleWindow = "06.30 - 08.30 WIB",
            proofMode = ProofMode.AFTER_ONLY,
            checklistItems = listOf(
                "Membersihkan debu (dusting) meja & permukaan",
                "Menyapu dan mengepel lantai ruangan",
                "Mengosongkan tempat sampah",
                "Memastikan area publik rapi dan bersih"
            )
        ),
        QrSopPreset(
            id = "cs-toilet-hourly",
            label = "Toilet Check (1 Jam)",
            division = Division.CLEANING,
            frequency = TaskFrequency.HOURLY,
            scheduleWindow = "Setiap 1 jam (07.00 - 15.00 WIB)",
            proofMode = ProofMode.AFTER_ONLY,
            checklistItems = listOf(
                "Memeriksa kebersihan dan aroma ruangan",
                "Memeriksa ketersediaan tisu dan sabun",
                "Memeriksa kekeringan lantai toilet",
                "Mengunggah foto bukti wastafel dan lantai"
            )
        ),
        QrSopPreset(
            id = "cs-reject-sla",
            label = "Respon Keluhan (≤ 30 mnt)",
            division = Division.CLEANING,
            frequency = TaskFrequency.DAILY,
            scheduleWindow = "Respon ≤ 15 mnt • Selesai ≤ 30 mnt",
            proofMode = ProofMode.BEFORE_AFTER,
            checklistItems = listOf(
                "Tiba di lokasi maksimal 15 menit",
                "Dokumentasikan kondisi awal (foto Sebelum)",
                "Lakukan pembersihan perbaikan sesuai standar",
                "Unggah foto perbaikan (foto Sesudah) ≤ 30 menit"
            )
        ),
        QrSopPreset(
            id = "sec-patrol-siang",
            label = "Patroli Siang (2 Jam)",
            division = Division.SECURITY,
            frequency = TaskFrequency.PATROL_2H,
            scheduleWindow = "Per 2 jam • Siang (07.00 - 19.00 WIB)",
            proofMode = ProofMode.AFTER_ONLY,
            checklistItems = listOf(
                "Memeriksa segel dan kunci pintu akses",
                "Memeriksa kondisi lampu penerangan",
                "Memeriksa panel listrik dan keran air",
                "Memotret kondisi aktual area patroli"
            )
        ),
        QrSopPreset(
            id = "sec-patrol-malam",
            label = "Patroli Malam (1 Jam)",
            division = Division.SECURITY,
            frequency = TaskFrequency.HOURLY,
            scheduleWindow = "Per 1 jam • Malam (19.00 - 07.00 WIB)",
            proofMode = ProofMode.AFTER_ONLY,
            checklistItems = listOf(
                "Memeriksa segel dan kunci seluruh akses",
                "Memeriksa lampu, panel listrik, dan keran air",
                "Memastikan titik rawan aman dan steril",
                "Memotret kondisi aktual area patroli malam"
            )
        ),
        QrSopPreset(
            id = "sec-akses-tamu",
            label = "Akses & Tamu (Kontinu)",
            division = Division.SECURITY,
            frequency = TaskFrequency.DAILY,
            scheduleWindow = "Kontinu (Jam Kerja)",
            proofMode = ProofMode.AFTER_ONLY,
            checklistItems = listOf(
                "Menerapkan 3S (Senyum, Sapa, Salam)",
                "Memeriksa barang bawaan mencurigakan",
                "Menginput data tamu/kurir ke Logbook Digital",
                "Menukar kartu identitas dengan Visitor Pass"
            )
        ),
        QrSopPreset(
            id = "sec-penguncian",
            label = "Penguncian Gedung",
            division = Division.SECURITY,
            frequency = TaskFrequency.DAILY,
            scheduleWindow = "Akhir Jam Operasional",
            proofMode = ProofMode.AFTER_ONLY,
            checklistItems = listOf(
                "Memastikan seluruh pintu akses terkunci rapat",
                "Mematikan perangkat elektronik tak terpakai",
                "Memeriksa panel listrik dan keran air",
                "Mengisi laporan akhir shift dan Check-out"
            )
        )
    )

    private val timeRegex = Regex("""(\d{1,2})[.:](\d{2})""")

    fun minus15MinLabel(timeRange: String): String? {
        val m = timeRegex.find(timeRange) ?: return null
        val h = m.groupValues[1].toIntOrNull() ?: return null
        val min = m.groupValues[2].toIntOrNull() ?: return null
        var total = h * 60 + min - 15
        if (total < 0) total += 24 * 60
        val rh = ((total / 60) % 24).toString().padStart(2, '0')
        val rm = (total % 60).toString().padStart(2, '0')
        return "$rh.$rm WIB"
    }

    fun shiftReminder(division: Division, shiftName: String, timeRange: String): ShiftSopReminder {
        val t15 = minus15MinLabel(timeRange)
        val isNight = shiftName.contains("malam", ignoreCase = true) || timeRange.trim().startsWith("23")
        return if (division == Division.SECURITY) {
            val patrol = if (isNight) "Patroli per 1 jam (Malam)" else "Patroli per 2 jam (Siang)"
            ShiftSopReminder(
                apelLabel = if (t15 != null) "Serah terima $t15 (T-15 mnt)" else "Serah terima T-15 mnt",
                targetLabel = "$patrol • Akses & Penguncian"
            )
        } else {
            ShiftSopReminder(
                apelLabel = if (t15 != null) "Apel & alat $t15 (T-15 mnt)" else "Apel & alat T-15 mnt",
                targetLabel = "Gen. Cleaning 06.30–08.30 • Toilet Check/1 jam"
            )
        }
    }
}
