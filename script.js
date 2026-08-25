/**
 * 匿名Discordチャット フロントエンドスクリプト (script.js)
 * 
 * 主な機能:
 * 1. 匿名IDの生成とlocalStorageでの永続化
 * 2. 入力文字数のリアルタイム監視 (最大500文字)
 * 3. キーボードショートカット (Shift+Enter: 改行, Ctrl/Cmd+Enter: 送信)
 * 4. Cloudflare WorkerへのPOST送信 (独立関数 & モックフォールバック)
 * 5. 送信状態のUIフィードバック (成功・失敗・ローディング)
 */

'use strict';

/* ==========================================================================
   設定エリア (Configuration)
   ========================================================================== */

/**
 * Cloudflare Worker の公開URL
 * 本番環境に合わせて以下のURLを変更してください。
 * (例: "https://anonymous-discord-chat.<your-subdomain>.workers.dev")
 */
const API_ENDPOINT = "https://anonymous-discord-worker.himajin.workers.dev/";

/**
 * 開発用モックフラグ
 * true の場合、または API_ENDPOINT が "https://example.workers.dev" の場合は
 * ネットワーク通信を行わずに疑似成功レスポンスを返します。
 */
const FORCE_MOCK_API = false;

/* ==========================================================================
   定数・DOM要素
   ========================================================================== */
const STORAGE_KEY_ID = "anonymous_discord_chat_user_id";
const MAX_MESSAGE_LENGTH = 500;

// DOM要素
const elements = {
  anonymousIdDisplay: document.getElementById("anonymous-id"),
  regenerateIdBtn: document.getElementById("regenerate-id-btn"),
  messageForm: document.getElementById("message-form"),
  messageInput: document.getElementById("message-input"),
  charCount: document.getElementById("char-count"),
  charCounter: document.getElementById("char-counter"),
  submitBtn: document.getElementById("submit-btn"),
  submitBtnText: document.querySelector("#submit-btn .btn-text"),
  statusContainer: document.getElementById("status-container"),
};

/* ==========================================================================
   匿名ID管理
   ========================================================================== */

/**
 * 4桁のランダムな数字を含む匿名IDを生成
 * @returns {string} 例: "匿名 #4821"
 */
function generateRandomAnonymousId() {
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `匿名 #${randomNum}`;
}

/**
 * localStorageから匿名IDを取得、存在しない場合は新規作成して保存
 * @returns {string}
 */
function getOrCreateAnonymousId() {
  try {
    let storedId = localStorage.getItem(STORAGE_KEY_ID);
    if (!storedId) {
      storedId = generateRandomAnonymousId();
      localStorage.setItem(STORAGE_KEY_ID, storedId);
    }
    return storedId;
  } catch (error) {
    console.warn("localStorageへのアクセスに失敗しました。一時IDを使用します:", error);
    return generateRandomAnonymousId();
  }
}

/**
 * 匿名IDを再生成してUIとストレージを更新
 */
function refreshAnonymousId() {
  const newId = generateRandomAnonymousId();
  try {
    localStorage.setItem(STORAGE_KEY_ID, newId);
  } catch (error) {
    console.warn("localStorageへの保存に失敗しました:", error);
  }
  updateAnonymousIdUI(newId);
  showStatus("info", `新しいIDに変更しました: ${newId}`, 3000);
}

/**
 * 匿名IDのUI表示を更新
 * @param {string} id 
 */
function updateAnonymousIdUI(id) {
  if (elements.anonymousIdDisplay) {
    elements.anonymousIdDisplay.textContent = id;
  }
}

/* ==========================================================================
   入力フォーム & バリデーション
   ========================================================================== */

/**
 * 入力文字数と送信ボタンの状態を更新
 */
function handleInputChange() {
  const text = elements.messageInput.value;
  const length = text.length;

  // 文字数表示更新
  elements.charCount.textContent = length;

  // 文字数に応じたスタイルの警告
  if (length >= MAX_MESSAGE_LENGTH) {
    elements.charCounter.classList.add("limit-max");
    elements.charCounter.classList.remove("limit-near");
  } else if (length >= MAX_MESSAGE_LENGTH * 0.9) {
    elements.charCounter.classList.add("limit-near");
    elements.charCounter.classList.remove("limit-max");
  } else {
    elements.charCounter.classList.remove("limit-near", "limit-max");
  }

  // 空文字・空白のみのチェック
  const isValid = text.trim().length > 0 && length <= MAX_MESSAGE_LENGTH;
  elements.submitBtn.disabled = !isValid;
}

/**
 * テキストエリアのキーボードショートカット制御
 * - Enter単体: 改行 (デフォルト動作)
 * - Shift + Enter: 改行 (デフォルト動作)
 * - Ctrl + Enter / Cmd + Enter: 送信
 * @param {KeyboardEvent} event 
 */
function handleKeyDown(event) {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    if (!elements.submitBtn.disabled) {
      elements.messageForm.dispatchEvent(new Event("submit", { cancelable: true }));
    }
  }
}

/* ==========================================================================
   API通信 (Cloudflare Worker連携)
   ========================================================================== */

/**
 * Cloudflare Workerへメッセージを送信する独立関数
 * 
 * @param {Object} payload 
 * @param {string} payload.anonymousId - 匿名ID (例: "匿名 #4821")
 * @param {string} payload.message - 送信本文
 * @returns {Promise<{success: boolean, message?: string}>}
 */
