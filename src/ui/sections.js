// Membuat isi halaman (HTML biasa) dari content.js.
// Isi tetap terbaca oleh pembaca layar, mesin pencari, dan browser tanpa WebGL.

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat(Infinity).filter(Boolean));
  return node;
}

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
    el('div', { class: 'ticket__stub', 'aria-hidden': 'true' }, 'Pasar malam'),
  );

// Bianglala kecil di tombolnya: rodanya berputar, kedelapan gondolanya tetap tegak
const wheel = () =>
  el('span', { class: 'wheel', 'aria-hidden': 'true' }, el('b', {}, Array.from({ length: 8 }, (_, i) => el('i', { style: `--i: ${i}` }))));

export const STOPS = [
  { id: 'gerbang', label: 'Awal' },
  { id: 'tentang', label: 'Tentang' },
  { id: 'keahlian', label: 'Keahlian' },
  { id: 'proyek', label: 'Proyek' },
  { id: 'kontak', label: 'Kontak' },
];

export function renderSections(main, content) {
  const gate = el(
    'section',
    { id: 'gerbang', class: 'stop stop--gate' },
    el('h1', { class: 'unseen' }, content.nama, el('small', {}, content.peran)),
    el('a', { class: 'push', href: '#tentang' }, 'Masuk'),
  );

  const about = el(
    'section',
    { id: 'tentang', class: 'stop stop--left' },
    ticket('red', el('h2', {}, 'Tentang saya'), ...content.tentang.map((text) => el('p', {}, text))),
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

  main.append(gate, about, skills, projects, contact);
}

export function renderNav(content) {
  const nav = document.querySelector('.bar nav');
  nav.append(...STOPS.slice(1).map((stop) => el('a', { href: `#${stop.id}`, 'data-stop': stop.id }, stop.label)));
  document.title = `${content.nama} · ${content.peran}`;
}
