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
  const allDocs = () => [...allEntries(), ...(data.docs || [])];
  const METHOD_PATH = "evaluation/README.md";
  const MARK_TEXT = { "◯": "問題なし", "△": "一部問題あり", "✕": "問題あり", "—": "対象なし" };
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
      `<li><a href="${viewHref(METHOD_PATH)}" ${current === "method" ? 'aria-current="page"' : ""}>評価手法</a></li>`,
      `<li><a href="#/compare" ${current === "compare" ? 'aria-current="page"' : ""}>評価比較</a></li>`,
      `<li><a href="#/tools" ${current === "tools" ? 'aria-current="page"' : ""}>評価ツール</a></li>`,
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
      e.evaluation ? `<li class="chip">評価シート：${esc(e.evaluation.page)}</li>` : "",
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

      <p class="actions" style="margin-top:12px">
        <a class="btn" href="${viewHref(METHOD_PATH)}">評価手法と判定基準</a>
        <a class="btn" href="#/compare">3人の評価を比べる</a>
        <a class="btn" href="#/tools">チェッカーを使う</a>
      </p>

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
    const e = allDocs().find((x) => x.path === path);
    if (!e) return viewNotFound();
    if (!e.member) return viewDoc(e);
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

    await loadInto(document.getElementById("doc"), e, url);
  }

  async function loadInto(doc, e, url) {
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
        a.href = allDocs().some((x) => x.path === p) ? viewHref(p) : encPath(p);
      } else if (/^https?:/i.test(h)) {
        a.rel = "noopener";
      }
    });
  }

  // 班共通の文書（評価手法など）
  async function viewDoc(e) {
    renderNav(e.path === METHOD_PATH ? "method" : "");
    setTitle(e.title);
    const url = encPath(e.path);
    main.innerHTML = `
      <nav class="breadcrumb" aria-label="パンくずリスト"><ol><li><a href="#/">班トップ</a></li><li aria-current="page">${esc(e.title)}</li></ol></nav>
      <h1>${esc(e.title)}</h1>
      ${e.summary ? `<p class="lead">${esc(e.summary)}</p>` : ""}
      <article class="doc" id="doc" aria-label="${esc(e.title)}"><p class="loading">読み込み中…</p></article>
      <div class="actions"><a class="btn" href="#/compare">評価比較へ</a><a class="btn" href="#/tools">チェッカーを使う</a></div>`;
    await loadInto(document.getElementById("doc"), e, url);
  }

  // ---------- 評価比較 ----------
  const markCell = (mark) =>
    mark ? `<span class="mark" aria-hidden="true">${esc(mark)}</span><span class="mark-text">${MARK_TEXT[mark] || ""}</span>` : `<span class="muted">未記入</span>`;
  const idOrder = (id) => (id[0] === "M" ? 0 : 100) + parseInt(id.slice(1), 10);

  function viewCompare() {
    renderNav("compare");
    setTitle("評価比較");
    const sheets = allEntries().filter((e) => e.evaluation);
    const pages = [...new Set(sheets.map((e) => e.evaluation.page.trim()))].sort((a, b) => a.localeCompare(b, "ja"));

    let html = `
      <nav class="breadcrumb" aria-label="パンくずリスト"><ol><li><a href="#/">班トップ</a></li><li aria-current="page">評価比較</li></ol></nav>
      <h1>評価比較</h1>
      <p class="lead">同じページを3人が評価した結果を並べています。判定が割れた項目（「ずれ」）は基準や操作の違いを話し合いましょう。判定基準は<a href="${viewHref(METHOD_PATH)}">評価手法</a>を参照。</p>`;

    if (!pages.length) {
      html += `<p class="empty">まだ評価シートがありません。<code>templates/evaluation-sheet.md</code> をコピーして
        <code>portfolio/自分のフォルダ/eval/</code> に置き、push すると表示されます。先頭の <code>page:</code> が同じシートどうしが比較されます。</p>`;
      main.innerHTML = html;
      return;
    }

    const summary = [];
    let body = "";
    pages.forEach((page, pi) => {
      // メンバーごとに、そのページの最新のシート
      const byMember = data.members.map((m) => ({
        m,
        e: sheets.filter((e) => e.member === m.id && e.evaluation.page.trim() === page).sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0],
      }));
      const ids = [...new Set(byMember.flatMap(({ e }) => (e ? Object.keys(e.evaluation.rows) : [])))].sort((a, b) => idOrder(a) - idOrder(b));
      let agree = 0, differ = 0;
      const rows = ids.map((id) => {
        const cells = byMember.map(({ e }) => (e ? e.evaluation.rows[id] : null));
        const label = cells.find((c) => c && c.label)?.label || id;
        const marks = cells.filter((c) => c && c.mark).map((c) => c.mark);
        const counts = cells.filter((c) => c && c.count != null).map((c) => c.count);
        let status = "—";
        if (marks.length >= 2) {
          if (new Set(marks).size === 1) { status = "一致"; agree++; } else { status = "ずれ"; differ++; }
        }
        const spread = counts.length >= 2 ? `<br><span class="muted">差 ${Math.max(...counts) - Math.min(...counts)} 回</span>` : "";
        return `<tr class="${status === "ずれ" ? "differ" : ""}">
          <th scope="row"><span class="id">${esc(id)}</span> ${esc(label)}</th>
          ${cells.map((c, i) => `<td>${c ? markCell(c.mark) + (c.count != null ? `<span class="count">${c.count} 回</span>` : "") + (c.memo ? `<span class="memo">${esc(c.memo)}</span>` : "") : byMember[i].e ? `<span class="muted">記入なし</span>` : ""}</td>`).join("")}
          <td class="status ${status === "ずれ" ? "is-differ" : status === "一致" ? "is-agree" : ""}">${status === "ずれ" ? "⚠ ずれ" : status === "一致" ? "✔ 一致" : "—"}${spread}</td>
        </tr>`;
      });
      const rate = agree + differ ? Math.round((agree / (agree + differ)) * 100) : null;
      summary.push({ page, pi, rate, agree, differ, n: byMember.filter((x) => x.e).length });
      const url = byMember.find((x) => x.e && x.e.evaluation.url)?.e.evaluation.url;
      body += `
        <section aria-labelledby="pg-${pi}" class="compare-section">
          <h2 id="pg-${pi}">${esc(page)}</h2>
          <p class="muted">${url ? `<a href="${esc(url)}" rel="noopener">${esc(url)}</a>　` : ""}評価済み ${byMember.filter((x) => x.e).length} / ${data.members.length} 人${rate != null ? `　一致率 <strong>${rate}%</strong>（${agree} / ${agree + differ} 項目）` : ""}</p>
          <div class="table-wrap" tabindex="0" role="region" aria-label="${esc(page)} の比較表（横にスクロールできます）">
            <table class="compare">
              <thead><tr><th scope="col">項目</th>${byMember.map(({ m, e }) => `<th scope="col"><span class="dot" style="background:var(--${m.id})" aria-hidden="true"></span>${e ? `<a href="${viewHref(e.path)}">${esc(m.name)}</a><br><span class="muted">${fmtDate(e.date)}</span>` : `${esc(m.name)}<br><span class="muted">未評価</span>`}</th>`).join("")}<th scope="col">比較</th></tr></thead>
              <tbody>${rows.join("")}</tbody>
            </table>
          </div>
        </section>`;
    });

    html += `
      <h2>ページごとの一致率</h2>
      <ul class="entries">${summary.map((s) => `<li class="entry" style="--member:var(--accent)">
        <span class="rate">${s.rate != null ? s.rate + "%" : "—"}</span>
        <h3><a href="#pg-${s.pi}" data-jump="pg-${s.pi}">${esc(s.page)}</a></h3>
        <p class="desc">評価済み ${s.n} 人・一致 ${s.agree} 項目・ずれ ${s.differ} 項目</p></li>`).join("")}
      </ul>` + body;
    main.innerHTML = html;
    main.querySelectorAll("[data-jump]").forEach((a) =>
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        const h = document.getElementById(a.dataset.jump);
        h.tabIndex = -1;
        h.focus();
        h.scrollIntoView();
      })
    );
  }

  // ---------- 評価ツール ----------
  async function viewTools() {
    renderNav("tools");
    setTitle("評価ツール");
    main.innerHTML = `
      <nav class="breadcrumb" aria-label="パンくずリスト"><ol><li><a href="#/">班トップ</a></li><li aria-current="page">評価ツール</li></ol></nav>
      <h1>評価ツール（チェッカー）</h1>
      <p class="lead">確認項目 C1〜C11 を、決められたルールで機械的に数えるスクリプトです。生成AIは使っていないので、同じページなら誰が実行しても同じ結果になります。</p>

      <h2>使い方 1：ブックマークレット（おすすめ）</h2>
      <ol>
        <li>ブックマークバーを表示する（Chrome / Edge：<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>B</kbd>）</li>
        <li>下のボタンをブックマークバーへドラッグする</li>
        <li>評価したいページを開き、ブックマークバーの「A11yチェック」を押す</li>
        <li>右上に結果が出る。「Markdown をコピー」を押し、評価シートの「チェッカー結果」に貼る</li>
      </ol>
      <p><a class="btn bookmarklet" id="bookmarklet" href="#">A11yチェック</a></p>
      <p class="muted">サイトの設定によってはブックマークレットが動かないことがあります。その場合は使い方 2 を使ってください。</p>

      <h2>使い方 2：開発者ツールのコンソールに貼る</h2>
      <ol>
        <li>評価したいページで <kbd>F12</kbd> を押し、「Console（コンソール）」タブを開く</li>
        <li>下の「コードをコピー」を押し、コンソールに貼り付けて <kbd>Enter</kbd>
          （初回は「allow pasting」と入力するよう求められることがあります）</li>
        <li>該当箇所の一覧（どの画像に alt がないか等）もコンソールに表で出ます</li>
      </ol>
      <p class="actions"><button type="button" class="btn" id="copy-code">コードをコピー</button>
        <a class="btn" href="evaluation/checker.js" download>checker.js をダウンロード</a></p>
      <p id="copy-msg" role="status" class="muted"></p>

      <h2>チェッカーでは分からないこと</h2>
      <ul>
        <li>alt の<strong>内容が適切か</strong>（「画像」「写真」などの怪しいものは候補として出す。最後は人が見る）</li>
        <li>背景が画像の部分のコントラスト（件数だけ出すので、WebAIM Contrast Checker で測る）</li>
        <li>専門用語やカタカナ語の多さ（長い文の割合だけ出す）</li>
        <li>M1〜M3 の操作テスト（Tab 回数 M4・M5 は計算値を出すので、手で数えた値と比べる）</li>
      </ul>`;

    const msg = document.getElementById("copy-msg");
    let code = "";
    try {
      const r = await fetch("evaluation/checker.js", { cache: "no-cache" });
      if (!r.ok) throw new Error(r.status);
      code = await r.text();
      document.getElementById("bookmarklet").href = "javascript:void%20" + encodeURIComponent(code.replace(/^\/\*![\s\S]*?\*\/\s*/, ""));
    } catch (err) {
      msg.textContent = "checker.js を読み込めませんでした。ダウンロードして使ってください。";
    }
    document.getElementById("bookmarklet").addEventListener("click", (ev) => {
      ev.preventDefault();
      msg.textContent = "このボタンは押すのではなく、ブックマークバーへドラッグしてください。";
    });
    document.getElementById("copy-code").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(code); msg.textContent = "コピーしました。評価したいページのコンソールに貼り付けてください。"; }
      catch { msg.textContent = "コピーできませんでした。checker.js をダウンロードして使ってください。"; }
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
    else if (h === "/compare") viewCompare();
    else if (h === "/tools") viewTools();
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
