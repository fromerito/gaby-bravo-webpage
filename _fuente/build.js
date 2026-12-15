/**
 * Compila las páginas estáticas (SSG) de Gaby Bravo desde _fuente/src/ y datos.js.
 * Uso: node _fuente/build.js
 */
const fs = require("fs");
const path = require("path");

const R = path.dirname(__dirname);
const SRC = path.join(__dirname, "src");
const V = "20261215a";
const SITIO = "https://gabybravoartist.com";

global.window = {};
require(path.join(R, "datos.js"));
const G = global.window.GB;
const C = G.contacto;

const src = f => fs.readFileSync(path.join(SRC, f), "utf8");
const CAB_RAW = src("_cabecera.html");
const PIE_RAW = src("_pie.html");

const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const chica = s => String(s || "").replace("fotos/", "fotos/sm/");
const dinero = n => {
  const v = Math.round(Number(n) * 100) / 100;
  return "$" + v.toLocaleString("es-VE", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
};

const dimsCache = new Map();
function imgDims(relPath) {
  if (dimsCache.has(relPath)) return dimsCache.get(relPath);
  const full = path.join(R, relPath);
  let res = null;
  if (fs.existsSync(full)) {
    const buf = fs.readFileSync(full);
    if (relPath.endsWith(".webp") && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
      const c = buf.toString("ascii", 12, 16);
      if (c === "VP8X") res = { w: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)), h: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)) };
      else if (c === "VP8 ") res = { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
      else if (c === "VP8L") { const b = buf.readUInt32LE(21); res = { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 }; }
    } else if (relPath.endsWith(".png") && buf.readUInt32BE(0) === 0x89504e47) {
      res = { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
    }
  }
  dimsCache.set(relPath, res);
  return res;
}
const attrDims = relPath => {
  const d = imgDims(relPath);
  return d ? ` width="${d.w}" height="${d.h}"` : "";
};

const catalogo = {};
G.categorias.forEach(c => c.servicios.forEach(s => { catalogo[s.cod] = Object.assign({}, s, { cat: c }); }));
const A = G.acompanantes && G.acompanantes.activa && catalogo[G.acompanantes.base] ? G.acompanantes : null;
if (A) {
  const b = catalogo[A.base];
  catalogo[A.cod] = Object.assign({}, b, {
    cod: A.cod,
    nombre: A.nombre,
    precio: Math.round(b.precio * (100 - A.porcentaje)) / 100,
    precioLista: b.precio,
    acomp: true,
    detalle: "",
    duracion: "",
    cat: Object.assign({}, b.cat, { nombre: "Acompañantes" })
  });
}

const catsWeb = G.categorias.filter(c => c.web !== false && c.pagina);
const galeriaMap = Object.fromEntries((G.galeria || []).map(g => [g.src, g]));

const precioHTML = s => s.precio == null
  ? '<span class="pr consultar">Consultar</span>'
  : s.precioLista
    ? `<span class="pr"><s>${dinero(s.precioLista)}</s><b>${dinero(s.precio)}</b><em>−${A.porcentaje}%</em></span>`
    : `<span class="pr"><b>${dinero(s.precio)}</b></span>`;

const botonAgregar = s => `<div class="agregar" data-cod="${esc(s.cod)}"><button type="button" class="ag-btn" data-ag="add">${s.precio == null ? "Agregar a mi consulta" : "Agregar"}</button><div class="ag-paso" role="group" aria-label="Cantidad de ${esc(s.nombre)}"><button type="button" data-ag="-1"></button><output aria-live="polite">0</output><button type="button" data-ag="1" aria-label="Agregar otro">+</button></div></div>`;

const ofertaAcomp = () => !A ? "" : `<div class="acomp"><div class="acomp-txt"><b>${esc(A.titulo)}</b><span>${esc(A.texto)}</span>${precioHTML(catalogo[A.cod])}</div>${botonAgregar(catalogo[A.cod])}</div>`;

function renderServicios(servs) {
  return servs.map(s0 => {
    const s = catalogo[s0.cod] || s0;
    const meta = [s.detalle, s.duracion].filter(Boolean).map(esc).join(" · ");
    const inc = (s.incluye || []).map(x => `<li>${esc(x)}</li>`).join("");
    return `<li class="serv"><div class="serv-cab"><h3>${esc(s.nombre)}</h3>${precioHTML(s)}</div>`
      + (meta ? `<p class="serv-meta">${meta}</p>` : "")
      + `<div class="serv-pie">${inc ? `<details class="incluye"><summary>Qué incluye</summary><ul>${inc}</ul></details>` : "<span></span>"}${botonAgregar(s)}</div></li>`
      + (A && A.con.includes(s.cod) ? `<li class="serv-acomp" data-ancla="${esc(s.cod)}" hidden>${ofertaAcomp()}</li>` : "");
  }).join("\n");
}

