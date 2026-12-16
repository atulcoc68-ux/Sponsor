(function () {
  let history = [];

  const style = document.createElement("style");
  style.textContent = `
    #cb-toggle {
      position: fixed; bottom: 20px; right: 20px; z-index: 9999;
      width: 54px; height: 54px; border-radius: 50%; border: none;
      background: #2563eb; color: #fff; font-size: 24px; cursor: pointer;
      box-shadow: 0 4px 12px rgba(0,0,0,0.25);
    }
    #cb-box {
      position: fixed; bottom: 84px; right: 20px; z-index: 9999;
      width: 340px; max-width: calc(100vw - 40px); height: 460px;
      background: #fff; border: 1px solid #ddd; border-radius: 12px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.2); display: none;
      flex-direction: column; overflow: hidden; font-family: sans-serif;
    }
    #cb-header {
      background: #2563eb; color: #fff; padding: 12px 14px;
      display: flex; justify-content: space-between; align-items: center;
      font-weight: 600; font-size: 14px;
    }
    #cb-header button {
      background: transparent; border: none; color: #fff; cursor: pointer;
      font-size: 12px; margin-left: 8px; opacity: 0.9;
    }
    #cb-messages {
      flex: 1; padding: 12px; overflow-y: auto; display: flex;
      flex-direction: column; gap: 8px; background: #f8fafc; font-size: 13px;
    }
    .cb-msg {
      padding: 8px 10px; border-radius: 10px; max-width: 85%;
      line-height: 1.4; white-space: pre-wrap;
    }
    .cb-user { align-self: flex-end; background: #2563eb; color: #fff; }
    .cb-bot { align-self: flex-start; background: #e2e8f0; color: #111; }
    #cb-form {
      display: flex; border-top: 1px solid #ddd; background: #fff;
    }
    #cb-input {
      flex: 1; border: none; padding: 10px; font-size: 13px; outline: none;
    }
    #cb-send {
      border: none; background: #2563eb; color: #fff; padding: 0 14px;
      cursor: pointer; font-weight: 600;
    }
  `;
  document.head.appendChild(style);

  const wrapper = document.createElement("div");
  wrapper.innerHTML = `
    <button id="cb-toggle" title="Ask CampusBot">💬</button>
    <div id="cb-box">
      <div id="cb-header">
        <span>CampusBot</span>
        <div>
          <button id="cb-reset" type="button">Reset</button>
          <button id="cb-close" type="button">✕</button>
        </div>
      </div>
      <div id="cb-messages"></div>
      <form id="cb-form">
        <input id="cb-input" type="text" placeholder="Ask about events or tiers..." autocomplete="off" />
        <button id="cb-send" type="submit">Send</button>
      </form>
    </div>
  `;
  document.body.appendChild(wrapper);

  const toggleBtn = document.getElementById("cb-toggle");
  const box = document.getElementById("cb-box");
  const closeBtn = document.getElementById("cb-close");
  const resetBtn = document.getElementById("cb-reset");
  const messagesEl = document.getElementById("cb-messages");
  const form = document.getElementById("cb-form");
  const input = document.getElementById("cb-input");

  function addMessage(role, text) {
    const div = document.createElement("div");
    div.className = "cb-msg " + (role === "user" ? "cb-user" : "cb-bot");
    div.textContent = text;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  addMessage("assistant", "Hi! I'm CampusBot. Ask me how CampusSponsor works or for help with pitches and tiers.");

  toggleBtn.onclick = () => {
    box.style.display = box.style.display === "flex" ? "none" : "flex";
    if (box.style.display === "flex") input.focus();
  };
  closeBtn.onclick = () => (box.style.display = "none");
  resetBtn.onclick = () => {
    history = [];
    messagesEl.innerHTML = "";
    addMessage("assistant", "Memory cleared. How can I help?");
  };

  form.onsubmit = async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    input.value = "";
    addMessage("user", text);
    history.push({ role: "user", content: text });

    try {
      const response = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed");

      history.push({ role: "assistant", content: data.reply });
      addMessage("assistant", data.reply);
    } catch (error) {
      history.pop();
      addMessage("assistant", "Error: " + error.message);
    }
  };
})();
