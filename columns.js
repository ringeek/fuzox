import { breadcrumbs, escape, homeSegment, pageTitle } from "./components.js";

/* v17: localized-field fallback (lang -> en -> ja) so columns without a
   full translation set still render in every locale. */
function localized(field, lang) {
  if (!field || typeof field !== "object") return field ?? "";
  return field[lang] ?? field.en ?? field.ja ?? Object.values(field)[0] ?? "";
}

/* v17: body blocks. Strings render as paragraphs (legacy CL-001..003);
   objects render by type: heading / video / slides / image. */
function columnBlock(block) {
  if (typeof block === "string") return `<p>${escape(block)}</p>`;
  if (!block || typeof block !== "object") return "";
  if (block.type === "heading") return `<h2 class="column-heading">${escape(block.text ?? "")}</h2>`;
  if (block.type === "video" && block.src) {
    return `<figure class="column-media"><video src="${escape(block.src)}"${block.poster ? ` poster="${escape(block.poster)}"` : ""} autoplay muted loop playsinline></video>${block.caption ? `<figcaption>${escape(block.caption)}</figcaption>` : ""}</figure>`;
  }
  if (block.type === "slides" && Array.isArray(block.images) && block.images.length) {
    return `<figure class="column-media"><div class="column-slides" style="--slide-count:${block.images.length}">${block.images.map((src) => `<img src="${escape(src)}" alt="${escape(block.caption ?? "")}" loading="lazy">`).join("")}</div>${block.caption ? `<figcaption>${escape(block.caption)}</figcaption>` : ""}</figure>`;
  }
  if (block.type === "image" && block.src) {
    return `<figure class="column-media"><img src="${escape(block.src)}" alt="${escape(block.caption ?? "")}" loading="lazy">${block.caption ? `<figcaption>${escape(block.caption)}</figcaption>` : ""}</figure>`;
  }
  return "";
}

export function columnsPage(context) {
  const { columns, column, view, lang, url, t } = context;
  if (view === "columns") {
    return `<main id="main" class="container content-page feed-container">
      ${breadcrumbs(context, [homeSegment(context), [null, t("columns")]])}
      ${pageTitle(t("columns"))}
      <ul class="column-grid">${columns.map((post) => `<li><article class="column-card" data-column-id="${post.id}">
        <a href="${escape(url("column", { column: post.slug }))}" data-route>
          <span class="column-category">${escape(localized(post.category, lang))}</span>
          <h2>${escape(localized(post.title, lang))}</h2>
          <p>${escape(localized(post.description, lang))}</p>
        </a>
      </article></li>`).join("")}</ul>
    </main>`;
  }
  const post = columns.find(({ slug }) => slug === column);
  return `<main id="main" class="container content-page narrow-page">
    ${breadcrumbs(context, [homeSegment(context), [url("columns"), t("columns")],
      [null, post ? localized(post.title, lang) : t("columnMissing")]])}
    ${post ? `<article class="column-article" data-column-id="${post.id}">
      <header>
        <div class="column-meta"><span class="column-category">${escape(localized(post.category, lang))}</span>
          <span class="muted">${t("columnDraft")}</span></div>
        ${pageTitle(localized(post.title, lang))}<p class="column-description">${escape(localized(post.description, lang))}</p>
      </header>
      <div class="column-body">${(localized(post.body, lang) || []).map(columnBlock).join("")}</div>
      <nav class="column-related">
        <h2>${escape(t("columns"))}</h2>
        <ul class="column-related-list">${columns.filter(({ slug }) => slug !== column).map((other) => `<li><a href="${escape(url("column", { column: other.slug }))}" data-route>${escape(localized(other.title, lang))}</a></li>`).join("")}</ul>
        <p class="column-related-links">
          <a href="${escape(url("shops"))}" data-route>${escape(t("nationalShops"))}</a>
          <a href="${escape(url("roster"))}" data-route>${escape(t("rosterTitle"))}</a>
          <a href="${escape(url("regions"))}" data-route>${escape(t("browseRegions"))}</a>
          <a href="${escape(url("today"))}" data-route>${escape(t("backToToday"))}</a>
        </p>
      </nav>
    </article>` : pageTitle(t("columnMissing"))}
  </main>`;
}