async function sendMessageToWorker(payload) {
  // モックモード判定: 明示的フラグまたはプレースホルダーURLの場合
  const isPlaceholderUrl = API_ENDPOINT.includes("example.workers.dev") || !API_ENDPOINT.startsWith("http");
  if (FORCE_MOCK_API || isPlaceholderUrl) {
    // 開発用モック: 800ミリ秒待機して成功をシミュレート
    console.info("[Mock API] 送信ペイロード:", payload);
    await new Promise((resolve) => setTimeout(resolve, 800));
    return { success: true, message: "送信しました (モック送信)" };
  }

  try {
    const response = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let errorMessage = `HTTPエラー (${response.status})`;
      try {
        const errorData = await response.json();
        if (errorData && errorData.error) {
          errorMessage = errorData.error;
        }
      } catch (_) {
        // レスポンスがJSONでない場合はステータステキストを利用
        if (response.statusText) {
          errorMessage = `${response.statusText} (${response.status})`;
        }
      }
      throw new Error(errorMessage);
    }

    const data = await response.json().catch(() => ({}));
    return { success: true, message: data.message || "送信しました" };
  } catch (error) {
    console.error("API送信エラー:", error);
    throw error;
  }
}

/* ==========================================================================
   UI状態 & ステータスメッセージ表示
   ========================================================================== */

/**
 * 送信中のボタンローディング状態を切り替え
 * @param {boolean} isLoading 
 */
function setLoading(isLoading) {
  if (isLoading) {
    elements.submitBtn.classList.add("loading");
    elements.submitBtn.disabled = true;
    elements.submitBtnText.textContent = "送信中...";
    elements.messageInput.disabled = true;
  } else {
    elements.submitBtn.classList.remove("loading");
    elements.submitBtnText.textContent = "Discordへ送信";
    elements.messageInput.disabled = false;
    handleInputChange(); // 再度入力バリデーションを評価
  }
}

/**
 * 状態メッセージ (成功・エラー・情報) を表示
 * XSS対策のためDOM APIで要素を構築
 * 
 * @param {'success' | 'error' | 'info'} type 
 * @param {string} messageText 
 * @param {number} [autoDismissMs=0] 0の場合は自動非表示なし
 */
function showStatus(type, messageText, autoDismissMs = 0) {
  // 既存のメッセージをクリア
  elements.statusContainer.innerHTML = "";

  const box = document.createElement("div");
  box.className = `status-message ${type}`;

  // アイコンSVGの生成
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("class", "status-icon");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("fill", "currentColor");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  if (type === "success") {
    path.setAttribute("d", "M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z");
  } else if (type === "error") {
    path.setAttribute("d", "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z");
  } else {
    path.setAttribute("d", "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z");
  }
  icon.appendChild(path);

  // メッセージテキスト (安全に挿入)
  const span = document.createElement("span");
  span.textContent = messageText;

  box.appendChild(icon);
  box.appendChild(span);
  elements.statusContainer.appendChild(box);

  if (autoDismissMs > 0) {
    setTimeout(() => {
      if (elements.statusContainer.contains(box)) {
        box.style.transition = "opacity 0.3s ease";
        box.style.opacity = "0";
        setTimeout(() => {
          if (elements.statusContainer.contains(box)) {
            elements.statusContainer.removeChild(box);
          }
        }, 300);
      }
    }, autoDismissMs);
  }
}

/* ==========================================================================
   フォーム送信処理
   ========================================================================== */

/**
 * フォーム送信イベントハンドラ
 * @param {SubmitEvent} event 
 */
async function handleSubmit(event) {
  event.preventDefault();

  const message = elements.messageInput.value.trim();
  const anonymousId = elements.anonymousIdDisplay.textContent || getOrCreateAnonymousId();

  // 空文字・超過文字数チェック
  if (!message) {
    showStatus("error", "送信に失敗しました: メッセージを入力してください。");
    return;
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    showStatus("error", `送信に失敗しました: 最大文字数(${MAX_MESSAGE_LENGTH}文字)を超えています。`);
    return;
  }

  const payload = {
    anonymousId: anonymousId,
    message: message,
  };

  setLoading(true);

  try {
    const result = await sendMessageToWorker(payload);

    // 成功時: フォームをクリアして成功表示
    elements.messageInput.value = "";
    handleInputChange();
    showStatus("success", result.message || "送信しました");
  } catch (error) {
    // 失敗時: 入力内容はそのまま保持してエラー表示
    const errorDetail = error.message || "ネットワークエラーが発生しました";
    showStatus("error", `送信に失敗しました: ${errorDetail}`);
  } finally {
    setLoading(false);
  }
}

/* ==========================================================================
   初期化
   ========================================================================== */
function init() {
  // 1. 匿名IDの読み込みと表示
  const currentId = getOrCreateAnonymousId();
  updateAnonymousIdUI(currentId);

  // 2. イベントリスナーのバインド
  if (elements.regenerateIdBtn) {
    elements.regenerateIdBtn.addEventListener("click", refreshAnonymousId);
  }

  if (elements.messageInput) {
    elements.messageInput.addEventListener("input", handleInputChange);
    elements.messageInput.addEventListener("keydown", handleKeyDown);
  }

  if (elements.messageForm) {
    elements.messageForm.addEventListener("submit", handleSubmit);
  }

  // 初期入力チェック (リロード時のブラウザ復元対応)
  handleInputChange();
}

// DOM読み込み完了時に実行
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

