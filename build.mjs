// Add each note as src/notes/<slug>.in (JSON, blank line, HTML with root-relative assets).
// Copy the structure of an existing note, omitting legacy, order and unused media.
// A 1200x630 images/<slug>.png overrides the default social card.
// Edit the homepage in src/home.in. When HTTPS is active, update src/origin.txt.
// Run node build.mjs, then node build.mjs --check. Commit both sources and output.
// Pages serves the generated files directly. Only include public content here.
import {readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname} from 'node:path';
import assert from 'node:assert/strict';

const read = path => readFileSync(path, 'utf8').replaceAll('\r\n','\n').trimEnd();
const origin = read('src/origin.txt');
assert.equal(new URL(origin).hostname, read('CNAME'));
assert.equal(new URL(origin).origin, origin);
const esc = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const asset = file => '/' + file + '?v=' + createHash('sha256').update(read(file)).digest('hex').slice(0,10);
const author = {
  '@type':'Person', '@id':origin+'/#ethan', name:'Ethan Zemanick', url:origin+'/#about',
  sameAs:['https://github.com/zemaniack','https://www.linkedin.com/in/ethanzemanick']
};
const home = {
  path:'/', title:'Ethan Zemanick — Engineer & Technologist',
  description:'I like keeping up with new technology and learning how AI systems work by building my own. Engineering notes by Ethan Zemanick in Syracuse, NY.',
  image:'images/home.png'
};
const notes = readdirSync('src/notes').filter(f => f.endsWith('.in')).map(file => {
  const source = read('src/notes/'+file);
  const split = source.indexOf('\n\n');
  const note = JSON.parse(source.slice(0,split));
  for (const key of ['slug','title','headline','summary','description','date','category']) assert(note[key]?.trim(),file+' missing '+key);
  assert(/^[a-z0-9-]+$/.test(note.slug) && file === note.slug+'.in');
  if (note.legacy) assert(/^[a-z0-9-]+$/.test(note.legacy));
  assert.equal(new Date(note.date).toISOString().slice(0,10), note.date);
  const image = 'images/'+note.slug+'.png';
  return {...note, path:'/articles/'+note.slug+'/', body:source.slice(split+2).trimEnd(),
    image:existsSync(image) ? image : home.image};
}).sort((a,b) => b.date.localeCompare(a.date) || (a.order??0)-(b.order??0));
const pages = [home,...notes];
assert.equal(new Set(pages.map(p=>p.title)).size,pages.length,'Use a unique title for each page');
assert.equal(new Set(pages.map(p=>p.description)).size,pages.length,'Use a unique description for each page');
for (const page of pages) {
  for (const file of [page.image,...(page.images??[]),...(page.videos??[]).flatMap(v=>[v.file,v.poster])]) {
    assert(existsSync(file),'Missing media: '+file);
  }
}

function output(file,body) {
  const value = body.trimEnd()+'\n';
  if (process.argv.includes('--check')) {
    assert(read(file)===value.trimEnd(),'Outdated '+file);
  } else {
    mkdirSync(dirname(file),{recursive:true});
    writeFileSync(file,value);
  }
}

function schema(page) {
  const url = origin+page.path;
  const image = origin+'/'+page.image;
  if (page === home) return {
    '@context':'https://schema.org','@graph':[
      author, {'@type':'WebSite', name:author.name, url, author:{'@id':author['@id']}},
      {'@type':'ItemList',name:'Engineering notes',itemListElement:notes.map((n,i) =>
        ({'@type':'ListItem',position:i+1,name:n.headline,url:origin+n.path}))}
    ]
  };
  return {
    '@context':'https://schema.org','@type':'BlogPosting',url,mainEntityOfPage:url,
    headline:page.headline,description:page.description,articleSection:page.category,
    datePublished:page.date,author,image:[image,...(page.images||[]).map(f=>origin+'/'+f)],
    video:page.videos?.map(v=>({
      '@type':'VideoObject',name:v.name,thumbnailUrl:origin+'/'+v.poster,
      uploadDate:v.uploadDate,duration:v.duration,contentUrl:origin+'/'+v.file
    }))
  };
}

