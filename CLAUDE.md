# Long Friendship Network Game

Game simulasi jaringan sosial berbasis web. TypeScript + React + Vite.
Orientasi lengkap ada di `docs/ringkasan-repo.md` — baca kalau butuh peta repo.

## Perintah

```bash
npm start          # Vite dev server → http://localhost:5173
npm run check      # lint + typecheck + test — jalankan sebelum push
npm test           # tiga tes headless
npm run balance    # harness balancing (jalankan sebelum & sesudah ubah aturan)
```

## Dua aturan yang tidak boleh dilanggar

1. **Keacakan simulasi selalu dari `state.rng`.** Tes `determinism` gagal kalau
   engine menyentuh `Math.random`.
2. **React tidak boleh masuk ke `src/engine/`.** Isinya TypeScript polos — tanpa
   React, tanpa `document`, tanpa `window`.

## Batas arsitektur

```
src/components/, src/rendering.js, src/layout.js   ← UI & canvas
              │  src/engine-adapter.ts   ← satu-satunya jahitan
src/engine/                                        ← TS murni, tak tahu UI ada
```

Engine adalah store-nya; tidak ada store kedua. Semua impor dari luar
`src/engine/` lewat `src/engine/index.ts`.

## Konvensi yang berbeda dari default

- Impor di dalam engine menyebut file aslinya (`./graph.ts`, bukan `./graph.js`)
  — tes jalan langsung dari sumber lewat `--experimental-strip-types`.
- Linter-nya **oxlint**, bukan ESLint: belum ada rilis `typescript-eslint` yang
  mendukung TypeScript 7.
- `styles.css` adalah *input renderer*, bukan dekorasi — `rendering.js` membaca
  custom property-nya tiap frame.
- Knob lobby baru = satu baris di tabel `FIELDS` (`src/components/Lobby.tsx`);
  tabel itu menghasilkan markup sekaligus parsing-nya.

## Dokumentasi

`docs/` berisi referensi matematis yang mendalam (`math-reference.md`,
`parameter-equations.md`, `parameters.md`, `network-math.md`,
`system-of-equations.md`). Berkas-berkas itu panjang — **baca saat memang
diperlukan**, jangan dimuat borongan. Aturan per-folder ada di `.claude/rules/`.

## Alur spec-driven

Untuk fitur non-sepele, pakai `/spec-requirements` → `/spec-design` →
`/spec-tasks` → `/spec-impl`, dengan persetujuan Nadhif di tiap peralihan.
Hasilnya tersimpan di `docs/specs/<slug>/`.

Di berkas tasks, kolom **Status** dan **Hasil** diisi Claude; kolom **Review**
hanya diisi Nadhif. Jangan pernah mengisi kolom Review sendiri.
