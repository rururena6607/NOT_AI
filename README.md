# NOT_AI — アクセシビリティ評価演習 ポートフォリオ

第21回〜 Webサイトの UI／UX／サイト構造改善演習
**ミッション：熊本高専公式ウェブサイト（https://kumamoto-nct.ac.jp）の「アクセシビリティ」を評価する**

| メンバー | フォルダ |
| --- | --- |
| 廣橋 | [`portfolio/hirohashi/`](portfolio/hirohashi/) |
| 川本 | [`portfolio/kawamoto/`](portfolio/kawamoto/) |
| 坂田 | [`portfolio/sakata/`](portfolio/sakata/) |

公開サイト：https://rururena6607.github.io/NOT_AI/

---

## 使い方（ふだんやること）

1. 自分のフォルダに `YYYY-MM-DD_テーマ.md` という名前でファイルを追加する
   - ひな形：[`templates/daily-ai-log.md`](templates/daily-ai-log.md)
   - AI にその日のやり取りを出力させるプロンプト：[`templates/export-prompt.md`](templates/export-prompt.md)
2. `main` ブランチに push する（GitHub の画面で「Add file → Upload files」でも OK）
3. 1〜2分で GitHub Actions がサイトを作り直し、公開サイトに反映される

ブラウザだけで追加する場合：GitHub でこのリポジトリを開く → `portfolio/自分の名前/` → **Add file** → **Create new file**（または **Upload files**）→ **Commit changes**。

### サイトに載るファイル

| 種類 | 拡張子 | サイトでの表示 |
| --- | --- | --- |
| Markdown | `.md` | 整形して表示（表・画像・リンク対応） |
| テキスト | `.txt` | そのまま表示 |
| PDF / HTML | `.pdf` `.html` | ページ内に埋め込み表示 |
| 画像 | `.png` `.jpg` `.gif` `.webp` `.svg` | 表示 |
| その他 | `.docx` `.pptx` `.xlsx` `.json` | ダウンロードリンク |

- 一覧は **ファイル名（またはヘッダーの `date:`）の日付** の新しい順に並びます
- `_` や `.` で始まるファイル・フォルダ、`README.md` は載りません（下書き置き場に使えます）
- Markdown 先頭のヘッダー（`title` `date` `tool` `tags` `summary`）は任意です。書くと一覧が見やすくなります

## アクセシビリティ評価のやり方

- 手順と ◯△✕ の判定基準：[`evaluation/README.md`](evaluation/README.md)（サイトの「評価手法」）
- 評価シートのひな形：[`templates/evaluation-sheet.md`](templates/evaluation-sheet.md)
  → `portfolio/自分のフォルダ/eval/2026-12-17_P1_トップ.md` のように保存。スクショは `eval/shots/` へ
- チェッカー（C1〜C11 を機械的に数えるスクリプト）：サイトの「評価ツール」からブックマークレットで使う
- 3人のシートは、先頭の `page:` が同じものどうしがサイトの「評価比較」に並び、判定のずれと一致率が出ます

## 生成AIの利用ルール（授業より）

- 使ってよいのは **無料プランのみ**：ChatGPT 無料版／学校アカウントの Gemini・Copilot（ローカル LLM は NG）
- **使った日は毎日、その日のやり取りをポートフォリオとして出力させ、ここに保存する** → 最終発表で提出

## 評価の観点（採点基準）

- ペルソナ（ユーザー像・行動）を設定できているか
  - 属性：性別、年齢、学校（小・中・高校生）、保護者、企業、地域の方
  - 特性：視覚障害、聴覚障害、色覚異常、四肢障害
- サイトの構造／インタフェースの問題点を明らかにし、考察できているか
- 改善策を考案し、その効果を論理的に説明できるか

---

## 仕組み（管理者向け）

```
portfolio/
  members.json        … メンバー一覧（名前・フォルダ名）
  hirohashi/ kawamoto/ sakata/
site/                 … サイトのひな形（HTML / CSS / JS）
scripts/build.py      … portfolio/ を走査して _site/ と manifest.json を生成
templates/            … 記録・評価シートのひな形、AI 出力用プロンプト
evaluation/           … 評価手法（README.md）とチェッカー（checker.js）
.github/workflows/pages.yml … push のたびにビルドして GitHub Pages に公開
```

手元で確認する：

```bash
python3 scripts/build.py && python3 -m http.server -d _site
```

→ http://localhost:8000 を開く。

メンバーを追加・変更するときは `portfolio/members.json` を編集し、同じ名前のフォルダを作るだけです。

### 初回だけ必要な設定

GitHub のリポジトリで **Settings → Pages → Build and deployment → Source** を **GitHub Actions** にする。
