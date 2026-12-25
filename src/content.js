// ---------------------------------------------------------------------
// SEMUA ISI WEBSITE ADA DI SINI. Cukup ubah file ini, lalu simpan.
// ---------------------------------------------------------------------

export const content = {
  nama: 'MUHAMMAD NAUFAL SAIF ALFAUZAN',
  peran: 'FULL STACK DEVELOPER',

  // Opsional. Taruh foto wajah di folder public/, mis. 'foto.jpg'.
  // Foto itu akan muncul di lubang papan foto. Kosongkan untuk memakai orang contoh.
  foto: '',

  tentang: [
    'Full Stack Developer dari Bogor, lulusan Teknik Informatika Universitas Bina Insani (IPK 3,70) dan bersertifikat BNSP. Saya membangun aplikasi web dan mobile secara utuh, dari rancangan database sampai rilis ke pengguna.',
    'Saat magang di PT Vetencode Pradani Abadi, saya mengembangkan RESTful API dan integrasi payment gateway. Karya saya juga bisa langsung dicoba: CATU di Google Play dan NSL Studio Blog, website berita dua bahasa.',
    'Saya mengutamakan kode yang rapi dan mudah dirawat, cepat mempelajari teknologi baru, dan nyaman bekerja dalam tim.',
  ],

  // Setiap keahlian juga tertulis di mahkota komidi putar.
  keahlian: [
    { kelompok: 'Bahasa Pemrograman & Framework', isi: ['HTML', 'CSS', 'PHP', 'JavaScript', 'Laravel', 'CodeIgniter', 'Golang', 'React', 'Tailwind'] },
    { kelompok: 'Database', isi: ['MySQL', 'PostgreSQL', 'MongoDB'] },
  ],

  // Setiap proyek mendapat satu gondola di bianglala (paling banyak 10).
  // tayangan: gambar atau video hasil proyek untuk videotron. Taruh di folder public/,
  // mis. 'proyek-1.jpg' atau 'proyek-1.mp4' (paling pas 1280 x 720). Kosong = gambar contoh.
  // tautan: kosongkan ('') supaya tombol "Lihat proyek" tidak ditampilkan.
  proyek: [
    {
      nama: 'CATU: Catat Keuangan',
      deskripsi: 'Aplikasi Android untuk mencatat pemasukan, pengeluaran, dan anggaran. Tetap bisa dipakai tanpa internet.',
      teknologi: ['React Native', 'Expo', 'TypeScript', 'SQLite'],
      tautan: 'https://play.google.com/store/apps/details?id=com.catu.catatuang',
      tayangan: 'catu.webp',
    },
    {
      nama: 'NSL Studio Blog',
      deskripsi: 'Website berita, teknologi, dan panduan sehari-hari dalam dua bahasa, lengkap dengan CMS untuk mengelola artikelnya.',
      teknologi: ['Astro', 'React', 'TypeScript', 'Tailwind', 'Cloudflare'],
      tautan: 'https://nslstudio.web.id/',
      tayangan: 'nsl-studio-blog.webp',
    },
    {
      nama: 'Undangan Digital',
      deskripsi: 'Undangan pernikahan bertema Sunda dan Jawa, dengan link personal tiap tamu, buku ucapan, dan dashboard admin.',
      teknologi: ['React', 'TypeScript', 'Tailwind', 'Supabase'],
      tautan: 'https://fadlilanaufalwedding.web.id/',
      tayangan: 'undangan.webp',
    },
    {
      nama: 'Aplikasi Pet Shop',
      deskripsi: 'Aplikasi mobile untuk belanja kebutuhan hewan peliharaan serta layanan grooming dan klinik.',
      teknologi: ['Flutter', 'CodeIgniter', 'MySQL'],
      tautan: '',
      tayangan: 'pet-shop.webp',
    },
    {
      nama: 'Aplikasi Bank Sampah',
      deskripsi: 'Aplikasi web untuk mengelola setoran, saldo, dan laporan bank sampah, dengan menu terpisah untuk admin dan pengguna.',
      teknologi: ['HTML', 'CSS', 'JavaScript', 'CodeIgniter', 'MySQL'],
      tautan: '',
      tayangan: 'bank-sampah.webp',
    },
    {
      nama: 'Aplikasi Pesan Rahasia',
      deskripsi: 'Aplikasi web untuk menerima pesan anonim dan membalasnya.',
      teknologi: ['HTML', 'CSS', 'JavaScript', 'Laravel', 'MySQL'],
      tautan: '',
      tayangan: 'pesan-rahasia.webp',
    },
  ],

  kontak: {
    ajakan: 'Ada pekerjaan, ide, atau sekadar ingin menyapa? Silakan hubungi saya.',
    daftar: [
      { label: 'Email', nilai: 'mnaufalti65@gmail.com', url: 'mailto:mnaufalti65@gmail.com' },
      { label: 'WhatsApp', nilai: '0812-8015-1229', url: 'https://wa.me/6281280151229' },
      { label: 'LinkedIn', nilai: 'linkedin.com/in/mnaufalsaif', url: 'https://www.linkedin.com/in/mnaufalsaif/' },
      { label: 'GitHub', nilai: 'github.com/naufalsaif', url: 'https://github.com/naufalsaif' },
    ],
  },
};