function renderTarjeta(c, conFoto = true) {
  const conPrecio = (c.servicios || []).filter(s => s.precio != null);
  const minPrecio = conPrecio.length ? Math.min(...conPrecio.map(s => s.precio)) : null;
  const p = minPrecio == null ? "Consultar" : `desde <b>${dinero(minPrecio)}</b>`;
  const imgSrc = chica(c.tarjeta || c.foto);
  const imgTag = conFoto && imgSrc
    ? `<img src="${imgSrc}" alt="${esc(c.fotoAlt || c.nombre)}"${attrDims(imgSrc)} loading="lazy" decoding="async">`
    : "";
  return `<a class="tcat" href="${esc(c.pagina)}">${imgTag}<span class="tcat-txt"><span class="tcat-s">${esc(c.script)}</span><span class="tcat-n">${esc(c.titulo2 || c.nombre)}</span>${conFoto ? `<span class="tcat-p">${p}</span>` : ""}</span></a>`;
}

function renderTira(fotos) {
  return (fotos || []).map(fPath => {
    const g = galeriaMap[fPath] || {};
    const sm = chica(fPath);
    return `<figure><img src="${sm}" alt="${esc(g.alt || "")}"${attrDims(sm)} loading="lazy" decoding="async"><figcaption>${esc(g.texto || "")}</figcaption></figure>`;
  }).join("");
}

function renderFaq(items) {
  return (items || []).map(f => `<details><summary>${esc(f.p)}</summary><p>${esc(f.r)}</p></details>`).join("");
}

const minPeinadoPrecio = catalogo.ONC ? dinero(catalogo.ONC.precio) : "$45";
const hojaPreciosHTML = `<a href="peinados-lecheria.html"><span>Peinados en Lechería</span><small>desde ${minPeinadoPrecio}</small></a>`
  + catsWeb.map(c => {
    const con = c.servicios.filter(s => s.precio != null);
    const min = con.length ? Math.min(...con.map(s => s.precio)) : null;
    return `<a href="${c.pagina}"><span>${esc(c.nombre)}</span><small>${min == null ? "Consultar" : "desde " + dinero(min)}</small></a>`;
  }).join("");

const estadoSchema = { "@type": "AdministrativeArea", name: "Anzoátegui", containedInPlace: { "@type": "Country", name: "Venezuela" } };
const areaServedSchema = [
  { "@type": "City", name: "Lechería", containedInPlace: estadoSchema },
  { "@type": "City", name: "Barcelona", containedInPlace: estadoSchema },
  { "@type": "City", name: "Puerto La Cruz", containedInPlace: estadoSchema }
];

const negocioSchema = {
  "@type": ["BeautySalon", "HairSalon"],
  "@id": `${SITIO}/#negocio`,
  name: "Gaby Bravo Artist",
  alternateName: G.marca,
  description: "Especialista en peinados de alta durabilidad y maquillaje profesional en Lechería, Barcelona y Puerto La Cruz, Anzoátegui, Venezuela.",
  url: `${SITIO}/`,
  image: `${SITIO}/img/og.jpg`,
  telephone: "+58 424-8454819",
  priceRange: "$$",
  address: {
    "@type": "PostalAddress",
    streetAddress: "C. C. Costanera, Plaza 1, piso 3, local P3-02, Av. El Ejército",
    addressLocality: "Barcelona",
    addressRegion: "Anzoátegui",
    postalCode: "6001",
    addressCountry: "VE"
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: C.coordenadas[0],
    longitude: C.coordenadas[1]
  },
  hasMap: C.mapa,
  areaServed: areaServedSchema,
  sameAs: [`https://instagram.com/${C.instagram}`, C.mapa]
};

const breadcrumbSchema = items => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: it.name,
    item: it.url
  }))
});

const faqSchema = items => ({
  "@type": "FAQPage",
  mainEntity: items.map(f => ({
    "@type": "Question",
    name: f.p,
    acceptedAnswer: { "@type": "Answer", text: f.r }
  }))
});

