// Judul, kartu berbagi, data terstruktur (schema.org), dan peta situs. Dijalankan saat build, isinya dari content.js.
import { readable } from './sections.js';

const isWeb = (url) => /^https?:/.test(url);

export function renderHead(content) {
  const { alamat, judul, deskripsi } = content.pencarian;
  const meta = (key, name, value) => ({ tag: 'meta', attrs: { [key]: name, content: value }, injectTo: 'head' });
  return [
    { tag: 'title', children: judul, injectTo: 'head' },
    meta('name', 'description', deskripsi),
    meta('name', 'author', readable(content.nama)),
    meta('name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1'),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:locale', 'id_ID'),
    meta('property', 'og:site_name', readable(content.nama)),
    meta('property', 'og:title', judul),
    meta('property', 'og:description', deskripsi),
    meta('property', 'og:url', alamat),
    meta('property', 'og:image', `${alamat}pratinjau.jpg`),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', `Gerbang pasar malam 3D bertuliskan ${readable(content.nama)}, ${readable(content.peran)}`),
    meta('name', 'twitter:card', 'summary_large_image'),
    { tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(schema(content)).replace(/</g, '\\u003c'), injectTo: 'head' },
  ];
}

// Siapa orangnya, apa keahliannya, dan apa karyanya. Hanya memuat hal yang juga terbaca di halaman.
function schema(content) {
  const { alamat, judul, deskripsi, panggilan, diperbarui, kota, kampus, pekerjaan, sertifikat } = content.pencarian;
  const [site, page, person] = ['situs', 'halaman', 'orang'].map((id) => `${alamat}#${id}`);
  const skills = [...content.keahlian.flatMap((group) => group.isi), ...content.proyek.flatMap((project) => project.teknologi)];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': site, url: alamat, name: readable(content.nama), alternateName: panggilan, inLanguage: 'id', publisher: { '@id': person } },
      { '@type': 'ProfilePage', '@id': page, url: alamat, name: judul, description: deskripsi, inLanguage: 'id', dateModified: `${diperbarui}T00:00:00+07:00`, isPartOf: { '@id': site }, mainEntity: { '@id': person } },
      {
        '@type': 'Person',
        '@id': person,
        name: readable(content.nama),
        alternateName: panggilan,
        url: alamat,
        ...(content.foto && { image: alamat + content.foto }),
        jobTitle: readable(content.peran),
        worksFor: {
          '@type': 'OrganizationRole',
          roleName: pekerjaan.jabatan,
          startDate: pekerjaan.mulai,
          endDate: pekerjaan.selesai,
          worksFor: { '@type': 'Organization', name: pekerjaan.tempat },
        },
        description: content.tentang.pembuka,
        address: { '@type': 'PostalAddress', addressLocality: kota, addressCountry: 'ID' },
        alumniOf: { '@type': 'CollegeOrUniversity', name: kampus },
        hasCredential: { '@type': 'EducationalOccupationalCredential', name: sertifikat.nama, recognizedBy: { '@type': 'Organization', name: sertifikat.penerbit } },
        knowsAbout: [...new Set(skills)],
        sameAs: content.kontak.daftar.map(({ url }) => url).filter((url) => isWeb(url) && !url.includes('wa.me')),
      },
      {
        '@type': 'ItemList',
        name: 'Proyek',
        itemListElement: content.proyek.map((project, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'CreativeWork',
            name: project.nama,
            description: project.deskripsi,
            keywords: project.teknologi.join(', '),
            creator: { '@id': person },
            ...(project.tautan && { url: project.tautan }),
            ...(/\.(webp|png|jpe?g)$/i.test(project.tayangan) && { image: alamat + project.tayangan }),
          },
        })),
      },
    ],
  };
}

export function renderSitemap(content) {
  const { alamat, diperbarui } = content.pencarian;
  const images = ['pratinjau.jpg', ...content.proyek.map((project) => project.tayangan)].filter((file) => /\.(webp|png|jpe?g)$/i.test(file));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${alamat}</loc>
    <lastmod>${diperbarui}</lastmod>
${images.map((file) => `    <image:image><image:loc>${alamat}${file}</image:loc></image:image>`).join('\n')}
  </url>
</urlset>
`;
}
