/* NOT_AI ポートフォリオ — manifest.json を読んで一覧・閲覧画面を描画する */
(() => {
  "use strict";

  const main = document.getElementById("main");
  const live = document.getElementById("live");
  const navList = document.getElementById("member-nav-list");
  const KIND_LABEL = { markdown: "Markdown", text: "テキスト", html: "HTML", pdf: "PDF", image: "画像", file: "ファイル" };

  let data = null;
  const state = { q: "", member: "all" };

  // ---------- helpers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const memberById = (id) => data.members.find((m) => m.id === id);
  const allEntries = () => data.members.flatMap((m) => m.entries);
  const encPath = (p) => p.split("/").map(encodeURIComponent).join("/");
  const viewHref = (p) => "#/v/" + encPath(p);

  function fmtDate(d) {
    if (!d) return "日付なし";
    const [y, m, day] = d.split("-");
    const w = "日月火水木金土"[new Date(+y, +m - 1, +day).getDay()];
    return `${y}/${m}/${day}（${w}）`;
  }

  function setTitle(t) {
    document.title = t ? `${t} | NOT_AI ポートフォリオ` : "NOT_AI ポートフォリオ";
  }

  function announce(msg) {
    live.textContent = "";
    setTimeout(() => (live.textContent = msg), 50);
  }

  function focusMain() {
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  // ---------- rendering pieces ----------
  function renderNav(current) {
    navList.innerHTML = [
      `<li><a href="#/" ${current === "home" ? 'aria-current="page"' : ""}>班トップ</a></li>`,
      ...data.members.map(
        (m) => `<li><a href="#/m/${m.id}" ${current === m.id ? 'aria-current="page"' : ""}>
          <span class="dot" style="background:var(--${m.id}, var(--accent))" aria-hidden="true"></span>${esc(m.name)}</a></li>`
      ),
    ].join("");
  }

  function entryItem(e, showMember) {
    const m = memberById(e.member);
    const chips = [
      showMember ? `<li class="chip"><span class="dot" style="background:var(--${m.id})" aria-hidden="true"></span>${esc(m.name)}</li>` : "",
      e.tool ? `<li class="chip">${esc(e.tool)}</li>` : "",
      `<li class="chip">${KIND_LABEL[e.kind] || e.kind}</li>`,
      ...e.tags.map((t) => `<li class="chip">#${esc(t)}</li>`),
    ].join("");
    return `<li class="entry" style="--member:var(--${m.id})">
      <time ${e.date ? `datetime="${e.date}"` : ""}>${fmtDate(e.date)}</time>
      <h3><a href="${viewHref(e.path)}">${esc(e.title)}</a></h3>
      ${e.summary ? `<p class="desc">${esc(e.summary)}</p>` : ""}
      <ul class="chips" aria-label="属性">${chips}</ul>
    </li>`;
  }

  function filterEntries(list) {
    const q = state.q.trim().toLowerCase();
    return list.filter((e) => {
      if (state.member !== "all" && e.member !== state.member) return false;
      if (!q) return true;
      return [e.title, e.summary, e.name, e.tool, e.date, ...e.tags].join(" ").toLowerCase().includes(q);
    });
  }

  function emptyBox(memberId) {
    const dir = memberId ? `portfolio/${memberId}/` : "portfolio/<名前>/";
    return `<p class="empty">まだ記録がありません。<code>${esc(dir)}</code> に
      <code>2026-12-03_テーマ.md</code> のような名前でファイルを追加して push すると、自動でここに表示されます。</p>`;
  }

  // ---------- views ----------
  function viewHome() {
    renderNav("home");
    setTitle("");
    const entries = allEntries().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    main.innerHTML = `
      <h1>熊本高専公式サイトの<br>アクセシビリティ評価</h1>
      <p class="lead">${esc(data.course)} ― 班「${esc(data.team)}」の進捗と、生成AIとのやり取りの記録です。</p>

      <section class="mission" aria-labelledby="mission-h">
        <h2 id="mission-h" style="margin-top:0">ミッション</h2>
        <p><a href="https://kumamoto-nct.ac.jp" rel="noopener">kumamoto-nct.ac.jp</a> の「アクセシビリティ」を評価する。</p>
        <ul>
          <li>「使いにくい」という感想ではなく、誰がやっても同じ結果になる<strong>客観的な評価手法</strong>を検討する</li>
          <li>その手法で実際に評価し、<strong>改善策を考案</strong>して効果を論理的に説明する</li>
          <li>ペルソナ（属性：小中高生・保護者・企業・地域の方／特性：視覚・聴覚障害、色覚異常、四肢障害）を設定する</li>
        </ul>
      </section>

      <h2>メンバー</h2>
      <ul class="cards">
        ${data.members
          .map((m) => {
            const latest = m.entries[0];
            return `<li class="card" style="--member:var(--${m.id})">
              <h3><a href="#/m/${m.id}">${esc(m.name)}</a></h3>
              <p class="meta">${m.entries.length} 件の記録</p>
              <p class="latest">${latest ? `最新：${fmtDate(latest.date)}<br>${esc(latest.title)}` : "まだ記録がありません"}</p>
            </li>`;
          })
          .join("")}
      </ul>

      <h2 id="timeline-h">すべての記録</h2>
      ${entries.length ? toolbar(true) + `<ul class="entries" id="entry-list" aria-labelledby="timeline-h"></ul>` : emptyBox()}
    `;
    if (entries.length) bindList(entries, true);
  }

  function viewMember(id) {
    const m = memberById(id);
    if (!m) return viewNotFound();
    renderNav(id);
    setTitle(m.name);
    state.member = "all";
    main.innerHTML = `
      <nav class="breadcrumb" aria-label="パンくずリスト"><ol><li><a href="#/">班トップ</a></li><li aria-current="page">${esc(m.name)}</li></ol></nav>
      <h1><span class="dot" style="background:var(--${m.id});width:16px;height:16px;margin-right:10px;vertical-align:middle" aria-hidden="true"></span>${esc(m.name)} のポートフォリオ</h1>
      <p class="lead">${m.entries.length} 件の記録（新しい順）</p>
      ${m.entries.length ? toolbar(false) + `<ul class="entries" id="entry-list" aria-label="${esc(m.name)} の記録一覧"></ul>` : emptyBox(m.id)}
    `;
    if (m.entries.length) bindList(m.entries, false);
  }

  function toolbar(withMember) {
    return `<div class="toolbar" role="search">
      <div class="field"><label for="q">キーワードで絞り込み</label>
        <input id="q" type="search" value="${esc(state.q)}" placeholder="例：ペルソナ、色覚、ChatGPT" autocomplete="off"></div>
      ${
        withMember
          ? `<div class="field"><label for="who">メンバー</label>
        <select id="who"><option value="all">全員</option>${data.members
          .map((m) => `<option value="${m.id}" ${state.member === m.id ? "selected" : ""}>${esc(m.name)}</option>`)
          .join("")}</select></div>`
          : ""
      }
      <p id="count" class="lead" style="margin:0 0 10px" aria-live="polite"></p>
    </div>`;
  }

  function bindList(entries, showMember) {
    const list = document.getElementById("entry-list");
    const count = document.getElementById("count");
    const draw = () => {
      const shown = filterEntries(entries);
      list.innerHTML = shown.map((e) => entryItem(e, showMember)).join("") || `<li class="empty">条件に合う記録がありません</li>`;
      count.textContent = `${shown.length} / ${entries.length} 件を表示`;
    };
    const q = document.getElementById("q");
    q.addEventListener("input", () => { state.q = q.value; draw(); });
    const who = document.getElementById("who");
    if (who) who.addEventListener("change", () => { state.member = who.value; draw(); });
    draw();
  }

  async function viewEntry(path) {
    const e = allEntries().find((x) => x.path === path);
    if (!e) return viewNotFound();
    const m = memberById(e.member);
    renderNav(m.id);
    setTitle(e.title);
    const url = encPath(e.path);

    main.innerHTML = `
      <nav class="breadcrumb" aria-label="パンくずリスト"><ol>
        <li><a href="#/">班トップ</a></li><li><a href="#/m/${m.id}">${esc(m.name)}</a></li><li aria-current="page">${esc(e.name)}</li>
      </ol></nav>
      <h1>${esc(e.title)}</h1>
      <ul class="doc-meta" aria-label="記録の情報">
        <li class="chip"><span class="dot" style="background:var(--${m.id})" aria-hidden="true"></span>${esc(m.name)}</li>
        <li class="chip">${fmtDate(e.date)}</li>
        ${e.tool ? `<li class="chip">${esc(e.tool)}</li>` : ""}
        ${e.tags.map((t) => `<li class="chip">#${esc(t)}</li>`).join("")}
      </ul>
      <article class="doc" id="doc" aria-label="${esc(e.title)}"><p class="loading">読み込み中…</p></article>
      <div class="actions">
        <a class="btn" href="${url}" download>ファイルをダウンロード</a>
        <a class="btn" href="#/m/${m.id}">${esc(m.name)} の一覧に戻る</a>
      </div>`;

    const doc = document.getElementById("doc");
    try {
      if (e.kind === "markdown" || e.kind === "text") {
        const res = await fetch(url);
        if (!res.ok) throw new Error(res.status);
        let text = await res.text();
        text = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, ""); // front matter を除く
        if (e.kind === "markdown" && window.marked && window.DOMPurify) {
          doc.innerHTML = DOMPurify.sanitize(marked.parse(text, { gfm: true }));
          fixRelative(doc, e.path);
          // 本文の先頭 h1 がタイトルと同じなら重複を避けて消す
          const h1 = doc.querySelector("h1");
          if (h1 && h1 === doc.firstElementChild && h1.textContent.trim() === e.title) h1.remove();
          doc.querySelectorAll("h1").forEach((h) => { const n = document.createElement("h2"); n.innerHTML = h.innerHTML; h.replaceWith(n); });
          doc.querySelectorAll("table").forEach((t) => { const w = document.createElement("div"); w.className = "table-wrap"; w.tabIndex = 0; w.setAttribute("role", "region"); w.setAttribute("aria-label", "表（横にスクロールできます）"); t.replaceWith(w); w.appendChild(t); });
        } else {
          doc.innerHTML = `<pre class="plain">${esc(text)}</pre>`;
        }
      } else if (e.kind === "image") {
        doc.innerHTML = `<img src="${url}" alt="${esc(e.title)}">`;
      } else if (e.kind === "pdf" || e.kind === "html") {
        doc.innerHTML = `<iframe src="${url}" title="${esc(e.title)}" ${e.kind === "html" ? 'sandbox=""' : ""}></iframe>
          <p><a href="${url}" target="_blank" rel="noopener">新しいタブで開く</a></p>`;
      } else {
        doc.innerHTML = `<p>このファイル形式はブラウザ上で表示できません。下のボタンからダウンロードしてください。</p>`;
      }
    } catch (err) {
      doc.innerHTML = `<p>ファイルを読み込めませんでした（${esc(err.message)}）。</p>`;
    }
  }

  // Markdown 内の相対パス（画像・リンク）をファイルの場所基準に直す
  function fixRelative(root, filePath) {
    const dir = filePath.split("/").slice(0, -1).join("/") + "/";
    const isRel = (u) => u && !/^([a-z]+:|#|\/)/i.test(u);
    const resolve = (u) => new URL(u, "https://x/" + dir).pathname.slice(1);
    root.querySelectorAll("img[src]").forEach((img) => {
      const s = img.getAttribute("src");
      if (isRel(s)) img.src = encPath(decodeURIComponent(resolve(s)));
      if (!img.hasAttribute("alt")) img.alt = "";
    });
    root.querySelectorAll("a[href]").forEach((a) => {
      const h = a.getAttribute("href");
      if (isRel(h)) {
        const p = decodeURIComponent(resolve(h));
        a.href = allEntries().some((x) => x.path === p) ? viewHref(p) : encPath(p);
      } else if (/^https?:/i.test(h)) {
        a.rel = "noopener";
      }
    });
  }

  function viewNotFound() {
    renderNav("");
    setTitle("ページが見つかりません");
    main.innerHTML = `<h1>ページが見つかりません</h1><p><a href="#/">班トップに戻る</a></p>`;
  }

  // ---------- router ----------
  function route() {
    const h = location.hash.replace(/^#/, "") || "/";
    if (h.startsWith("/m/")) viewMember(decodeURIComponent(h.slice(3)));
    else if (h.startsWith("/v/")) viewEntry(h.slice(3).split("/").map(decodeURIComponent).join("/"));
    else if (h === "/" || h === "") viewHome();
    else viewNotFound();
    focusMain();
    announce(document.title);
  }

  fetch("manifest.json", { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then((json) => {
      data = json;
      const g = document.getElementById("generated-at");
      if (data.generated_at) g.textContent = `最終更新：${data.generated_at.replace("T", " ").slice(0, 16)}`;
      window.addEventListener("hashchange", route);
      route();
    })
    .catch((err) => {
      main.innerHTML = `<h1>読み込みエラー</h1><p>manifest.json を読み込めませんでした（${esc(err.message)}）。<code>python3 scripts/build.py</code> を実行してから <code>_site/</code> を開いてください。</p>`;
    });
})();
