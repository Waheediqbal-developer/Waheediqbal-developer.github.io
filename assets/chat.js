// Ask Waheed chat widget. Talks to the FastAPI backend on Vercel.
// Change API_URL if your Vercel project has a different address.
const API_URL = "https://ask-waheed.vercel.app";

const thread = document.getElementById("thread");
const form = document.getElementById("ask-form");
const input = document.getElementById("q");
const send = document.getElementById("send");
const suggest = document.getElementById("suggest");
const history = [];

// Wake the serverless function on page load so the first answer is faster.
fetch(`${API_URL}/health`).catch(() => {});

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Tiny, safe markdown: escape first, then allow **bold**, bullet lists and paragraphs.
function renderAnswer(text) {
  const blocks = escapeHtml(text).split(/\n{2,}/);
  return blocks.map(block => {
    const lines = block.split("\n");
    const bold = s => s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    if (lines.every(l => /^\s*[-*•]\s+/.test(l))) {
      return "<ul>" + lines.map(l => `<li>${bold(l.replace(/^\s*[-*•]\s+/, ""))}</li>`).join("") + "</ul>";
    }
    return `<p>${bold(lines.join("<br>"))}</p>`;
  }).join("");
}

function addMessage(kind, html) {
  const el = document.createElement("div");
  el.className = `msg ${kind}`;
  el.innerHTML = html;
  thread.appendChild(el);
  thread.scrollTop = thread.scrollHeight;
  return el;
}

async function ask(question) {
  question = question.trim();
  if (!question) return;
  suggest.hidden = true;
  addMessage("user", escapeHtml(question));
  const pending = addMessage("bot thinking", "");
  send.disabled = true;
  input.value = "";

  try {
    const res = await fetch(`${API_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: question, history: history.slice(-6) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || `Request failed (${res.status})`);

    pending.classList.remove("thinking");
    pending.innerHTML = renderAnswer(data.answer) +
      (data.sources?.length ? `<p class="sources">Sources: ${data.sources.slice(0, 2).map(escapeHtml).join("; ")}</p>` : "");
    history.push({ role: "user", content: question }, { role: "assistant", content: data.answer });
  } catch (err) {
    pending.classList.remove("thinking");
    pending.classList.add("error");
    const msg = err instanceof TypeError
      ? "The assistant couldn't be reached. Check your connection and ask again in a moment."
      : err.message;
    pending.innerHTML = `<p>${escapeHtml(msg)} You can also email <a href="mailto:waheediqbal0002@gmail.com">waheediqbal0002@gmail.com</a>.</p>`;
  } finally {
    send.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", e => { e.preventDefault(); ask(input.value); });
suggest.addEventListener("click", e => { if (e.target.tagName === "BUTTON") ask(e.target.textContent); });
