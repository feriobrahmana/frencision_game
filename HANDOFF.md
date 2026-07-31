# Handoff — masuk Fase 1 (stack & UI)

> Berkas sementara untuk mengoper konteks ke sesi baru. Fase 0 sudah tutup.
> Baca `ROADMAP.md` dulu — dokumen itu sumber rencananya, berkas ini statusnya.
> Hapus kalau Fase 1 sudah tutup.

## Prompt untuk sesi baru

```
Baca HANDOFF.md dan ROADMAP.md di repo ini.

Fase 0 (fondasi engine) sudah selesai seluruhnya, dan sebagian Fase 1 ikut
tertarik ke depan: Vite + TypeScript sudah terpasang (1.1 sebagian), dan
pages.yml sudah deploy dist/ (1.6). Sekarang lanjut Fase 1 sisanya, mulai
dari 1.1 bagian React.

Cara kerja: bertahap, satu item per kali, konfirmasi ke saya tiap tahap
sebelum lanjut. Jangan borong beberapa item sekaligus.

Sebelum mulai, verifikasi kondisi awal dulu (npm test harus 10 PASS dengan
digest 6aba9304 dan d23b8f03 utuh) — itu patokan bahwa migrasi UI nanti
tidak diam-diam mengubah perilaku engine.
```

---

## ⚠️ Baca ini duluan: semua masih uncommitted

Seluruh Fase 0 — 6 berkas engine jadi TypeScript, toolchain Vite, workflow
Pages — **belum di-commit satu pun**, dan sebagian berkas masih untracked
(`vite.config.ts`, `tsconfig.json`, `src/rng.ts`, `src/narrative.ts`, `tests/`,
berkas ini). Itu permintaan eksplisit user.

**Sebelum mulai Fase 1, tawarkan untuk commit Fase 0 dulu.** Menumpuk migrasi
React di atas migrasi TypeScript yang belum di-commit berarti kalau ada yang
rusak, tidak ada titik aman untuk kembali — dan `git diff` jadi tidak terbaca.
Keputusan tetap di user; jangan commit atau push tanpa diminta.

## Status

| Fase | Item | Status |
|---|---|---|
| 0 | 0.1 adjacency list · 0.2 seeded RNG · 0.3 harness balancing · 0.4 TypeScript · 0.5 pisah narasi | ✅ semua |
| 1 | 1.1 Vite + TypeScript | ✅ |
| 1 | 1.1 React + Tailwind v4 + shadcn | ⬜ **berikutnya** |
| 1 | 1.1 engine pindah ke `src/engine/` | ⬜ |
| 1 | 1.2 adaptor `useSyncExternalStore` | ⬜ |
| 1 | 1.3 UI existing → komponen shadcn | ⬜ |
| 1 | 1.4 canvas graf di `ref`, di luar render cycle React | ⬜ |
| 1 | 1.5 rombak layout *(bahas dulu, jangan langsung kerjakan)* | ⬜ |
| 1 | 1.6 `pages.yml` deploy `dist/` | ✅ |
| 2 | scoring pemain · kalibrasi purge/growth | ⛔ tunggu keputusan tim |

## Cara verifikasi kondisi sekarang

```bash
npm install
npm run typecheck     # tsc --noEmit, harus senyap
npm test              # ~1 detik, harus 10 baris PASS
npm run balance       # 200 dunia per strategi, ~6 detik
npm run build         # vite build → dist/, ~50 ms
npm start             # dev server
```

## Peta berkas

**TypeScript (engine)** — `src/engine.ts` `state.ts` `graph.ts` `rng.ts`
`narrative.ts` `helpers.ts`

**Masih JavaScript (UI, ini yang digarap Fase 1)** — `src/app.js`
`rendering.js` `layout.js` `charts.js` `analytics.js`, plus `index.html`
sebagai entry point Vite.

**Toolchain** — `vite.config.ts` (`base: './'`, karena Pages menyajikan dari
subpath `/frencision_game/`), `tsconfig.json` (`strict`, `erasableSyntaxOnly`,
`allowJs` + `checkJs: false` supaya berkas UI ikut diresolusi tapi belum
dicek), `.github/workflows/pages.yml` (`npm ci` → `npm run build` → upload
`dist/`).

## Lima invarian yang tidak boleh dilanggar

Empat pertama warisan Fase 0; yang kelima paling menentukan untuk Fase 1.

1. **Digest golden.** Penjaganya konstanta `golden` di `SCENARIOS`
   (`tests/determinism.test.js`), seed `"alpha"`:
   - `6aba9304` — lobby defaults, 40 hari
   - `d23b8f03` — growth (purgePeriod 999), 40 hari

   **Seluruh Fase 1 tidak boleh menggeser keduanya.** Ganti framework itu
   pekerjaan UI; kalau digest bergerak, berarti ada aturan yang ikut terseret —
   itu bug, bukan alasan meng-update nilainya. (Nilai baru hanya sah kalau
   aturan game memang sengaja diubah, dan itu Fase 2.)

