---
paths:
  - "src/components/**/*.tsx"
  - "src/App.tsx"
---

# UI — komponen React

- UI menyentuh simulasi lewat **tepat satu berkas**: `src/engine-adapter.ts`.
  Jangan mengimpor apa pun dari `src/engine/` langsung ke komponen.
- Engine adalah store-nya (`useSyncExternalStore`). Jangan menambah store kedua,
  context state global, atau menyalin state engine ke `useState`.
- Knob lobby baru = satu baris di tabel `FIELDS` (`components/Lobby.tsx`). Tabel
  itu menghasilkan markup sekaligus parsing-nya — jangan mengeja field dua kali.
- Lobby adalah sederet dial, bukan form tervalidasi: input kosong atau tak
  terbaca jatuh ke nilai default, bukan memunculkan error.
- `components/ui/` berisi komponen shadcn. Perlakukan sebagai vendor — sesuaikan
  lewat pemakaian dan Tailwind, bukan dengan mengedit isinya.
- Teks yang dilihat pemain berasal dari `engine/narrative.ts`, bukan diketik
  langsung di komponen.
