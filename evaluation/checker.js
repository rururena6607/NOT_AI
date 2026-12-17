/*!
 * NOT_AI アクセシビリティ・チェッカー
 *
 * 評価したいページを開き、ブックマークレットとして実行するか、
 * 開発者ツール（F12）の Console に全文を貼り付けて Enter で実行します。
 *
 * ・生成AIは使っていません。決められたルールで HTML を数えるだけなので、
 *   誰が実行しても同じページなら同じ結果になります（＝客観的な評価の土台）。
 * ・判定（◯△✕）の基準は evaluation/README.md の「判定基準」と同じです。
 * ・結果は評価シートにそのまま貼れる Markdown 形式でクリップボードにコピーされます。
 * ・「内容が適切か」「文章が分かりやすいか」など人の判断が必要な部分は、
 *   ここで出した候補を見ながら最終的に人が決めてください。
 */
(() => {
  "use strict";
  const PANEL_ID = "notai-a11y-panel";
  document.getElementById(PANEL_ID)?.remove();

  // ---------------- 共通 ----------------
  const isVisible = (el) => {
    if (!(el instanceof Element)) return false;
    if (el.closest("[hidden],[aria-hidden='true']")) return false;
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const txt = (s) => (s || "").replace(/\s+/g, " ").trim();
  const short = (s, n = 40) => (s.length > n ? s.slice(0, n) + "…" : s);
  const describe = (el) => {
    let d = el.tagName.toLowerCase();
    if (el.id) d += "#" + el.id;
    else if (el.classList.length) d += "." + [...el.classList].slice(0, 2).join(".");
    return d;
  };

  // アクセシブルネーム（読み上げで読まれる名前）の簡易計算
  function accName(el) {
    const lb = el.getAttribute("aria-labelledby");
    if (lb) {
      const t = lb.split(/\s+/).map((id) => txt(document.getElementById(id)?.textContent)).join(" ");
      if (txt(t)) return txt(t);
    }
    const al = el.getAttribute("aria-label");
    if (txt(al)) return txt(al);
    if (el.tagName === "IMG" || (el.tagName === "INPUT" && el.type === "image")) return txt(el.getAttribute("alt"));
    if (["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName)) {
      if (el.id) {
        const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (l && txt(l.textContent)) return txt(l.textContent);
      }
      const wrap = el.closest("label");
      if (wrap && txt(wrap.textContent)) return txt(wrap.textContent);
      if (["submit", "button", "reset"].includes(el.type) && txt(el.value)) return txt(el.value);
      return txt(el.getAttribute("title"));
    }
    // 子要素から（img の alt も含める）
    let out = "";
    const walk = (n) => {
      if (n.nodeType === 3) out += n.textContent;
      else if (n.nodeType === 1) {
        const e = n;
        if (e.getAttribute("aria-hidden") === "true") return;
        const st = getComputedStyle(e);
        if (st.display === "none" || st.visibility === "hidden") return;
        if (e.tagName === "IMG") out += " " + (e.getAttribute("alt") || "") + " ";
        else if (e.tagName === "SVG" || e.tagName === "svg") out += " " + (e.getAttribute("aria-label") || e.querySelector("title")?.textContent || "") + " ";
        else if (e.getAttribute("aria-label")) out += " " + e.getAttribute("aria-label") + " ";
        else e.childNodes.forEach(walk);
      }
    };
    el.childNodes.forEach(walk);
    if (txt(out)) return txt(out);
    return txt(el.getAttribute("title"));
  }

  const grade = (n, ok = 0, mid = 3) => (n <= ok ? "◯" : n <= mid ? "△" : "✕");
  const results = [];
  const add = (id, label, mark, detail, items = []) => results.push({ id, label, mark, detail, items });

  // ---------------- C1 画像の alt ----------------
  {
    const imgs = [...document.querySelectorAll("img, input[type=image], [role=img]")].filter(isVisible);
    const noAlt = [], suspicious = [], empty = [];
    const badWord = /^(画像|写真|イメージ|image|img|photo|picture|icon|アイコン|バナー|banner|spacer|logo|ロゴ)$/i;
    for (const el of imgs) {
      if (el.getAttribute("role") === "img" && el.tagName !== "IMG") {
        if (!accName(el)) noAlt.push(el);
        continue;
      }
      if (!el.hasAttribute("alt")) { noAlt.push(el); continue; }
      const a = txt(el.getAttribute("alt"));
      if (a === "") {
        // リンクやボタンの中で唯一の中身なのに alt="" → 名前がなくなる
        const host = el.closest("a,button");
        if (host && !accName(host)) noAlt.push(el); else empty.push(el);
      } else if (badWord.test(a) || /\.(jpe?g|png|gif|webp|svg)$/i.test(a) || /^[\w-]+_\d+$/.test(a)) {
        suspicious.push(el);
      }
    }
    const bad = noAlt.length + suspicious.length;
    add("C1", "画像の alt", imgs.length ? grade(bad) : "—",
      `画像 ${imgs.length} 件／alt なし ${noAlt.length}・不適切な疑い ${suspicious.length}・装飾扱い(alt="") ${empty.length}`,
      [...noAlt.map((e) => ["alt なし", describe(e), short(e.currentSrc || e.src || "")]),
       ...suspicious.map((e) => ["不適切な疑い", `alt="${e.alt}"`, short(e.currentSrc || e.src || "")])]);
  }

  // 本文の文（C2 の「見出しが足りない」判定と C11 で使う）
  const sentences = (() => {
    const root = document.querySelector("main,[role=main]") || document.body;
    const text = [...root.querySelectorAll("p,li,dd,td")].filter(isVisible).map((e) => txt(e.innerText)).join("。");
    return text.split(/[。！？!?]/).map(txt).filter((s) => s.length >= 5);
  })();

  // ---------------- C2 見出しの順番と数 ----------------
  {
    const hs = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6,[role=heading]")].filter(isVisible);
    const lv = (h) => (h.getAttribute("role") === "heading" ? +h.getAttribute("aria-level") || 2 : +h.tagName[1]);
    const h1 = hs.filter((h) => lv(h) === 1).length;
    const skips = [];
    let prev = 0;
    for (const h of hs) {
      const l = lv(h);
      if (prev && l > prev + 1) skips.push([`h${prev} → h${l}`, short(txt(h.textContent))]);
      prev = l;
    }
    const emptyH = hs.filter((h) => !accName(h)).length;
    // h2 以下の見出しが1つもない＝本文に区切りの見出しがなく、「見出しで移動」が使えない
    const sub = hs.filter((h) => lv(h) >= 2).length;
    const noSub = sub === 0 && sentences.length >= 10;
    const problems = skips.length + emptyH + (h1 === 1 ? 0 : 1);
    const mark = h1 === 0 || noSub ? "✕" : grade(problems, 0, 2);
    add("C2", "見出しの順番と数", mark,
      `見出し ${hs.length} 件（h2 以下 ${sub} 件）／h1 ${h1} 個・レベルの飛び ${skips.length} 箇所・空の見出し ${emptyH} 件` +
        (noSub ? `／本文が ${sentences.length} 文あるのに区切りの見出しがない` : ""),
      [...skips.map((s) => ["飛び", ...s]), ["(一覧)", hs.map((h) => "h" + lv(h)).join(" "), ""]]);
  }

  // ---------------- C3 リンクの文言 ----------------
  const links = [...document.querySelectorAll("a[href]")].filter(isVisible);
  {
    const vague = /^(こちら|ここ|これ|詳細|詳しく|詳しくは|詳しくはこちら|詳細はこちら|詳細を見る|もっと見る|続きを読む|続き|more|read more|click here|here|link|リンク|クリック|こちらをクリック|>|＞|»|→|一覧|一覧へ|一覧を見る|view more|details?)$/i;
    const bad = [], noname = [];
    for (const a of links) {
      const n = accName(a);
      if (!n) noname.push(a);
      else if (vague.test(n.replace(/[\s　>＞»→]+$/g, "").trim() || n)) bad.push([n, a]);
    }
    add("C3", "リンクの文言", grade(bad.length),
      `リンク ${links.length} 件／「こちら」「詳細」型 ${bad.length} 件（名前のないリンク ${noname.length} 件は C4 で数える）`,
      bad.map(([n, a]) => ["曖昧", `「${short(n, 20)}」`, short(a.getAttribute("href"))]));
  }

  // ---------------- C4 名前のないボタン・リンク ----------------
  {
    const ctrls = [...document.querySelectorAll("a[href],button,[role=button],input[type=button],input[type=submit],input[type=reset],input[type=image],summary")].filter(isVisible);
    const nameless = ctrls.filter((c) => !accName(c));
    add("C4", "アイコンだけのボタンの名前", grade(nameless.length),
      `ボタン・リンク ${ctrls.length} 件／名前がない（読み上げで「ボタン」「リンク」としか言われない） ${nameless.length} 件`,
      nameless.map((c) => ["名前なし", describe(c), short(c.getAttribute("href") || c.outerHTML.slice(0, 60))]));
  }

  // ---------------- C5 入力欄のラベル ----------------
  {
    const fields = [...document.querySelectorAll("input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]),select,textarea")].filter(isVisible);
    const nolabel = [], placeholderOnly = [];
    for (const f of fields) {
      if (accName(f)) continue;
      if (txt(f.getAttribute("placeholder"))) placeholderOnly.push(f); else nolabel.push(f);
    }
    add("C5", "入力欄のラベル", fields.length ? grade(nolabel.length + placeholderOnly.length, 0, 1) : "—",
      `入力欄 ${fields.length} 件／ラベルなし ${nolabel.length}・placeholder だけ ${placeholderOnly.length}`,
      [...nolabel.map((f) => ["ラベルなし", describe(f), f.type || f.tagName.toLowerCase()]),
       ...placeholderOnly.map((f) => ["placeholder のみ", describe(f), `"${short(f.placeholder, 20)}"`])]);
  }

  // ---------------- C6 lang とタイトル ----------------
  {
    const lang = document.documentElement.getAttribute("lang") || "";
    const title = txt(document.title);
    const okLang = /^ja\b/i.test(lang);
    const okTitle = title.length > 0;
    const n = (okLang ? 0 : 1) + (okTitle ? 0 : 1);
    add("C6", "lang=\"ja\" とページタイトル", n === 0 ? "◯" : n === 1 ? "△" : "✕",
      `lang="${lang || "（なし）"}"／title「${short(title || "（なし）", 50)}」`);
  }

  // ---------------- タブ順（C7・M4・M5 で使う） ----------------
  const focusables = [...document.querySelectorAll(
    "a[href],area[href],button,input:not([type=hidden]),select,textarea,summary,iframe,[tabindex],[contenteditable=true],audio[controls],video[controls]"
  )].filter((el) => {
    if (el.disabled) return false;
    const ti = el.getAttribute("tabindex");
    if (ti !== null && +ti < 0) return false;
    return isVisible(el) || el.matches("a[href^='#']"); // スキップリンクは普段見えないことが多い
  });
  const positive = focusables.filter((e) => +e.getAttribute("tabindex") > 0).sort((a, b) => +a.getAttribute("tabindex") - +b.getAttribute("tabindex"));
  const tabOrder = [...positive, ...focusables.filter((e) => !(+e.getAttribute("tabindex") > 0))];

  // ---------------- C7 スキップリンク ----------------
  {
    const skipWord = /(本文|メイン|コンテンツ|skip|main|content)/i;
    const cands = [...document.querySelectorAll("a[href^='#']")].filter((a) => skipWord.test(accName(a)) && a.getAttribute("href").length > 1);
    const sk = cands[0];
    let mark = "✕", detail = "スキップリンクが見つからない";
    if (sk) {
      const idx = tabOrder.indexOf(sk) + 1;
      const target = document.getElementById(decodeURIComponent(sk.getAttribute("href").slice(1)));
      const issues = [];
      if (idx !== 1) issues.push(`最初の Tab ではない（${idx || "?"} 回目）`);
      if (!target) issues.push("移動先が存在しない");
      mark = issues.length ? "△" : "◯";
      detail = `「${accName(sk)}」→ ${sk.getAttribute("href")}` + (issues.length ? `／${issues.join("・")}` : "／1回目の Tab で出る・移動先あり");
    }
    add("C7", "「本文へ移動」スキップリンク", mark, detail);
  }

  // ---------------- C8 ランドマーク ----------------
  {
    // header / footer は article・section などの中にあるとランドマークにならない
    const top = (tag, role) => [...document.querySelectorAll(`${tag},[role=${role}]`)]
      .filter((e) => e.getAttribute("role") === role || !e.parentElement.closest("article,aside,main,nav,section")).length;
    const header = top("header", "banner");
    const nav = document.querySelectorAll("nav,[role=navigation]").length;
    const main = document.querySelectorAll("main,[role=main]").length;
    const footer = top("footer", "contentinfo");
    const kinds = [header, nav, main, footer].filter(Boolean).length;
    let mark = kinds === 4 && main === 1 ? "◯" : kinds >= 2 ? "△" : "✕";
    add("C8", "header・nav・main・footer", mark, `header ${header}・nav ${nav}・main ${main}・footer ${footer}（main は1つが正しい）`);
  }

  // ---------------- C9 コントラスト比 ----------------
  {
    const parse = (c) => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat);
      return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] };
    };
    const lum = ({ r, g, b }) => {
      const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const blend = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
    const bgOf = (el) => {
      const layers = [];
      for (let e = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.backgroundImage && s.backgroundImage !== "none") return { unknown: true };
        const c = parse(s.backgroundColor);
        if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
      }
      let bg = { r: 255, g: 255, b: 255, a: 1 };
      for (const l of layers.reverse()) bg = blend(l, bg);
      return bg;
    };
    const seen = new Set();
    const fails = [];
    let checked = 0, unknown = 0, minRatio = 21;
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (txt(n.textContent) ? 1 : 2) });
    while (tw.nextNode()) {
      const el = tw.currentNode.parentElement;
      if (!el || seen.has(el) || !isVisible(el) || el.closest("#" + PANEL_ID)) continue;
      seen.add(el);
      const s = getComputedStyle(el);
      const fg = parse(s.color);
      const bg = bgOf(el);
      if (!fg) continue;
      if (bg.unknown) { unknown++; continue; }
      const f = fg.a < 1 ? blend(fg, bg) : fg;
      const L1 = lum(f), L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(s.fontSize);
      const bold = +s.fontWeight >= 700 || s.fontWeight === "bold";
      const large = size >= 24 || (bold && size >= 18.66);
      const need = large ? 3 : 4.5;
      checked++;
      minRatio = Math.min(minRatio, ratio);
      if (ratio < need) fails.push([ratio.toFixed(2) + ":1", `基準 ${need}:1`, short(txt(el.textContent), 30)]);
    }
    add("C9", "文字と背景のコントラスト比", grade(fails.length, 0, 5),
      `文字の要素 ${checked} 件を計算／基準未満 ${fails.length} 件・最小 ${minRatio.toFixed(2)}:1・背景が画像で計算不可 ${unknown} 件（これは目視で確認）`,
      fails.sort((a, b) => parseFloat(a[0]) - parseFloat(b[0])));
  }

  // ---------------- C10 PDF リンクのファイル形式 ----------------
  {
    const pdfs = links.filter((a) => /\.pdf(\?|#|$)/i.test(a.getAttribute("href")));
    // リンク文言＋直後の文字（「募集要項（PDF：120KB）」のように外に書く例もあるため）＋直後のアイコンの alt
    const around = (a) => {
      let s = accName(a) + " " + txt(a.getAttribute("title"));
      const n = a.nextSibling;
      if (n?.nodeType === 3) s += " " + txt(n.textContent).slice(0, 20);
      else if (n?.nodeType === 1) s += " " + accName(n).slice(0, 20);
      return s;
    };
    const nofmt = pdfs.filter((a) => !/pdf/i.test(around(a)));
    const nosize = pdfs.filter((a) => !/\d+(\.\d+)?\s*(KB|MB|キロ|メガ)/i.test(around(a)));
    add("C10", "PDF リンクのファイル形式表記", pdfs.length ? grade(nofmt.length) : "—",
      `PDF へのリンク ${pdfs.length} 件／「PDF」の表記なし ${nofmt.length} 件（参考：容量の表記なし ${nosize.length} 件）`,
      nofmt.map((a) => ["形式表記なし", `「${short(accName(a), 25)}」`, short(a.getAttribute("href"))]));
  }

  // ---------------- C11 文章の分かりやすさ（指標） ----------------
  {
    const sents = sentences;
    const long = sents.filter((s) => s.length > 60);
    const rate = sents.length ? (long.length / sents.length) * 100 : 0;
    const mark = !sents.length ? "—" : rate < 10 ? "◯" : rate < 30 ? "△" : "✕";
    add("C11", "文章の分かりやすさ（参考指標）", mark,
      `文 ${sents.length} 件／60文字を超える長い文 ${long.length} 件（${rate.toFixed(0)}%）※専門用語・言い回しは人が読んで判断`,
      long.slice(0, 10).map((s) => ["長い文", s.length + "文字", short(s, 50)]));
  }

  // ---------------- M4 / M5 Tab 回数（計算値） ----------------
  {
    const find = (re) => {
      const i = tabOrder.findIndex((e) => re.test(accName(e)));
      return i < 0 ? null : { n: i + 1, name: accName(tabOrder[i]) };
    };
    const acc = find(/(アクセス|交通|所在地|地図|access)/i);
    const con = find(/(問い合わせ|問合せ|問合わせ|お問合|連絡先|contact)/i);
    add("M4", "アクセスまでの Tab 回数（計算値）", "", acc ? `${acc.n} 回（「${short(acc.name, 20)}」）※実際に押した回数と比べる` : "見つからない");
    add("M5", "問い合わせ先までの Tab 回数（計算値）", "", con ? `${con.n} 回（「${short(con.name, 20)}」）※実際に押した回数と比べる` : "見つからない");
  }

  // ---------------- 出力 ----------------
  const now = new Date();
  const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const md = [
    `<!-- チェッカー結果 ${ts} ${location.href} -->`,
    "| ID | 項目 | チェッカー | 詳細 |",
    "| --- | --- | --- | --- |",
    ...results.map((r) => `| ${r.id} | ${r.label} | ${r.mark || "-"} | ${r.detail.replace(/\|/g, "／")} |`),
  ].join("\n");

  console.log("%cNOT_AI アクセシビリティ・チェッカー", "font-size:16px;font-weight:bold");
  console.log(location.href, ts);
  console.table(results.map(({ id, label, mark, detail }) => ({ ID: id, 項目: label, 判定: mark, 詳細: detail })));
  for (const r of results) if (r.items.length) { console.groupCollapsed(`${r.id} ${r.label}：該当 ${r.items.length} 件`); console.table(r.items); console.groupEnd(); }

  // 画面右上に結果パネル
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const panel = document.createElement("section");
  panel.id = PANEL_ID;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "アクセシビリティ・チェッカーの結果");
  panel.style.cssText = "all:initial;position:fixed;z-index:2147483647;top:12px;right:12px;width:min(520px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;background:#fff;color:#111;border:2px solid #111;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.3);font:14px/1.6 system-ui,sans-serif;padding:14px 16px";
  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
      <strong style="font-size:16px">チェッカー結果</strong>
      <span>
        <button type="button" data-a="copy" style="font:inherit;padding:4px 10px;border:1px solid #111;border-radius:6px;background:#111;color:#fff;cursor:pointer">Markdown をコピー</button>
        <button type="button" data-a="close" aria-label="閉じる" style="font:inherit;padding:4px 10px;border:1px solid #111;border-radius:6px;background:#fff;color:#111;cursor:pointer">✕ 閉じる</button>
      </span>
    </div>
    <p style="margin:0 0 8px;color:#444;font-size:12px">${esc(location.href)}<br>${ts}　※ 該当箇所の一覧は Console（F12）に出ています</p>
    <table style="border-collapse:collapse;width:100%">
      ${results.map((r) => `<tr><th scope="row" style="text-align:left;vertical-align:top;padding:4px 6px;border-top:1px solid #ddd;white-space:nowrap">${r.id}</th>
        <td style="vertical-align:top;padding:4px 6px;border-top:1px solid #ddd;font-size:18px;text-align:center">${esc(r.mark || "")}</td>
        <td style="vertical-align:top;padding:4px 6px;border-top:1px solid #ddd"><b>${esc(r.label)}</b><br><span style="font-size:12px;color:#333">${esc(r.detail)}</span></td></tr>`).join("")}
    </table>
    <p data-a="msg" role="status" style="margin:8px 0 0;font-size:12px;color:#0a5"></p>`;
  document.body.appendChild(panel);
  const msg = panel.querySelector("[data-a=msg]");
  const copy = async () => {
    try { await navigator.clipboard.writeText(md); msg.textContent = "コピーしました。評価シートに貼り付けてください。"; }
    catch { console.log(md); msg.textContent = "コピーできませんでした。Console に出した Markdown を使ってください。"; }
  };
  panel.querySelector("[data-a=copy]").addEventListener("click", copy);
  panel.querySelector("[data-a=close]").addEventListener("click", () => panel.remove());
  panel.querySelector("[data-a=copy]").focus();
  console.log(md);
  return results;
})();
