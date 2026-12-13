(function () {
  var root = document.getElementById("pastscape-assistant");
  if (!root) return;

  var copy;
  try {
    copy = JSON.parse(root.dataset.copy);
  } catch (error) {
    console.error("Could not read the PastScape AI interface text.", error);
    return;
  }

  var launcher = document.getElementById("assistant-launcher");
  var panel = document.getElementById("assistant-panel");
  var closeButton = document.getElementById("assistant-close");
  var form = document.getElementById("assistant-form");
  var input = document.getElementById("assistant-input");
  var messages = document.getElementById("assistant-messages");
  var mode = document.getElementById("assistant-mode");
  var history = [];

  function text(key) {
    return copy[key] || key;
  }

  function openPanel() {
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    input.focus();
  }

  function closePanel() {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  }

  function addMessage(content, kind, links) {
    var article = document.createElement("article");
    article.className = "assistant-message " + (kind === "user" ? "assistant-message-user" : "assistant-message-bot");
    if (kind === "error") article.classList.add("assistant-message-error");
    var paragraph = document.createElement("p");
    paragraph.textContent = content;
    article.appendChild(paragraph);

    if (Array.isArray(links) && links.length) {
      var linkList = document.createElement("div");
      linkList.className = "assistant-links";
      links.forEach(function (item) {
        [
          { label: item.label + " · " + text("details"), href: item.details_url },
          { label: item.label + " · " + text("directions"), href: item.map_url }
        ].forEach(function (linkInfo) {
          if (!linkInfo.href) return;
          var link = document.createElement("a");
          link.href = linkInfo.href;
          link.textContent = linkInfo.label;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          linkList.appendChild(link);
        });
      });
      article.appendChild(linkList);
    }

    messages.appendChild(article);
    messages.scrollTop = messages.scrollHeight;
  }

  launcher.addEventListener("click", function () {
    if (panel.hidden) openPanel();
    else closePanel();
  });
  closeButton.addEventListener("click", closePanel);

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !panel.hidden) closePanel();
  });

  input.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var question = input.value.trim();
    if (!question) return;
    if (question.length > 1000) {
      addMessage(text("tooLong"), "error");
      return;
    }

    addMessage(question, "user");
    input.value = "";
    var submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    var pendingMessage = document.createElement("article");
    pendingMessage.className = "assistant-message assistant-message-bot assistant-pending";
    pendingMessage.textContent = text("loading");
    messages.appendChild(pendingMessage);
    messages.scrollTop = messages.scrollHeight;

    fetch("/api/assistant", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": root.dataset.csrfToken
      },
      body: JSON.stringify({ message: question, history: history.slice(-8) })
    }).then(function (response) {
      return response.json().then(function (data) {
        if (!response.ok) throw new Error(data.error || text("error"));
        return data;
      });
    }).then(function (data) {
      pendingMessage.remove();
      history.push({ role: "user", content: question });
      history.push({ role: "assistant", content: data.reply });
      history = history.slice(-8);
      mode.textContent = data.mode === "ai" ? text("modeLive") : text("modeDemo");
      addMessage(data.reply, "bot", data.links);
    }).catch(function (error) {
      pendingMessage.remove();
      addMessage(error.message || text("error"), "error");
    }).finally(function () {
      submitButton.disabled = false;
      input.focus();
    });
  });
})();