const offerCatalogSchema = (name, url, servs) => ({
  "@type": "OfferCatalog",
  name,
  url,
  itemListElement: servs.map(s0 => {
    const s = catalogo[s0.cod] || s0;
    const offer = {
      "@type": "Offer",
      itemOffered: {
        "@type": "Service",
        name: s.nombre,
        description: (s.incluye || []).join(". ") || s.detalle || "",
        areaServed: areaServedSchema,
        provider: { "@id": `${SITIO}/#negocio` }
      }
    };
    if (s.precio != null) {
      offer.price = s.precio;
      offer.priceCurrency = "USD";
    }
    return offer;
  })
});

function head(titulo, desc, ruta, img, extra = "") {
  const url = `${SITIO}/${ruta}`;
  return `<!doctype html>
<html lang="es-VE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITIO}/${img}">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_VE">
<meta property="og:url" content="${url}">
<link rel="canonical" href="${url}">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="img/favicon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="img/icono-192.png">
<link rel="apple-touch-icon" href="img/icono-180.png">
<link rel="manifest" href="site.webmanifest">
<meta name="theme-color" content="#F5EBE1">
<meta name="apple-mobile-web-app-title" content="Gaby Bravo">
<link rel="preload" href="fonts/bodoni-moda-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/mrs-saint-delafield-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/lato-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="estilos.css?v=${V}">
${extra}</head>
`;
}

const anioActual = new Date().getFullYear();
function pagina(nombre, titulo, desc, img, cuerpo, js, cat = "", bolsa = ["0", "reservar.html", "Continuar"], extra = "") {
  const cab = CAB_RAW.replace("{{HOJA_PRECIOS}}", hojaPreciosHTML);
  let pie = PIE_RAW
    .replace("{{ANIO}}", String(anioActual))
    .replace("{{BOLSA_SIEMPRE}}", bolsa[0])
    .replace(/\{\{BOLSA_HREF\}\}/g, bolsa[1])
    .replace(/\{\{BOLSA_BTN\}\}/g, bolsa[2]);
  if (nombre === "reservar") pie = pie.split('<div class="bolsa')[0];
  const ruta = nombre === "index" ? "" : `${nombre}.html`;
  return head(titulo, desc, ruta, img, extra)
    + `<body data-pagina="${nombre}"${cat ? ` data-cat="${cat}"` : ""}>\n`
    + cab + cuerpo + pie
    + `<script defer src="datos.js?v=${V}"></script>\n<script defer src="sitio.js?v=${V}"></script>\n<script defer src="${js}?v=${V}"></script>\n</body>\n</html>\n`;
}

const paginas = {};

// 1. Portada 100% SSG
const igUrl = `https://instagram.com/${C.instagram}`;
const tarjetasHTML = catsWeb.map(c => renderTarjeta(c, true)).join("");
const mosaicoHTML = (G.galeria || []).map((f, i) => {
  const srcImg = f.ancho === "doble" ? f.src : chica(f.src);
  return `<figure${f.ancho === "doble" ? ' class="doble"' : ""}><button type="button" data-i="${i}" aria-label="Ampliar: ${esc(f.texto)}"><img src="${srcImg}" alt="${esc(f.alt)}"${attrDims(srcImg)} loading="lazy" decoding="async"></button><figcaption>${esc(f.texto)}</figcaption></figure>`;
}).join("");

const cuerpoIndex = src("inicio.html")
  .replace("{{TARJETAS}}", tarjetasHTML)
  .replace("{{IG_HREF}}", esc(igUrl))
  .replace("{{MOSAICO}}", mosaicoHTML)
  .replace("{{METODOS}}", (G.pagos.metodos || []).map(m => `<li>${esc(m)}</li>`).join(""))
  .replace("{{ABONO}}", esc(G.pagos.abono))
  .replace("{{DIVISAS}}", esc(G.pagos.divisas))
  .replace("{{IND_ROSTRO}}", (G.indicaciones.rostro || []).map(x => `<li>${esc(x)}</li>`).join(""))
  .replace("{{IND_CABELLO}}", (G.indicaciones.cabello || []).map(x => `<li>${esc(x)}</li>`).join(""))
  .replace("{{CLAUSULAS}}", (G.politicas || []).map(p => `<li><div><b>${esc(p.t)}</b><span>${esc(p.d)}</span></div></li>`).join(""))
  .replace("{{FAQ}}", renderFaq(G.faq))
  .replace("{{D_ESTUDIO}}", `${esc(C.estudio)}<small>${esc(C.direccion)}. ${esc(C.atencion)}.</small>`)
  .replace("{{D_WA}}", esc(C.whatsappVisible))
  .replace("{{D_IG_HREF}}", esc(igUrl))
  .replace("{{D_IG_TXT}}", esc("@" + C.instagram))
  .replace("{{D_MAPA}}", esc(C.mapa));

