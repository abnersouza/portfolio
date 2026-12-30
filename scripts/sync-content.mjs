// Keep localized HTML and the machine-readable copies in sync without a runtime fetch.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const site = new URL('../site/', import.meta.url);
const origin = 'https://abner-souza.web.app';
const template = readFileSync(new URL('page.html', import.meta.url), 'utf8');
const data = JSON.parse(readFileSync(new URL('resumeData.json', site), 'utf8'));
const routes = { pt: '/', en: '/en/' };
const products = [
  { key: 'fraterna', name: 'Fraterna', host: 'fraterna.app', image: 'fraterna', width: 1120, height: 543 },
  { key: 'pulse', name: 'Pulse Sustentabilidade', host: 'app.pulsesustentabilidade.com.br', image: 'pulse-app', width: 1540, height: 747 },
];

function save(path, text) {
  const file = new URL(path, site);
  mkdirSync(new URL('.', file), { recursive: true });
  if (process.argv.includes('--check')) {
    if (readFileSync(file, 'utf8') !== text) throw new Error(`Out of sync: ${path}`);
  } else {
    writeFileSync(file, text);
  }
}

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;

function product({ key, name, host, image, width, height }, ui) {
  return `    <article class="product ${key}">
      <a href="https://${host}/" target="_blank" rel="noopener noreferrer" aria-labelledby="${key}-name" aria-describedby="new-tab">
        <div class="product-art">
          <div class="site-preview">
            <div class="address-bar" aria-hidden="true">${host}</div>
            <picture>
              <source type="image/webp" srcset="/assets/${image}-640.webp 640w, /assets/${image}-960.webp 960w, /assets/${image}.webp ${width}w" sizes="(max-width:800px) 80vw, (min-width:1880px) 680px, 37vw">
              <img src="/assets/${image}.jpg" width="${width}" height="${height}" loading="lazy" decoding="async" fetchpriority="low" alt="${esc(ui[key+'Alt'])}">
            </picture>
          </div>
        </div>
        <h3 id="${key}-name">${name}${icon('arrow')}</h3>
      </a>
      <p>${esc(ui[key+'Story'])}</p>
      <p class="tech">${esc(ui[key+'Tools'])}</p>
    </article>`;
}

function job(item, index) {
  let link = '';
  if (item.url) {
    const url = new URL(item.url);
    if (url.protocol !== 'https:') throw new Error('Expected HTTPS for the company website');
    link = `<a class="textlink" href="${esc(url.href)}" target="_blank" rel="noreferrer" aria-describedby="new-tab">${esc(url.hostname.replace(/^www\./, ''))}${icon('arrow')}</a>`;
  }
  return `    <details${index === 0 ? ' open' : ''}>
      <summary id="work-${index}"><span class="organization">${esc(item.company)}</span><span class="position">${esc(item.title)}</span><span class="period">${esc(item.years)}</span>${icon('plus')}</summary>
      <div class="job-description"><p>${esc(item.description)}</p><p class="stack">${esc(item.stack)}</p>${link}</div>
    </details>`;
}

function example(item, index, jobs) {
  const jobIndex = jobs.findIndex(job => job.company.startsWith(item.company));
  if (jobIndex < 0) throw new Error(`No experience for ${item.company}`);
  return `        <article id="example-${index}">
          <h3>${esc(item.question)}</h3><p>${esc(item.detail)}</p>
          <ul>${item.tools.map(name => `<li>${esc(name)}</li>`).join('')}</ul>
          <a class="textlink" href="#work-${jobIndex}">${esc(item.company)}${icon('down')}</a>
        </article>`;
}

function quote({ user, text }) {
  const [name, ...role] = user.split(' - ');
  return `      <figure><blockquote>“${esc(text)}”</blockquote><figcaption><strong>${esc(name)}</strong><span>${esc(role.join(' - '))}</span></figcaption></figure>`;
}

function profilePage({ main, meta, resume }, url, locale) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ProfilePage', '@id': url + '#profile',
    url, inLanguage: locale, name: meta.title, description: meta.description,
    isPartOf: { '@type': 'WebSite', '@id': origin + '/#website', name: main.name, url: origin + '/' },
    mainEntity: {
      '@type': 'Person', '@id': origin + '/#person',
      name: main.name, url: origin + '/', jobTitle: main.occupation,
      description: main.bio, image: origin + main.image,
      homeLocation: { '@type': 'City', name: main.address.city, containedInPlace: { '@type': 'Country', name: main.address.country } },
      sameAs: main.social.map(profile => profile.url),
      alumniOf: { '@type': 'EducationalOrganization', name: resume.education[0].school },
      knowsAbout: resume.skill_message.split(', '),
    },
  }, null, 2).replaceAll('<', '\\u003c');
}

