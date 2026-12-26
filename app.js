const messagesEl = document.getElementById("messages");
const form = document.getElementById("input-form");
const input = document.getElementById("chat-input");

let history = [];

function addUser(text) {
  const div = document.createElement("div");
  div.className = "msg user";
  div.textContent = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addAI(content) {
  const div = document.createElement("div");
  div.className = "msg ai";
  div.textContent = content;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function askAI(text) {
  const thinking = document.createElement("div");
  thinking.className = "msg ai";
  thinking.textContent = /^A180\b/i.test(text) ? "Searching the web and thinking..." : "Thinking...";
  messagesEl.appendChild(thinking);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, history: history.slice(0, -1) })
    });
    const data = await response.json();
    thinking.remove();

    if (!response.ok) {
      addAI("Error: " + (data.error || response.statusText));
      return;
    }

    const reply = data.reply || "Giznoz did not return a response.";
    history.push({ role: "assistant", content: reply });
    addAI(reply);
  } catch (error) {
    console.error(error);
    thinking.remove();
    addAI("Network error. Make sure Giznoz is deployed with its /api/chat serverless function.");
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addUser(text);
  input.value = "";
  history.push({ role: "user", content: text });
  askAI(text);
});