const ldIndex = {
  "@context": "https://schema.org",
  "@graph": [
    negocioSchema,
    { "@type": "WebSite", "@id": `${SITIO}/#web`, url: `${SITIO}/`, name: "Gaby Bravo Artist", publisher: { "@id": `${SITIO}/#negocio` } },
    faqSchema(G.faq)
  ]
};
paginas.index = pagina(
  "index",
  "Peinados y maquillaje en Lechería, Anzoátegui · Gaby Bravo",
  "Peinados de alta durabilidad (ondas, recogidos, novias) y maquillaje profesional en Lechería, Barcelona (Anzoátegui, Venezuela) y Puerto La Cruz. En estudio o a domicilio.",
  "img/og.jpg",
  cuerpoIndex,
  "inicio.js",
  "",
  ["1", "#servicios", "Ver servicios"],
  `<link rel="preload" as="image" href="fotos/gaby-peinando.webp">\n<script type="application/ld+json">${JSON.stringify(ldIndex)}</script>\n`
);

// 2. Landing pilar: Peinados en Lechería (100% SSG)
const peinadosCods = ["PSOC", "ONL", "ONC", "PNOV", "PRP", "PQUI"];
const peinadosServs = peinadosCods.map(cod => catalogo[cod]).filter(Boolean);
const peinadosConPrecio = peinadosServs.filter(s => s.precio != null);
const peinadosMin = peinadosConPrecio.reduce((a, b) => (b.precio < a.precio ? b : a));
const peinadosTiraFotos = [
  "fotos/gaby-semirrecogido.webp",
  "fotos/novia-ondas-tenaza.webp",
  "fotos/trenza-rosa.webp",
  "fotos/ondas-retro.webp",
  "fotos/novia-espalda-mar.webp",
  "fotos/novia-tocado-detalle.webp",
  "fotos/novia-recogido-trenza.webp",
  "fotos/quince-ondas.webp"
];
const peinadosOtras = catsWeb.map(c => renderTarjeta(c, true)).join("");
const cuerpoPeinados = src("peinados.html")
  .replace("{{PEINADOS_DESDE}}", `Desde ${precioHTML(peinadosMin)}`)
  .replace("{{PEINADOS_SERVS}}", renderServicios(peinadosServs))
  .replace("{{PEINADOS_NOTA}}", esc(`${G.notaPrecio} Servicio a domicilio en Lechería, Anzoátegui, Venezuela (El Morro, Playa Mansa, Av. Principal, hoteles y residencias) con costo adicional según la zona.`))
  .replace("{{PEINADOS_TIRA}}", renderTira(peinadosTiraFotos))
  .replace("{{PEINADOS_FAQ}}", renderFaq(G.faq))
  .replace("{{PEINADOS_OTRAS}}", peinadosOtras);

const ldPeinados = {
  "@context": "https://schema.org",
  "@graph": [
    offerCatalogSchema("Peinados en Lechería · Gaby Bravo", `${SITIO}/peinados-lecheria.html`, peinadosServs),
    breadcrumbSchema([{ name: "Inicio", url: `${SITIO}/` }, { name: "Peinados en Lechería", url: `${SITIO}/peinados-lecheria.html` }]),
    faqSchema(G.faq)
  ]
};
paginas["peinados-lecheria"] = pagina(
  "peinados-lecheria",
  "Peinados en Lechería, Anzoátegui · Ondas, recogidos y novias · Gaby Bravo",
  "Peinados de alta durabilidad en Lechería, Anzoátegui, Venezuela: ondas glam, ondas naturales, recogidos, trenzas y novias. Atención a domicilio, hoteles o estudio.",
  "fotos/gaby-semirrecogido.webp",
  cuerpoPeinados,
  "categoria.js",
  "",
  ["0", "reservar.html", "Continuar"],
  `<link rel="preload" as="image" href="fotos/gaby-semirrecogido.webp">\n<script type="application/ld+json">${JSON.stringify(ldPeinados)}</script>\n`
);

