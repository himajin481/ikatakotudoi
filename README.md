# 匿名Discordチャット (Anonymous Discord Chat) - フロントエンド

Webページから匿名でメッセージを投稿し、Cloudflare Workerを経由してDiscord Webhookへ送信するシステムのフロントエンドです。

ビルド環境不要、外部ライブラリなしの純粋な HTML / CSS / JavaScript で構成されており、**GitHub Pages** へそのまま配置して公開できます。

---

## 📁 ファイル構成

```text
├── index.html   # メインHTML (日本語UI・アクセシビリティ対応)
├── style.css    # ダークモードデザイン・レスポンシブスタイル
├── script.js    # 匿名ID管理・文字数監視・Worker連携
└── README.md    # 説明ドキュメント
```

---

## ✨ 主な機能・特徴

1. **GitHub Pages即時対応**:
   - ビルドやバンドラー不要。静的ホスティングに最適化。
2. **モダン＆シンプルなダークテーマ**:
   - Discordライクなカラーパレットと洗練されたUI。
   - スマートフォン（画面幅いっぱい）とPC（最大幅600px）の双方に対応。
3. **匿名ID自動生成＆保持**:
   - ページアクセス時に「`匿名 #4821`」のような4桁乱数IDを自動生成。
   - `localStorage` に保存し、リロードしても同一ブラウザ内では同じIDを維持。
   - 再生成ボタンで手動更新も可能。
4. **メッセージ入力制御**:
   - 最大500文字、リアルタイム文字数カウント。
   - `Shift + Enter` で改行、`Ctrl + Enter` (Mac: `Cmd + Enter`) でショートカット送信。
   - `Enter` 単体での誤送信を防止。
   - 空メッセージの送信ガード。
5. **親切なUX＆エラーハンドリング**:
   - 送信中スピナー表示＆ボタン無効化。
   - 成功時：フォームの自動クリア＆成功メッセージ表示。
   - 失敗時：入力テキストをそのまま保持＆エラー内容の表示。
   - 安全なDOM操作によるXSS防止。
6. **高いセキュリティ**:
   - Discord Webhook URLはフロントエンド側に一切記述しません（Cloudflare Worker経由で送信）。

---

## 🚀 使い方 / Cloudflare Workerとの接続

### 1. 動作確認（モックモード）
デフォルト設定では `API_ENDPOINT` が `"https://example.workers.dev"` になっているため、自動的に**モック送信モード**（約0.8秒後に疑似成功）として動作します。ブラウザで `index.html` を開くだけでUIや動作をテストできます。

### 2. Cloudflare Worker のURLを設定
Cloudflare Workerを作成・デプロイ後、[`script.js`](./script.js) の先頭にある `API_ENDPOINT` を実際のURLに変更してください。

```javascript
// script.js
const API_ENDPOINT = "https://your-worker-subdomain.workers.dev";
```

### 送信されるJSONリクエストの形式
```json
{
  "anonymousId": "匿名 #4821",
  "message": "こんにちは"
}
```

---

## 🌐 GitHub Pages へのデプロイ手順

1. 本リポジトリ（またはディレクトリ内のファイル群）をGitHubのリポジトリにプッシュします。
2. GitHubリポジトリの **Settings** > **Pages** に移動します。
3. **Build and deployment** の **Source** で `Deploy from a branch` を選択します。
4. **Branch** で `main` (または `master`) の `/ (root)` を選択して **Save** をクリックします。
5. 数分後に公開URL（`https://<ユーザー名>.github.io/<リポジトリ名>/`）でアクセス可能になります。

