import { escape, pageTitle } from "./components.js";

export function columnsPage({ columns, column, view, lang, url, t }) {
  if (view === "columns") {
    return `<main id="main" class="container content-page feed-container">
      ${pageTitle(t("columns"))}
      <ul class="column-grid">${columns.map((post) => `<li><article class="column-card" data-column-id="${post.id}">
        <a href="${escape(url("column", { column: post.slug }))}" data-route>
          <span class="column-category">${escape(post.category[lang])}</span>
          <h2>${escape(post.title[lang])}</h2>
          <p>${escape(post.description[lang])}</p>
        </a>
      </article></li>`).join("")}</ul>
    </main>`;
  }
  const post = columns.find(({ slug }) => slug === column);
  return `<main id="main" class="container content-page narrow-page">
    <nav class="column-breadcrumb" aria-label="${t("breadcrumbs")}">
      <a class="back-link" href="${escape(url("today"))}" data-route>${t("home")}</a>
      <span aria-hidden="true">›</span>
      <a class="back-link" href="${escape(url("columns"))}" data-route>${t("columns")}</a>
    </nav>
    ${post ? `<article class="column-article" data-column-id="${post.id}">
      <header>
        <div class="column-meta"><span class="column-category">${escape(post.category[lang])}</span>
          <span class="muted">${t("columnDraft")}</span></div>
        ${pageTitle(post.title[lang])}<p class="column-description">${escape(post.description[lang])}</p>
      </header>
      <div class="column-body">${post.body[lang].map((line) => `<p>${escape(line)}</p>`).join("")}</div>
    </article>` : pageTitle(t("columnMissing"))}
  </main>`;
}
