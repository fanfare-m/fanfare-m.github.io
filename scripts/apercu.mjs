// scripts/apercu.mjs
// Assemble les pages de dist/ en un seul fichier HTML (navigation par ancres),
// pour prévisualiser le site depuis un mobile.
// Usage : npm run build:fixtures && node scripts/apercu.mjs [sortie.html]
import fs from "node:fs";
import path from "node:path";

const DIST = "dist";
const BASE = "/"; // site servi à la racine (cf. astro.config.mjs)
const sortie = process.argv[2] ?? "apercu.html";

const pages = [{ id: "accueil", fichier: path.join(DIST, "index.html") }];
for (const d of fs.readdirSync(DIST, { withFileTypes: true })) {
  const fichier = path.join(DIST, d.name, "index.html");
  if (d.isDirectory() && fs.existsSync(fichier)) pages.push({ id: ancre(d.name), fichier, nom: d.name });
}

function ancre(nom) {
  return "m-" + nom.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

// Liens internes -> ancres
function reecrire(html) {
  return html.replace(/href="([^"]*)"/g, (m, href) => {
    if (href === BASE) return 'href="#accueil"';
    if (href.startsWith(BASE) && !href.startsWith("//")) {
      const nom = decodeURIComponent(href.slice(BASE.length).replace(/\/$/, ""));
      return `href="#${ancre(nom)}"`;
    }
    return m;
  });
}

const accueil = fs.readFileSync(pages[0].fichier, "utf-8");
const tete = accueil.match(/<head>([\s\S]*?)<\/head>/)[1];
const styles = [...tete.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join("\n");
const scripts = [...tete.matchAll(/<script[^>]*>[\s\S]*?<\/script>/g)].map(m => m[0]).join("\n");
const polices = [...tete.matchAll(/<link[^>]*fonts\.google[^>]*>/g)].map(m => m[0]).join("\n");
// Feuilles externes générées par Astro (_astro/*.css) : inlinées
const css = [...tete.matchAll(/<link[^>]*href="([^"]*\.css)"[^>]*>/g)]
  .map(m => `<style>${fs.readFileSync(path.join(DIST, m[1].replace(BASE, "")), "utf-8")}</style>`).join("\n");

const sections = pages.map((p, i) => {
  const corps = fs.readFileSync(p.fichier, "utf-8").match(/<body[^>]*>([\s\S]*?)<\/body>/)[1];
  return `<section id="${p.id}" class="apercu-page"${i ? " hidden" : ""}>${reecrire(corps)}</section>`;
}).join("\n");

const html = `<title>Fanfare M</title>
${polices}
${styles}
${css}
${scripts}
${sections}
<script>
  const ids = ${JSON.stringify(pages.map(p => p.id))};
  function montrer() {
    const id = ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : "accueil";
    for (const s of document.querySelectorAll(".apercu-page")) s.hidden = s.id !== id;
    window.scrollTo(0, 0);
  }
  addEventListener("hashchange", montrer);
  montrer();
</script>
`;
fs.writeFileSync(sortie, html);
console.log(`${pages.length} pages -> ${sortie}`);