2. **Engine tidak boleh menyentuh `Math.random`.** Ditegakkan oleh tes, bukan
   disiplin. Semua undian lewat `state.rng`. Dua pengecualian sah: `randomSeed()`
   di `rng.ts` (sekali per game, hasilnya dicatat) dan jitter kanvas di
   `layout.js` (kosmetik, jalan di render loop — kalau ikut menyedot stream
   simulasi, hasil simulasi jadi bergantung frame rate).

3. **`edges` Set dan `adj` Map harus sinkron.** `graph.ts` menyimpan edge dua
   kali: `edges` (kanonik, dibaca langsung `rendering.js`/`layout.js`) dan `adj`
   (indeks). Ada tes invarian khusus — dan itu perlu, karena waktu diuji-rusak,
   semua tes determinisme tetap **lulus**: bug deterministik lolos dari tes
   determinisme.

   Urutan tetangga di `adj` harus tetap sama dengan urutan hasil scan edge-set.
   Simulasi mengundi RNG dalam urutan tetangga, jadi urutan bergeser = run
   ber-seed berubah.

4. **Import menyebut berkas aslinya** — `from './graph.ts'`, bukan `'./graph.js'`.
   Node hanya *melucuti* tipe; ia tidak menulis ulang specifier, jadi `.js` akan
   dicari sebagai berkas yang tidak ada. Vite menerima keduanya, Node hanya yang
   asli — dan itulah yang membuat tes bisa meng-import sumber engine langsung
   tanpa build. Berlaku juga dari berkas `.js` (`app.js` meng-import `./engine.ts`).

5. **Engine tidak boleh tahu framework apa pun.** Lapisan UI adalah *observer*
   dari state simulasi — boleh mengirim input, tapi simulasi tidak boleh tahu
   input itu datang dari tombol, dari jaringan, atau dari skrip tes.

   Ini yang membuat 2.000 simulasi headless di Node bisa dijalankan tanpa
   mengubah satu baris engine, dan yang membuat tes Fase 0 tetap berlaku selama
   Fase 1. Praktisnya: **nol import React di `src/engine*`, nol sentuhan
   `document`/`window`.** Kalau adaptor 1.2 butuh sesuatu dari engine, tambahkan
   di sisi adaptor — jangan tanam React ke dalam engine.

## Catatan untuk item Fase 1

- **1.1 React.** Vite + TS sudah ada, jadi jangan scaffold proyek baru
  (`npm create vite` akan menimpa). Perintah yang benar ada di `ROADMAP.md` §3
  Setup. Engine pindah ke `src/engine/` sebaiknya **satu tahap terpisah** dari
  pemasangan React — dua-duanya menyentuh banyak path import sekaligus.
- **1.2 Adaptor.** Engine sudah jadi store-nya sendiri (`getSnapshot`,
  `getPrompt`, `getRawState`). Roadmap menolak Redux/Zustand dengan alasan store
  kedua = duplikasi state + bug sinkronisasi. `useSyncExternalStore` butuh
  `subscribe` — engine belum punya; itu tambahan sah di sisi engine karena tidak
  menyeret React masuk.
- **1.3 UI.** `app.js` 538 baris, mencampur baca form, render prompt, log cerita,
  dan lifecycle engine. Pecah dulu sebelum dijadikan komponen shadcn.
- **1.4 Canvas.** `rendering.js` + `layout.js` jalan di `requestAnimationFrame`.
  Bungkus di `ref`; jangan sampai loop-nya tertarik ke state React.
- **1.5 Layout.** Roadmap minta **dibahas dulu** *pemain perlu melihat informasi
  apa* sebelum dikerjakan. Jangan mulai tanpa itu.

## Utang yang diketahui (bukan bug, belum dikerjakan)

- **CI belum digating tes.** `pages.yml` menjalankan `npm run build` tapi belum
  `npm test` / `npm run typecheck`. Menambahkannya dua baris — tapi nyambung ke
  usul branch protection di `ROADMAP.md` §5 (`main` auto-deploy tiap push, tim
  sudah akses editor), jadi ditahan untuk keputusan tim.
- **Game belum pernah dibuka di browser sejak migrasi.** Yang terverifikasi: dev
  server melayani `.ts` sudah dilucuti tipenya, resolusi campur `.js`/`.ts`
  benar, bundle produksi 15 modul dengan path relatif, semua aset 200. Yang
  belum: klik-klik sungguhan. Berkas UI hanya berubah di baris `import` dan
  perilaku engine dipatok digest, jadi risikonya rendah — tapi itu bukan bukti.
  **Lakukan ini sebelum menyentuh UI**, supaya kalau ada yang rusak nanti,
  jelas rusaknya karena Fase 1 dan bukan warisan Fase 0.