// 3. Páginas de categoría (100% SSG con botones de reserva y enlace a Peinados en Lechería)
const cardPeinados = `<a class="tcat" href="peinados-lecheria.html"><img src="fotos/sm/gaby-semirrecogido.webp" alt="Peinados de alta durabilidad en Lechería y Barcelona"${attrDims("fotos/sm/gaby-semirrecogido.webp")} loading="lazy" decoding="async"><span class="tcat-txt"><span class="tcat-s">Peinados</span><span class="tcat-n">En Lechería</span><span class="tcat-p">desde <b>${minPeinadoPrecio}</b></span></span></a>`;
for (const c of catsWeb) {
  const nombre = c.pagina.replace(/\.html$/, "");
  const portada = c.portada || c.foto;
  const pDims = imgDims(portada) || { w: 1000, h: 1500 };
  const con = c.servicios.filter(s => s.precio != null);
  const desdeHTML = con.length ? `Desde ${precioHTML(con.reduce((a, b) => (b.precio < a.precio ? b : a)))}` : "";
  const nota = c.id === "cursos" ? "" : `${G.notaPrecio} El traslado a domicilio u hotel en Lechería, Barcelona y Puerto La Cruz tiene costo adicional según la zona.`;
  const otras = cardPeinados + catsWeb.filter(o => o.id !== c.id).map(o => renderTarjeta(o, true)).join("");

  const cuerpoCat = src("categoria.html")
    .replace("{{PORTADA}}", portada)
    .replace("{{PORTADA_ALT}}", esc(c.fotoAlt || ""))
    .replace("{{PORTADA_W}}", String(pDims.w))
    .replace("{{PORTADA_H}}", String(pDims.h))
    .replace("{{NOMBRE}}", esc(c.nombre))
    .replace("{{SCRIPT}}", esc(c.script))
    .replace("{{TITULO2}}", esc(c.titulo2 || c.nombre))
    .replace("{{INTRO}}", esc(c.intro || ""))
    .replace("{{DESDE}}", desdeHTML)
    .replace("{{SERVS}}", renderServicios(c.servicios))
    .replace("{{NOTA}}", esc(nota))
    .replace("{{TIRA}}", renderTira(c.fotos))
    .replace("{{OTRAS}}", otras);

  const ldCat = {
    "@context": "https://schema.org",
    "@graph": [
      offerCatalogSchema(`${c.nombre} · Gaby Bravo`, `${SITIO}/${c.pagina}`, c.servicios),
      breadcrumbSchema([{ name: "Inicio", url: `${SITIO}/` }, { name: c.nombre, url: `${SITIO}/${c.pagina}` }])
    ]
  };
  paginas[nombre] = pagina(
    nombre,
    c.seoTitulo || `${c.nombre} · Gaby Bravo`,
    c.seoDesc || c.intro || "",
    portada,
    cuerpoCat,
    "categoria.js",
    c.id,
    ["0", "reservar.html", "Continuar"],
    `<link rel="preload" as="image" href="${portada}">\n<script type="application/ld+json">${JSON.stringify(ldCat)}</script>\n`
  );
}

// 4. Página Mi reserva (noindex)
paginas.reservar = pagina(
  "reservar",
  "Mi reserva · Gaby Bravo",
  "Revisa tus servicios, elige fecha y lugar, y envía tu reserva por WhatsApp.",
  "img/og.jpg",
  src("reservar.html"),
  "reservar.js",
  "",
  ["0", "reservar.html", "Continuar"],
  '<meta name="robots" content="noindex">\n'
);

// Actualizar ?v=... en cotizador y cotización
for (const f of ["c.html", "cotizar.html"]) {
  const p = path.join(R, f);
  if (fs.existsSync(p)) {
    const t = fs.readFileSync(p, "utf8");
    fs.writeFileSync(p, t.replace(/\?v=\d{8}[a-z]?"/g, `?v=${V}"`), "utf8");
  }
}

for (const [n, html] of Object.entries(paginas)) {
  fs.writeFileSync(path.join(R, `${n}.html`), html, "utf8");
}

// Sitemap y robots.txt
const hoy = new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10);
const urls = Object.keys(paginas)
  .filter(n => n !== "reservar")
  .map(n => (n === "index" ? `${SITIO}/` : `${SITIO}/${n}.html`));
fs.writeFileSync(
  path.join(R, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`
    + urls.map(u => `  <url><loc>${u}</loc><lastmod>${hoy}</lastmod></url>\n`).join("")
    + "</urlset>\n",
  "utf8"
);
fs.writeFileSync(path.join(R, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITIO}/sitemap.xml\n`, "utf8");

console.log("ok:", Object.keys(paginas).map(n => `${n}.html`).join(", "));
