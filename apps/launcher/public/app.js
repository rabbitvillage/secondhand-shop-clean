const refreshButton = document.querySelector("#refresh-button");
const summary = document.querySelector("#service-summary");
const checkedAt = document.querySelector("#checked-at");
const cards = new Map(
  Array.from(document.querySelectorAll("[data-service]")).map((card) => [
    card.dataset.service,
    card,
  ])
);

const setCardState = (card, state, label) => {
  card.dataset.state = state;
  card.querySelector(".status-text").textContent = label;
};

const setCheckingState = () => {
  cards.forEach((card) => setCardState(card, "checking", "檢查中"));
  summary.textContent = "正在確認服務狀態";
  checkedAt.textContent = "";
};

const formatCheckedAt = (value) => {
  return new Intl.DateTimeFormat("zh-TW", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
};

const refreshServices = async () => {
  refreshButton.disabled = true;
  refreshButton.setAttribute("aria-busy", "true");
  setCheckingState();

  try {
    const response = await fetch("/api/services", {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error("無法取得服務狀態");

    const payload = await response.json();
    let availableCount = 0;

    payload.services.forEach((service) => {
      const card = cards.get(service.id);
      if (!card) return;
      if (service.available) {
        availableCount += 1;
        setCardState(card, "online", "已啟動");
      } else {
        setCardState(card, "offline", "未啟動");
      }
    });

    summary.textContent = `${availableCount} / ${payload.services.length} 個服務已啟動`;
    checkedAt.textContent = `檢查時間 ${formatCheckedAt(payload.checkedAt)}`;
    checkedAt.dateTime = payload.checkedAt;
  } catch {
    cards.forEach((card) => setCardState(card, "offline", "無法確認"));
    summary.textContent = "暫時無法取得服務狀態";
    checkedAt.textContent = "";
  } finally {
    refreshButton.disabled = false;
    refreshButton.removeAttribute("aria-busy");
  }
};

let refreshTimer;
const scheduleRefresh = () => {
  window.clearInterval(refreshTimer);
  if (!document.hidden) {
    refreshTimer = window.setInterval(refreshServices, 15000);
  }
};

refreshButton.addEventListener("click", refreshServices);
document.addEventListener("visibilitychange", () => {
  scheduleRefresh();
  if (!document.hidden) refreshServices();
});

refreshServices();
scheduleRefresh();