- **Tiga field mati.** `analytics.js` `purgeRule` (tak pernah diisi),
  `state.lastPurge` (hanya pernah ditulis `null`, tak pernah dibaca — sengaja
  diberi tipe literal `null` supaya ketahuan), `GraphNode.type` (tak ada yang
  membacanya). `node.friendly` hanya dipakai mengurutkan daftar pilihan, seperti
  dicatat `ROADMAP.md` §1.1.
- **`GraphNode.category` sengaja `string | null`, bukan `Caste`.** `graph.ts`
  tidak tahu aturan, dan `tests/passive-friends.test.js` menyuntikkan kategori
  `'No Rule'` untuk menguji jalur pertahanan engine. Keamanan typo tetap ada:
  semua *produsen* kasta beranotasi `Caste`, lookup lewat penjaga `isCaste()`.
  Jangan "rapikan" ini jadi `Caste` — tesnya akan jadi mustahil menurut tipe.

## Preferensi user yang perlu dipatuhi

- **Bertahap + konfirmasi tiap tahap.** Jangan borong beberapa item sekaligus.
- **Hasil dibiarkan uncommitted.** User yang urus commit.
- **Anti repo bloat.** Berkas sementara/nyasar harus dibersihkan. Tes bukan
  bloat — itu izin untuk berani refaktor — tapi letaknya harus rapi (`tests/`,
  bukan root).
- **Jangan sentuh aturan main dulu.** Perubahan yang mengubah cara game bekerja
  (scoring, kalibrasi purge/growth) ditahan sampai keputusan tim. Itu Fase 2.
- User berkomunikasi dalam bahasa Indonesia; kode dan dokumen repo dalam Inggris.

## Bahan Fase 2 — temuan yang membantah angka di ROADMAP.md

Jangan dikerjakan sekarang; ini konteks supaya angka lama di `ROADMAP.md` §1.1
tidak dipakai sebagai dasar keputusan.

Harness sekarang memakai **dunia ber-seed yang sama untuk semua strategi**, jadi
variasi dunia tidak lagi mencemari sinyal. Hasil 2.000 run per strategi:

| Strategi | Hari | Purge/13 | Tembus ending |
|---|---:|---:|---:|
| Pilih influence tertinggi | 33,7 | 2,38 | **1,4% ±0,5%** |
| Pilih influence terendah | 34,5 | 2,47 | **2,7% ±0,7%** |
| Pilih acak | 34,3 | 2,46 | 2,4% ±0,7% |
| Selalu skip | 30,0 | 2,00 | 0,0% |

Audit menyimpulkan semua strategi "nyaris identik". Dengan dunia berpasangan,
sinyalnya muncul dan **arahnya terbalik**: memilih influence tertinggi adalah
yang **terburuk**, sekitar setengah dari memilih terendah, selang kepercayaan
tidak bertumpang tindih. "Terendah" dan "acak" praktis sama.

Rumusan yang lebih tepat untuk temuan 1.1 bukan "pilihan pemain tidak
berpengaruh", tapi: **satu-satunya pilihan yang berpengaruh adalah yang paling
intuitif — dan pengaruhnya menghukum.**

- **Kasta bukan mekanismenya.** Dugaan awal: berteman dengan yang berpengaruh
  menarik pemain ke The Privileged yang shock negatifnya −10 sejauh 3 hop. Data
  membantah — "terendah" justru lebih sering berakhir Privileged (2,5% vs 1,5%)
  tapi menang lebih banyak. Dugaan berikutnya, **belum diukur**: yang
  berpengaruh tinggi adalah simpul sentral, jadi berteman dengan mereka menaruh
  pemain di lebih banyak radius shock — dan shock ber-EV negatif.
- **Pemain yang tidak pernah main hanya mati saat purge**, tidak pernah di
  antaranya; semua angka harinya kelipatan `purgePeriod`. Tanpa teman, dia tak
  pernah masuk radius shock siapa pun, jadi skornya tidak bergerak sama sekali.

## Catatan lain

- Klaim README *"deterministic per step"* sekarang **benar** (sebelum 0.2 tidak),
  dan dijaga tes.
- Performa: run 40 hari 8.940 ms → **47 ms** (190×). Suite penuh dari ~3 menit
  → ~1 detik. 500 run balancing dari ~43 menit → 14,7 detik.
- Node di mesin ini v22.12, jadi `.ts` dijalankan lewat `--experimental-strip-types`
  (sudah terpasang di skrip `test` dan `balance` di `package.json`). Node 22.18+
  tidak perlu flag itu lagi.
