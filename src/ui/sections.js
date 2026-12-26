// Membuat isi halaman (HTML biasa) dari content.js.
// Dijalankan saat build (vite.config.js), jadi isinya sudah ada di HTML sebelum JavaScript berjalan:
// terbaca oleh pembaca layar, mesin pencari, mesin AI, dan browser tanpa WebGL.

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function el(tag, props = {}, ...children) {
  const attributes = Object.entries(props)
    .filter(([, value]) => value !== undefined && value !== false)
    .map(([key, value]) => ` ${key}="${value === true ? '' : escape(value)}"`);
  const inside = children.flat(Infinity).filter(Boolean).map((child) => child.html ?? escape(child));
  return { html: `<${tag}${attributes.join('')}>${inside.join('')}${tag === 'wbr' ? '' : `</${tag}>`}` };
}

// Papan gerbang memakai huruf besar semua; di teks halaman lebih enak dibaca dengan huruf biasa
export const readable = (text) => (text === text.toUpperCase() ? text.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : text);

const isWeb = (url) => /^https?:/.test(url);
const linkProps = (url) => (isWeb(url) ? { href: url, target: '_blank', rel: 'noopener' } : { href: url });

// Alamat panjang boleh pindah baris setelah garis miring atau @, bukan di tengah kata
const address = (text) => (text.match(/[^/@]+[/@]?|[/@]/g) ?? []).flatMap((part, i) => (i ? [el('wbr'), part] : [part]));

// Karcis: isi di badannya, lalu garis sobek dan potongan berwarna
const ticket = (color, ...children) =>
  el(
    'div',
    { class: `ticket ticket--${color}` },
    el('div', { class: 'ticket__body' }, ...children),
    el('div', { class: 'ticket__stub', 'aria-hidden': 'true' }),
  );

// Bianglala di tombol: rodanya berputar, kedelapan gondolanya tetap tegak
const wheel = () =>
  el('span', { class: 'wheel', 'aria-hidden': 'true' }, el('b', {}, Array.from({ length: 8 }, (_, i) => el('i', { style: `--i: ${i}` }))));

// Layar loading: diorama pasar malam dari alat/blender/pemuatan.py. Bianglalanya berputar di antara lapis belakang dan depan,
// dan lampu di bibir panggungnya menyala mengikuti kemajuan. Bukan isi halaman, jadi tidak dikutip mesin pencari
const LAMPS = [[7.956, 89.888], [14.745, 92.101], [23.396, 93.871], [33.454, 95.107], [44.386, 95.741], [55.614, 95.741], [66.546, 95.107], [76.604, 93.871], [85.255, 92.101], [92.044, 89.888]];

export const renderLoading = () =>
  el(
    'div',
    { class: 'loading', 'aria-hidden': 'true', 'data-nosnippet': true },
    Array.from({ length: 4 }, () => el('span', { class: 'cloud' })),
    el(
      'div',
      { class: 'diorama' },
      el('div', { class: 'diorama__wheel' }, el('b'), el('div', {}, Array.from({ length: 10 }, (_, i) => el('i', { style: `--i: ${i}` }))), el('b')),
      el('div', { class: 'diorama__front' }),
      el('ul', {}, LAMPS.map(([x, y]) => el('li', { style: `left: ${x}%; top: ${y}%` }))),
    ),
    el('p', {}, 'Menyiapkan pasar malam'),
  ).html;

export const STOPS = [
  { id: 'gerbang', label: 'Awal' },
  { id: 'tentang', label: 'Tentang' },
  { id: 'keahlian', label: 'Keahlian' },
  { id: 'proyek', label: 'Proyek' },
  { id: 'kontak', label: 'Kontak' },
];

export function renderSections(content) {
  const gate = el(
    'section',
    { id: 'gerbang', class: 'stop stop--gate' },
    el('h1', { class: 'unseen' }, `${readable(content.nama)}, ${readable(content.peran)}`),
    el('a', { class: 'push', href: '#tentang' }, 'Masuk'),
  );

  const about = el(
    'section',
    { id: 'tentang', class: 'stop stop--left' },
    ticket(
      'red',
      el('h2', {}, 'Tentang saya'),
      el('p', {}, content.tentang.pembuka),
      el('dl', { class: 'facts' }, content.tentang.fakta.map(({ label, nilai }) => el('div', {}, el('dt', {}, label), el('dd', {}, nilai)))),
    ),
  );

  const skills = el(
    'section',
    { id: 'keahlian', class: 'stop stop--right' },
    ticket(
      'gold',
      el('h2', {}, 'Keahlian'),
      el(
        'dl',
        { class: 'skills' },
        content.keahlian.map((group) => [el('dt', {}, group.kelompok), el('dd', {}, group.isi.join(', '))]),
      ),
      el('p', { class: 'tip needs-3d' }, 'Geser untuk memutar komidi.'),
    ),
  );

  const projects = el(
    'section',
    { id: 'proyek', class: 'stop stop--left stop--list' },
    el('h2', { class: 'unseen' }, 'Proyek'),
    content.proyek.slice(0, 10).map((project, index) =>
      el(
        'article',
        { class: 'project', 'data-index': index },
        ticket(
          'green',
          el('h3', {}, project.nama),
          el('p', {}, project.deskripsi),
          project.teknologi?.length > 0 && el('p', { class: 'project__tech' }, project.teknologi.join(', ')),
          project.tautan && el('a', { class: 'push push--small', ...linkProps(project.tautan), 'aria-label': `Lihat ${project.nama}` }, 'Lihat proyek'),
        ),
      ),
    ),
    el('div', { class: 'project project--ride needs-3d' }, el('button', { class: 'push push--ride', type: 'button', 'data-ride': true }, wheel(), 'Naik bianglala')),
  );

  const contact = el(
    'section',
    { id: 'kontak', class: 'stop stop--right' },
    ticket(
      'blue',
      el('h2', {}, 'Kontak'),
      el('p', {}, content.kontak.ajakan),
      el(
        'ul',
        { class: 'contacts' },
        content.kontak.daftar.map((item) =>
          el('li', {}, el('a', linkProps(item.url), el('span', {}, item.label), el('strong', {}, address(item.nilai)))),
        ),
      ),
      el('p', { class: 'tip needs-3d' }, 'Ketuk langit untuk menyalakan kembang api.'),
    ),
  );

  return [gate, about, skills, projects, contact].map((section) => section.html).join('\n');
}

export const renderNav = () => STOPS.slice(1).map((stop) => el('a', { href: `#${stop.id}`, 'data-stop': stop.id }, stop.label).html).join('');
