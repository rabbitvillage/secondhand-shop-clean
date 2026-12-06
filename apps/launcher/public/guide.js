const sectionLinks = Array.from(document.querySelectorAll("[data-section-link]"));
const sections = Array.from(document.querySelectorAll("[data-section]"));
const filterButtons = Array.from(document.querySelectorAll("[data-gap-filter]"));
const gapItems = Array.from(document.querySelectorAll("[data-gap-kind]"));
const copyButtons = Array.from(document.querySelectorAll("[data-copy]"));
const toast = document.querySelector("#copy-toast");
const printButton = document.querySelector("#print-guide");

const setActiveSection = (sectionId) => {
  sectionLinks.forEach((link) => {
    const active = link.dataset.sectionLink === sectionId;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
};

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((left, right) => right.intersectionRatio - left.intersectionRatio)[0];
      if (visible) setActiveSection(visible.target.dataset.section);
    },
    { rootMargin: "-18% 0px -62% 0px", threshold: [0.05, 0.25, 0.55] },
  );
  sections.forEach((section) => observer.observe(section));
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const filter = button.dataset.gapFilter;
    filterButtons.forEach((item) =>
      item.classList.toggle("is-active", item === button),
    );
    gapItems.forEach((item) => {
      item.hidden = filter !== "all" && item.dataset.gapKind !== filter;
    });
  });
});

let toastTimer;
const showToast = (message) => {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 1800);
};

copyButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      showToast("指令已複製");
    } catch {
      showToast("瀏覽器未允許複製，請手動選取指令");
    }
  });
});

printButton?.addEventListener("click", () => window.print());

setActiveSection("overview");