function document(lang, url, content) {
  const { ui, main, meta, resume, examples, recommendations } = content;
  const [education] = resume.education;
  const pt = lang === 'pt';
  const locale = pt ? 'pt-BR' : 'en';
  const fields = {
    ...ui, ...ui.navigation, ...meta, origin, url, locale,
    ogLocale: pt ? 'pt_BR' : 'en_GB', otherLocale: pt ? 'en_GB' : 'pt_BR',
    card: origin + '/assets/abner-souza-' + lang + '.jpg',
    author: main.name, role: main.occupation, bio: main.bio, invitation: main.contactmessage,
    address: main.email, githubUrl: main.social.find(s => s.name === 'GitHub').url,
    degree: education.degree, school: education.school, graduated: education.graduated, course: education.description,
  };
  const fragments = {
    profile: profilePage(content, url, locale),
    languages: Object.entries(routes).map(([key, path]) => {
      const tag = key === 'pt' ? 'pt-BR' : 'en';
      const label = key === 'pt' ? 'PT · Português' : 'EN · English';
      return `<a href="${path}" lang="${tag}" hreflang="${tag}" aria-label="${label}"${key === lang ? ' aria-current="page"' : ''}>${key.toUpperCase()}</a>`;
    }).join('<span aria-hidden="true">/</span>'),
    products: products.map(item => product(item, ui)).join('\n'),
    topics: examples.map((item, i) => `<button type="button" aria-controls="example-${i}">${esc(item.name)}${icon('arrow')}</button>`).join(''),
    examples: examples.map((item, i) => example(item, i, resume.work)).join('\n'),
    jobs: resume.work.map(job).join('\n'),
    quotes: recommendations.recommendations.map(quote).join('\n'),
  };
  return template.replace(/{{{(\w+)}}}|{{(\w+)}}/g, (_, markup, text) => {
    const value = markup ? fragments[markup] : fields[text];
    if (typeof value !== 'string') throw new Error(`Missing ${lang} field: ${markup || text}`);
    return markup ? value : esc(value);
  });
}

function markdown(url, { main, ui, resume }) {
  const [degree] = resume.education;
  const sections = [
    `# ${main.name}`, `> ${main.occupation} · ${main.address.city}, ${main.address.country}`,
    main.bio, `## ${ui.projectsTitle}`,
    ...products.map(({ key, name, host }) => `### [${name}](https://${host}/)\n\n${ui[key+'Story']}\n\n${ui[key+'Tools']}`),
    `## ${ui.work}`,
    ...resume.work.map(item => `### ${item.company}\n\n${item.title} · ${item.years}\n\n${item.description}\n\n${item.stack}`),
    `## ${ui.education}`, `${degree.degree} · ${degree.school} · ${degree.graduated}`,
    `## ${ui.hello}`, `[${main.name}](${url}#contact) · [GitHub](${main.social[0].url})`,
  ];
  return sections.join('\n\n') + '\n';
}

for (const [lang, path] of Object.entries(routes)) {
  const base = path.slice(1);
  save(base + 'index.html', document(lang, origin + path, data[lang]));
  save(base + 'index.md', markdown(origin + path, data[lang]));
}

save('robots.txt', `User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`);
save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.values(routes).map(path => `  <url><loc>${origin}${path}</loc></url>`).join('\n')}
</urlset>
`);
const guide = `# Abner Souza

> Full stack software engineer based in Florianópolis, Brazil, building digital products since 2008. His current focus includes software architecture, integrations and applied AI.

## Portfolio

- [Português](${origin}/index.md): projetos, experiência profissional, formação e contato.
- [English](${origin}/en/index.md): featured projects, engineering experience, education and contact.

## Optional

- [Site em português](${origin}/): portfólio, recomendações e currículo.
- [English website](${origin}/en/): interactive portfolio and recommendations.
- [CV (PDF)](${origin}/Abner-Souza-CV.pdf): downloadable résumé.
- [GitHub](${data.en.main.social[0].url}): public repositories.
`;
save('llms.txt', guide);
save('llm.txt', guide);
