---
name: spec-tasks
description: Memecah design.md menjadi tasks.md yang statusnya bisa dilacak, sebagai fase ketiga alur spec-driven
disable-model-invocation: true
---

Slug fitur: $0

1. Baca `requirements.md` dan `design.md` di `docs/specs/$0/`. Kalau design
   belum ada, berhenti dan sarankan /spec-design dulu.
2. Tulis `docs/specs/$0/tasks.md` mengikuti konvensi
   `docs/visual-overhaul-tasks.md` — status pengerjaan dan review **dipisah**:

   # Tasks — <Nama Fitur>

   Kolom **Status** dan **Hasil** diisi Claude. Kolom **Review** hanya diisi
   Nadhif — itulah yang menentukan sebuah task benar-benar selesai.

   | Simbol | Status pengerjaan (diisi Claude) | Review (diisi Nadhif) |
   | --- | --- | --- |
   | ⬜ | Belum dikerjakan | Belum direview |
   | 🔄 | Sedang dikerjakan | — |
   | ✅ | Selesai dikerjakan | Diterima, task selesai |
   | ❌ | Gagal / diblokir | Ditolak, perlu revisi |
   | ⚠️ | Selesai dengan catatan | Diterima bersyarat |

   ## T1 — <judul singkat>
   - **Status:** ⬜
   - **Review:** ⬜
   - **Memenuhi:** R1, R3
   - **Berkas:** `src/...`
   - **Bergantung pada:** —
   - **Detail:** apa yang dikerjakan
   - **Selesai bila:** kriteria terukur — perintah apa yang lulus
   - **Hasil:** (diisi setelah dikerjakan)

3. Aturan pemecahan: tiap task harus bisa diselesaikan dan diverifikasi secara
   mandiri. Cantumkan dependensi supaya task yang independen bisa dijalankan
   paralel lewat subagent.
4. Task terakhir selalu verifikasi menyeluruh: `npm run check`, ditambah
   `npm run balance` bila aturan simulasi tersentuh.
5. Setelah selesai, **BERHENTI** dan minta persetujuan.