function render(page,body) {
  const isHome = page === home;
  const title = esc(page.title+(isHome?'':' | '+author.name));
  const description = esc(page.description);
  const url = origin+page.path;
  const image = origin+'/'+page.image;
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta name="author" content="${author.name}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="${isHome?'website':'article'}">
  <meta property="og:site_name" content="${author.name}">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${title}">${isHome?'':'\n  <meta property="article:published_time" content="'+page.date+'">'}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${image}">
  <script type="application/ld+json">${JSON.stringify(schema(page)).replaceAll('<','\\u003c')}</script>
  <meta name="theme-color" content="#101012">
  <link rel="icon" href="/ez.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${asset('site.css')}">
  <script src="${asset('site.js')}" defer></script>${isHome?'\n  <script src="'+asset('sculpture.js')+'" defer></script>':''}
</head>
<body id="home">
${read('src/icons.in')}
${body}
</body>
</html>`;
}

function meta(n) {
  const date = new Date(n.date).toLocaleDateString('en-US',{timeZone:'UTC',dateStyle:'medium'});
  return `<div class="meta mono"><span>${esc(n.category)}</span><time datetime="${n.date}">${date}</time></div>`;
}
function entry(n) {
  const art = n.legacy ? read('src/'+n.legacy+'.svg.in') : read('src/astra-handwriting.svg.in');
  return `    <article class="entry">
      <div class="artwork" aria-hidden="true">${art}</div>
      <div class="summary">
        ${meta(n)}
        <h3><a href="${n.path}"${n.legacy?' data-legacy="'+n.legacy+'"':''}>${esc(n.headline)}</a></h3>
        <p>${esc(n.summary)}</p>
      </div>
      <svg class="icon open-note" aria-hidden="true"><use href="#external"/></svg>
    </article>`;
}
const list = `<div class="section-heading"><h2 id="notes-title">Engineering notes</h2><span class="mono"><span class="dot"></span> ${String(notes.length).padStart(2,'0')} entries</span></div>
${notes.map(entry).join('\n')}`;
output('index.html',render(home,read('src/home.in').replace('{{notes}}',()=>list)));
for (const n of notes) {
  const related = notes.filter(other=>other!==n).sort((a,b)=>Number(b.category===n.category)-Number(a.category===n.category)).slice(0,2);
  const body = `<main class="standalone">
  <div class="reader-bar">
    <a href="/#notes" class="return"><svg class="icon back"><use href="#arrow"/></svg> Engineering notes</a>
    <button class="round" type="button" id="theme" aria-label="Switch to light theme"><svg class="icon"><use href="#sun"/></svg></button>
  </div>
  <article class="story" id="${n.legacy||n.slug}">
    ${meta(n)}
    <h1 id="story-title">${esc(n.headline)}</h1>
    <a class="byline" href="/#about">${author.name}</a>
${n.body}
    <aside class="related" aria-label="More engineering notes">
      <p class="mono">More engineering notes</p>
${related.map(other=>'      <a href="'+other.path+'">'+esc(other.headline)+'<svg class="icon"><use href="#arrow"/></svg></a>').join('\n')}
    </aside>
  </article>
</main>`;
  output(n.path.slice(1)+'index.html',render(n,body));
}
output('robots.txt','User-agent: *\nAllow: /\n\nSitemap: '+origin+'/sitemap.xml');
output('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map(p=>'  <url>\n    <loc>'+origin+p.path+'</loc>\n'+[p.image,...(p.images||[])].map(f=>'    <image:image><image:loc>'+origin+'/'+esc(f)+'</image:loc></image:image>').join('\n')+'\n  </url>').join('\n')}
</urlset>`);
console.log(process.argv.includes('--check')?'Checked':'Built',pages.length,'pages for',origin);
