# Frencision — Audit & Roadmap

> Hasil audit teknis prototipe + usulan arah stack dan urutan kerja.
> Ditulis 31 Juli 2026. Status: **usulan, belum final** — Fase 2 masih menunggu keputusan tim.
>
> Fase 0 sudah selesai; status per item ada di [§4 Roadmap](#4-roadmap). Angka
> strategi di [§1.1](#11-pilihan-pemain-hampir-tidak-berpengaruh) berasal dari audit
> awal dan sudah **terbantah** oleh harness yang sekarang — lihat `HANDOFF.md`.

---

## TL;DR

| # | Temuan | Sifat |
|---|---|---|
| 1 | Pilihan pemain hampir tidak memengaruhi hasil permainan | 🎯 Lubang desain |
| 2 | Win rate 1–2%, dunia menyusut alih-alih tumbuh | 🎯 Lubang desain |
| 3 | 96% CPU habis di satu fungsi; perbaikannya ~40 baris, 165× lebih cepat | 🔧 Teknis |

**Usulan urutan kerja:** perbaiki engine dulu (framework-independent, tidak akan terbuang), baru migrasi UI. Aturan game dibahas terpisah karena itu keputusan bersama, bukan tugas teknis.

---

## 1. Temuan

### 1.1 Pilihan pemain hampir tidak berpengaruh

Diuji dengan 500 run per strategi, dijalankan headless:

| Strategi | Hari bertahan | Purge dilewati (butuh 13) | Menang |
|---|---:|---:|---:|
| Pilih influence tertinggi | 33,1 | 2,33 | 1,6% |
| Pilih influence **terendah** | 31,7 | 2,18 | 1,4% |
| **Selalu skip (tidak main)** | 31,7 | 2,17 | 0,0% |

Main optimal, main asal, dan tidak main sama sekali menghasilkan angka yang nyaris identik.

**Penyebabnya ada di kode.** `score` pemain hanya berubah di satu tempat:

```js
// src/engine.js:593 — di dalam applyShock()
if (node) node.score += delta;
```

Berteman tidak menambah score sama sekali, padahal purge menyeleksi murni berdasarkan score. Jadi secara mekanis, siapa yang kamu temani tidak memengaruhi kelangsungan hidupmu — hanya menggeser kasta dan memperbesar peluang kena radius shock.

> ⚠️ **Ini bukan bug.** Kodenya berjalan persis seperti yang ditulis. Yang belum ada adalah *aturan yang menghubungkan pertemanan ke kelangsungan hidup* — dan itu keputusan desain, bukan patch. Pertanyaan yang perlu dijawab bersama: **score pemain naik dari apa?**

Catatan kecil: atribut `friendly` di-generate untuk setiap node tapi tidak dipakai apa pun kecuali mengurutkan daftar pilihan (`engine.js:520`). Vestigial.

### 1.2 Win rate 1–2%, dunia menyusut

Rata-rata pemain hanya melewati 2,5 dari 13 purge yang dibutuhkan untuk mencapai ending.

Purge aturan median membunuh ~50% jaringan setiap 10 hari, sementara `growth()` maksimal menambah 5 orang per hari. Hasilnya dunia tidak pernah tumbuh — di beberapa run jaringan menyusut sampai **3 node**. Dunia yang seharusnya terasa hidup justru mengecil.

### 1.3 Bottleneck performa: struktur data, bukan bahasa

Profiling CPU (`node --cpu-prof`, skenario 40 hari):

```
82,4%  neighbors()            src/graph.js:66
13,9%  nodesWithinDistance()  src/engine.js:113   ← ini pun memanggil neighbors()
 2,3%  garbage collector
```

**96% waktu habis di satu fungsi.** Penyebabnya: edge disimpan sebagai `Set` berisi string `"3-7"`, jadi setiap kali mencari tetangga satu node, kode men-scan **seluruh** edge lalu `key.split('-').map(Number)` — membuat dua array object per edge, setiap panggilan.

```js
// src/graph.js:67 — dipanggil ribuan kali per hari simulasi
export function neighbors(graph, id) {
  const out = [];
  for (const key of graph.edges) {              // scan SEMUA edge
    const [a, b] = key.split('-').map(Number);  // parsing string tiap kali
    if (a === id) out.push(b);
    else if (b === id) out.push(a);
  }
  return out;
}
```

Prototipe pengganti memakai adjacency list (~40 baris, API publik identik, tes `verify_passive_friends.js` yang ada tetap lulus tanpa diubah):

| Skenario sama, 40 hari, ~110 node / ~1.500 edge | Waktu |
|---|---:|
| Sekarang (scan edge-set) | 5.132 ms |
| Adjacency list | 31 ms |
| | **165× lebih cepat** |

---

## 2. Soal WebAssembly

Ide @Nadhif tidak salah — hanya kecepatan dua langkah.

Bottleneck-nya struktur data, bukan bahasa. WASM di atas algoritma yang sama realistisnya hanya memberi 2–5×, sementara mengganti struktur data memberi 165× tanpa toolchain tambahan.

**Tapi jalan ke WASM tetap terbuka, dan tidak ada kerjaan yang terbuang:**

```
adjacency list  →  Struct-of-Arrays (TypedArray)  →  WASM (kalau masih mentok)
      ↑                        ↑
   sekarang            prasyarat WASM,
                    tapi sudah cepat sendiri di JS
```

Sekarang data disimpan sebagai *Array of Structs*. Langkah berikutnya adalah *Struct of Arrays*:

```js
// Sekarang
nodes = Map<id, { id, category, score, friendly, job, x, y }>

// Nanti
score    = Float64Array(N)
category = Uint8Array(N)
job      = Uint16Array(N)   // index ke tabel string
```

**Catatan penting untuk @Ferio soal "parameter sebanyak mungkin":** banyak field justru membuat WASM *lebih mahal*, bukan lebih menguntungkan. Data numerik (`i32`/`f64`) menyeberangi boundary JS↔WASM dengan biaya nol — masuk langsung ke stack. Tapi objek, string, dan array bersarang harus diserialisasi ke linear memory dan disalin. Yang membuat WASM layak adalah **volume komputasi numerik**, bukan kekayaan skema. Karena itu SoA dulu — setelah itu baru terlihat WASM perlu atau tidak.

---

## 3. Usulan stack

**React + Vite + TypeScript + Tailwind v4 + shadcn/ui**

| Lapisan | Keputusan | Alasan |
|---|---|---|
| Bahasa | **TypeScript** | Prioritas tertinggi. 2.100 baris simulasi tanpa tipe, kasta hanya string telanjang (`'The Stable'`) — satu typo = bug senyap |
| Build | **Vite** (bukan Next.js) | Game ini interaktif penuh, SSR/RSC Next tidak terpakai — semua komponen akan jadi `"use client"`. Vite: workflow Pages yang ada tinggal diubah ~3 baris, plus Vitest ikut sekalian |
| UI | **React** | Ekosistem paling luas, familiar untuk tim |
| Styling | **Tailwind v4 + shadcn/ui** | Didukung resmi di Vite. shadcn = copy-paste komponen (Radix + Tailwind) ke repo, bukan dependency — bebas dimodifikasi |
| State | **`useSyncExternalStore`**, tanpa Redux/Zustand | Engine sudah jadi store-nya. Store kedua = duplikasi state + bug sinkronisasi |
| Engine | **TS polos di `src/engine/`** — nol React, nol DOM | Aset terbesar proyek ini. Lihat di bawah |
| Hosting | **Client-side**, GitHub Pages | Server belum melindungi apa pun untuk game single-player |

### Prinsip yang tidak boleh dilanggar

**Engine tidak boleh tahu framework apa pun.** Lapisan UI adalah *observer* dari state simulasi — boleh mengirim input, tapi simulasi tidak boleh tahu input itu datang dari tombol, dari jaringan, atau dari skrip tes.

`src/engine.js` **sudah memenuhi ini hari ini** — itu sebabnya seluruh audit di dokumen ini bisa dilakukan dengan menjalankan 2.000 simulasi headless di Node tanpa mengubah satu baris pun. Framework boleh berganti kapan saja; engine jangan ikut terseret.

### Setup

Vite + TypeScript **sudah terpasang** di repo ini (lihat catatan Fase 1 di bawah),
jadi jangan scaffold proyek baru — repo yang ada tinggal ditambahi React:

```bash
npm install react react-dom @vitejs/plugin-react
npm install -D @types/react @types/react-dom
npm install tailwindcss @tailwindcss/vite
npx shadcn@latest init
npx shadcn@latest add button card dialog
```

---

## 4. Roadmap

> ⚠️ **Urutan itu penting.** Perbaiki engine dulu, baru migrasi UI. Kalau mengganti stack bersamaan dengan mengubah aturan game, saat ada yang rusak kita tidak akan tahu penyebabnya yang mana. Kerjaan engine framework-independent, jadi aman dikerjakan duluan dan tidak akan terbuang.

### Fase 0 — fondasi engine ✅

*Diambil Econ. Blocking untuk pekerjaan lain. **Selesai.***

- [x] **0.1** `graph.js` → adjacency list *(prototipe + benchmark sudah jadi)*
- [x] **0.2** Seeded RNG — `Math.random()` sekarang tersebar di 4 file, jadi tidak ada bug yang bisa direproduksi dan tidak ada balancing yang bisa dipercaya
- [x] **0.3** Harness balancing headless → sambungkan ke `npm test`, supaya tiap perubahan aturan bisa langsung diukur dampaknya
- [x] **0.4** Migrasi engine ke TypeScript + tipe untuk `Caste` / `Node` / `Params` *(dinamai `GraphNode` — DOM sudah memakai `Node`)*
- [x] **0.5** Pisahkan teks narasi dari `engine.js` ke tabel template, supaya konten bisa digarap paralel tanpa menyentuh mesin

> ~~📌 Catatan: README saat ini mengklaim game ini *"deterministic per step"*. Itu tidak benar hari ini — akan benar setelah 0.2.~~ Sudah benar sejak 0.2, dan dijaga tes.

### Fase 1 — stack & UI

*Setelah Fase 0 selesai.*

> ⚠️ **Sebagian sudah tertarik ke depan.** TypeScript butuh langkah build, sementara repo ini tadinya jalan tanpa build sama sekali. Daripada memasang `tsc` sementara lalu menggantinya di sini, Vite dipasang sekaligus di 0.4 — jadi tidak ada konfigurasi yang dikerjakan dua kali. Yang **belum** dikerjakan dari 1.1 adalah bagian React-nya.

- [ ] **1.1** Setup Vite + React + Tailwind v4 + shadcn; engine dipindah ke `src/engine/` sebagai modul murni
  - [x] Vite + TypeScript (`vite.config.ts`, `tsconfig.json`, `base: './'` untuk subpath Pages)
  - [ ] React + Tailwind v4 + shadcn
  - [ ] Engine dipindah ke `src/engine/` — sekarang masih `src/*.ts` bercampur berkas UI
- [ ] **1.2** Adaptor engine→UI pakai `useSyncExternalStore` (engine tetap satu-satunya sumber kebenaran)
- [ ] **1.3** Migrasi UI existing ke komponen shadcn — `app.js`, `rendering.js`, `layout.js`, `charts.js`, `analytics.js` masih JavaScript polos
- [ ] **1.4** Canvas graf: bungkus di `ref`, di luar render cycle React — jangan sampai loop `requestAnimationFrame` tertarik ke state React
- [ ] **1.5** Rombak layout — bahas dulu *pemain perlu melihat informasi apa*; polesan visual menunggu stack final supaya tidak dikerjakan dua kali
- [x] **1.6** Update `.github/workflows/pages.yml` untuk deploy folder `dist/` *(ikut tertarik ke depan — begitu engine jadi `.ts`, meng-upload repo apa adanya akan menyajikan `index.html` yang meminta berkas `.ts` ke browser)*

### Fase 2 — menunggu keputusan tim

*Belum diambil siapa pun. Ini keputusan desain, bukan tugas teknis.*

- [ ] Score pemain naik dari apa? → [temuan 1.1](#11-pilihan-pemain-hampir-tidak-berpengaruh)
- [ ] Kalibrasi purge vs growth sampai win rate masuk akal → [temuan 1.2](#12-win-rate-12-dunia-menyusut)

### Ditunda

- **WASM** — tunggu hasil pengukuran setelah SoA
- **Backend / login** — belum ada yang perlu dilindungi

---

## 5. Keputusan yang perlu diambil bersama

| Topik | Perlu diputuskan | Status |
|---|---|---|
| Scoring pemain | Score naik dari apa? Ini menentukan apakah pilihan pemain berarti | ⏳ Belum dibahas |
| Target win rate | Berapa yang masuk akal? Sekarang 1–2% | ⏳ Belum dibahas |
| Branch protection | `main` auto-deploy ke Pages tiap push, dan akses tim sudah editor — sekarang push langsung ke `main` = langsung live tanpa review. Usul: wajibkan PR | ⏳ Usulan |
| Visualisasi graf | Usul: pertahankan sebagai *debug/investigation view* di balik toggle, bukan interface utama | ⏳ Usulan |

---

## Lampiran — cara mereproduksi angka di dokumen ini

Semua pengujian dijalankan headless di Node, mengimpor `src/engine.js` apa adanya tanpa modifikasi.

| Angka | Metode |
|---|---|
| Tabel strategi (1.1) | 500 run per strategi, parameter default lobby (`zMax 5, edges 2, pick 7, shock 3, purge 10, budget 10`) |
| Profil CPU (1.3) | `node --cpu-prof`, 40 hari, purge dimatikan agar graf tumbuh |
| Benchmark 165× (1.3) | Median dari 5 run, skenario identik, membandingkan `src/graph.js` vs prototipe adjacency list |

Skrip-skripnya akan masuk repo bersama PR Fase 0.3 sebagai harness permanen, supaya siapa pun bisa menjalankan ulang dan memverifikasi.
