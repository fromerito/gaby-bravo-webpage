/* Páginas de categoría y landing de peinados: hidratación sin destruir el DOM pre-renderizado (SSG). */
(function () {
  const S = window.GBS, { $, $$, esc, P, G } = S;
  const verAcomp = () => document.querySelectorAll(".serv-acomp").forEach(li => li.hidden = !S.cant(li.dataset.ancla));
  S.alCambiar(verAcomp);

  const catId = document.body.dataset.cat;
  if (!catId) {
    verAcomp();
    if (S.promo && $("#promo-aviso")) {
      $("#promo-aviso").innerHTML = `<b>−${P.porcentaje}%</b><span>Si tu evento es en noviembre (hasta el ${S.fechaLarga(P.eventoHasta || P.hasta)}), te descontamos el ${P.porcentaje}% del total al reservar desde esta página. Lo verás aplicado en Mi reserva al elegir la fecha.</span>`;
      $("#promo-aviso").hidden = false;
    }
    S.avisar();
    return;
  }

  const c = G.categorias.find(x => x.id === catId);
  if (!c) return;

  if (S.enPromo(c) && $("#promo-aviso")) {
    $("#promo-aviso").innerHTML = `<b>−${P.porcentaje}%</b><span>Si tu evento es en noviembre (hasta el ${S.fechaLarga(P.eventoHasta || P.hasta)}), te descontamos el ${P.porcentaje}% del total al reservar desde esta página. Lo verás aplicado en Mi reserva al elegir la fecha.</span>`;
    $("#promo-aviso").hidden = false;
  }

  // Verifica si el DOM pre-renderizado coincide con los códigos actuales de datos.js
  const codsHTML = $$("#servs .agregar").map(el => el.dataset.cod).join(",");
  const codsData = c.servicios.map(s => s.cod).join(",");
  if (codsHTML === codsData && codsHTML.length > 0) {
    verAcomp();
    S.avisar();
    return;
  }

  // Fallback si datos.js fue editado manualmente sin recompilar HTML
  const img = $("#cat-portada");
  if (c.portada && !img.src.endsWith(c.portada)) img.src = c.portada;
  img.alt = c.fotoAlt || "";
  $("#cat-miga").textContent = c.nombre;
  $("#cat-script").textContent = c.script;
  $("#cat-t2").textContent = c.titulo2 || c.nombre;
  $("#cat-intro").textContent = c.intro || "";

  const d = S.desde(c);
  if (d) $("#cat-desde").innerHTML = `Desde ${S.precioHTML(Object.assign({}, c.servicios.find(s => s.precio === d.lista), { cat: c }))}`;

  $("#servs").innerHTML = c.servicios.map(s0 => {
    const s = S.catalogo[s0.cod];
    const meta = [s.detalle, s.duracion].filter(Boolean).map(esc).join(" · ");
    return `<li class="serv">
      <div class="serv-cab"><h3>${esc(s.nombre)}</h3>${S.precioHTML(s)}</div>
      ${meta ? `<p class="serv-meta">${meta}</p>` : ""}
      <div class="serv-pie">
        ${s.incluye && s.incluye.length ? `<details class="incluye"><summary>Qué incluye</summary><ul>${s.incluye.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : "<span></span>"}
        ${S.botonAgregar(s)}
      </div>
    </li>${S.A && S.A.con.includes(s.cod) ? `<li class="serv-acomp" data-ancla="${s.cod}" hidden>${S.ofertaAcomp()}</li>` : ""}`;
  }).join("");
  verAcomp();
  $("#nota-precio").textContent = c.id === "cursos" ? "" : `${G.notaPrecio} El traslado a domicilio u hotel tiene costo adicional según la zona.`;

  const fotos = (c.fotos || []).map(src => { const g = G.galeria.find(x => x.src === src) || {}; return `<figure><img src="${S.chica(src)}" alt="${esc(g.alt || "")}" loading="lazy" decoding="async"><figcaption>${esc(g.texto || "")}</figcaption></figure>`; });
  if (fotos.length) $("#tira").innerHTML = fotos.join(""); else if ($(".tira-sec")) $(".tira-sec").remove();
  $("#otras").innerHTML = S.cats.filter(x => x.id !== c.id).map(S.tarjeta).join("");
  S.avisar();
})();
