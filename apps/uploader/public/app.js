import { encodeProductSubmission } from "./product-upload-protobuf.js";
import { translations } from "./translations.js";

const app = document.querySelector("#app");
const draftStorageKey = "product-uploader-draft-v1";
const localeStorageKey = "product-uploader-locale";

const makeDraft = () => ({
  submissionId: crypto.randomUUID(),
  title: "",
  description: "",
  images: [],
  amount: "",
  currencyCode: "",
  attributes: {},
});

const loadDraft = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(draftStorageKey) || "null");
    return parsed && parsed.submissionId
      ? { ...makeDraft(), ...parsed }
      : makeDraft();
  } catch {
    return makeDraft();
  }
};

const state = {
  locale:
    localStorage.getItem(localeStorageKey) === "zh-Hans"
      ? "zh-Hans"
      : "zh-Hant",
  authenticated: null,
  schema: null,
  step: 0,
  draft: loadDraft(),
  busy: false,
  notice: null,
  success: null,
};

const t = (key, variables = {}) => {
  const value = translations[state.locale][key];
  if (typeof value !== "string") return value;
  return Object.entries(variables).reduce(
    (result, [name, replacement]) =>
      result.replaceAll(`{${name}}`, String(replacement)),
    value,
  );
};

const localized = (value) =>
  state.locale === "zh-Hans" ? value?.zhHans || "" : value?.zhHant || "";

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const saveDraft = () => {
  localStorage.setItem(draftStorageKey, JSON.stringify(state.draft));
};

const setNotice = (message, type = "error") => {
  state.notice = { message, type };
};

const localeButtons = () => `
  <div class="locale-switch" role="group" aria-label="${t("languageSwitch")}">
    <button type="button" data-action="locale" data-locale="zh-Hant" class="locale-button ${
      state.locale === "zh-Hant" ? "is-active" : ""
    }">${t("traditional")}</button>
    <button type="button" data-action="locale" data-locale="zh-Hans" class="locale-button ${
      state.locale === "zh-Hans" ? "is-active" : ""
    }">${t("simplified")}</button>
  </div>
`;

const renderNotice = () =>
  state.notice
    ? `<div class="notice notice-${state.notice.type}" role="alert">${escapeHtml(
        state.notice.message,
      )}</div>`
    : "";

const renderLoading = () => `
  <main class="loading-shell">
    <div class="loading-mark" aria-hidden="true"></div>
    <p>${state.locale === "zh-Hans" ? "正在载入…" : "正在載入…"}</p>
  </main>
`;

const renderLogin = () => `
  <main class="login-shell">
    <section class="login-brand">
      <div class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></div>
      <p class="eyebrow">${t("protocolBadge")}</p>
      <h1>${t("appName")}</h1>
      <p>${t("appSummary")}</p>
      ${localeButtons()}
    </section>
    <section class="login-card">
      <div class="card-number">01</div>
      <h2>${t("loginTitle")}</h2>
      <p>${t("loginSummary")}</p>
      ${renderNotice()}
      <form id="login-form" class="login-form">
        <label for="password">${t("password")}</label>
        <input id="password" name="password" type="password" autocomplete="current-password"
          placeholder="${t("passwordPlaceholder")}" required />
        <button class="button button-primary button-wide" type="submit" ${
          state.busy ? "disabled" : ""
        }>${state.busy ? t("loggingIn") : t("login")}</button>
      </form>
    </section>
  </main>
`;

const renderStepper = () => `
  <nav class="stepper" aria-label="${t("uploadSteps")}">
    ${t("steps")
      .map(
        (label, index) => `
          <div class="step ${index === state.step ? "is-current" : ""} ${
            index < state.step ? "is-complete" : ""
          }">
            <span class="step-index">${String(index + 1).padStart(2, "0")}</span>
            <span class="step-label">${label}</span>
          </div>
        `,
      )
      .join("")}
  </nav>
`;

const renderImages = () => {
  if (!state.draft.images.length) {
    return `<div class="empty-state"><span aria-hidden="true">＋</span><p>${t(
      "noImages",
    )}</p></div>`;
  }

  return `<div class="image-grid">
    ${state.draft.images
      .map(
        (image, index) => `
          <article class="image-card ${image.cover ? "is-cover" : ""}">
            <div class="image-frame">
              <img src="${escapeHtml(image.url)}" alt="${escapeHtml(
                `${t("previewImages")} ${index + 1}`,
              )}" />
              ${image.cover ? `<span class="cover-badge">${t("cover")}</span>` : ""}
              <span class="image-order">${String(index + 1).padStart(2, "0")}</span>
            </div>
            <div class="image-actions">
              <button type="button" data-action="cover" data-index="${index}" ${
                image.cover ? "disabled" : ""
              }>${image.cover ? t("cover") : t("setCover")}</button>
              <button type="button" data-action="earlier" data-index="${index}" ${
                index === 0 ? "disabled" : ""
              }>${t("moveEarlier")}</button>
              <button type="button" data-action="later" data-index="${index}" ${
                index === state.draft.images.length - 1 ? "disabled" : ""
              }>${t("moveLater")}</button>
              <button type="button" data-action="remove-image" data-index="${index}" class="danger-link">${t(
                "remove",
              )}</button>
            </div>
          </article>
        `,
      )
      .join("")}
  </div>`;
};

const renderUploadStep = () => `
  <div class="section-heading">
    <div><span class="section-kicker">01</span><h2>${t("uploadTitle")}</h2></div>
    <p>${t("uploadSummary")}</p>
  </div>
  <label class="upload-zone ${state.busy ? "is-busy" : ""}">
    <input id="image-input" type="file" accept="image/jpeg,image/png,image/webp" multiple ${
      state.busy ? "disabled" : ""
    } />
    <span class="upload-icon" aria-hidden="true">↥</span>
    <strong>${state.busy ? t("uploading") : t("uploadAction")}</strong>
    <small>${t("uploadHint")}</small>
  </label>
  ${renderImages()}
`;

const renderBasicStep = () => `
  <div class="section-heading">
    <div><span class="section-kicker">02</span><h2>${t("basicTitle")}</h2></div>
    <p>${t("basicSummary")}</p>
  </div>
  <div class="form-stack">
    <label class="field field-wide">
      <span>${t("productTitle")}<em>${t("required")}</em></span>
      <input data-draft-field="title" type="text" maxlength="120"
        value="${escapeHtml(state.draft.title)}" placeholder="${t(
          "productTitlePlaceholder",
        )}" />
    </label>
    <label class="field field-wide">
      <span>${t("description")}<em>${t("required")}</em></span>
      <textarea data-draft-field="description" rows="8" maxlength="5000"
        placeholder="${t("descriptionPlaceholder")}">${escapeHtml(
          state.draft.description,
        )}</textarea>
    </label>
  </div>
`;

const fieldValue = (fieldId) => state.draft.attributes[fieldId] ?? "";

const renderDynamicField = (field) => {
  const label = localized(field.label);
  const help = localized(field.help);
  const placeholder = localized(field.placeholder);
  const value = fieldValue(field.id);
  const marker = field.required ? t("required") : t("optional");
  const heading = `<span>${escapeHtml(label)}<em>${marker}</em></span>`;

  if (field.kind === "textarea") {
    return `<label class="field ${field.id === "condition" || field.id === "flaws" ? "field-wide" : ""}">
      ${heading}
      <textarea data-attribute="${escapeHtml(field.id)}" rows="5" placeholder="${escapeHtml(
        placeholder,
      )}">${escapeHtml(value)}</textarea>
      <small>${escapeHtml(help)}</small>
    </label>`;
  }

  if (field.kind === "choice") {
    return `<label class="field">
      ${heading}
      <select data-attribute="${escapeHtml(field.id)}">
        <option value="">${escapeHtml(placeholder)}</option>
        ${(field.options || [])
          .map(
            (option) =>
              `<option value="${escapeHtml(option.value)}" ${
                value === option.value ? "selected" : ""
              }>${escapeHtml(localized(option.label))}</option>`,
          )
          .join("")}
      </select>
      <small>${escapeHtml(help)}</small>
    </label>`;
  }

  if (field.kind === "multi-choice") {
    const selected = Array.isArray(value) ? value : [];
    return `<fieldset class="field choice-field">
      <legend>${heading}</legend>
      <div class="choice-list">
        ${(field.options || [])
          .map(
            (option) =>
              `<label><input type="checkbox" data-multi-attribute="${escapeHtml(
                field.id,
              )}" value="${escapeHtml(option.value)}" ${
                selected.includes(option.value) ? "checked" : ""
              } /><span>${escapeHtml(localized(option.label))}</span></label>`,
          )
          .join("")}
      </div>
      <small>${escapeHtml(help)}</small>
    </fieldset>`;
  }

  const listId = field.kind === "suggestion" ? `suggestions-${field.id}` : "";
  return `<label class="field">
    ${heading}
    <input data-attribute="${escapeHtml(field.id)}" type="text" maxlength="3000"
      value="${escapeHtml(value)}" placeholder="${escapeHtml(placeholder)}" ${
        listId ? `list="${escapeHtml(listId)}"` : ""
      } />
    ${
      listId
        ? `<datalist id="${escapeHtml(listId)}">${(field.options || [])
            .map(
              (option) =>
                `<option value="${escapeHtml(option.value)}"></option>`,
            )
            .join("")}</datalist>`
        : ""
    }
    <small>${escapeHtml(help)}</small>
  </label>`;
};

const renderDetailsStep = () => `
  <div class="section-heading">
    <div><span class="section-kicker">03</span><h2>${t("detailsTitle")}</h2></div>
    <p>${t("detailsSummary")}</p>
  </div>
  <div class="dynamic-grid">
    ${state.schema.fields.map(renderDynamicField).join("")}
  </div>
`;

const renderPriceStep = () => `
  <div class="section-heading">
    <div><span class="section-kicker">04</span><h2>${t("priceTitle")}</h2></div>
    <p>${t("priceSummary")}</p>
  </div>
  <div class="price-layout">
    <label class="field">
      <span>${t("amount")}<em>${t("required")}</em></span>
      <input data-draft-field="amount" type="number" inputmode="decimal" min="0.01" step="0.01"
        value="${escapeHtml(state.draft.amount)}" placeholder="${t("amountPlaceholder")}" />
    </label>
    <label class="field">
      <span>${t("currency")}<em>${t("required")}</em></span>
      <select data-draft-field="currencyCode">
        ${state.schema.currencies
          .map(
            (currency) =>
              `<option value="${escapeHtml(currency.code)}" ${
                state.draft.currencyCode === currency.code ? "selected" : ""
              }>${escapeHtml(localized(currency.label))}</option>`,
          )
          .join("")}
      </select>
    </label>
    <div class="inventory-card">
      <span class="inventory-icon" aria-hidden="true">1</span>
      <div><strong>${t("inventoryTitle")}</strong><p>${t("inventoryValue")}</p></div>
    </div>
  </div>
`;

const previewAttributeValue = (field) => {
  const value = fieldValue(field.id);
  if (Array.isArray(value)) return value.join("／") || t("emptyValue");
  return value || t("emptyValue");
};

const renderPreviewStep = () => {
  const currency = state.schema.currencies.find(
    (item) => item.code === state.draft.currencyCode,
  );
  return `
    <div class="section-heading">
      <div><span class="section-kicker">05</span><h2>${t("previewTitle")}</h2></div>
      <p>${t("previewSummary")}</p>
    </div>
    <div class="publish-notice"><span aria-hidden="true">✓</span><p>${t(
      "directPublishNotice",
    )}</p></div>
    <div class="preview-layout">
      <section class="preview-gallery">
        <div class="preview-cover">
          ${
            state.draft.images[0]
              ? `<img src="${escapeHtml(
                  (
                    state.draft.images.find((image) => image.cover) ||
                    state.draft.images[0]
                  ).url,
                )}" alt="${t("cover")}" />`
              : ""
          }
        </div>
        <div class="preview-thumbnails">${state.draft.images
          .map(
            (image) =>
              `<img src="${escapeHtml(image.url)}" alt="${t(
                "previewImages",
              )}" />`,
          )
          .join("")}</div>
      </section>
      <section class="preview-copy">
        <p class="preview-label">${t("previewBasic")}</p>
        <h3>${escapeHtml(state.draft.title)}</h3>
        <p class="preview-description">${escapeHtml(state.draft.description)}</p>
        <div class="preview-price">
          <span>${t("previewPrice")}</span>
          <strong>${escapeHtml(state.draft.amount)} · ${escapeHtml(
            localized(currency?.label) ||
              state.draft.currencyCode.toUpperCase(),
          )}</strong>
        </div>
        <p class="preview-label detail-label">${t("previewDetails")}</p>
        <dl class="preview-details">
          ${state.schema.fields
            .filter((field) => fieldValue(field.id)?.length)
            .map(
              (field) =>
                `<div><dt>${escapeHtml(localized(field.label))}</dt><dd>${escapeHtml(
                  previewAttributeValue(field),
                )}</dd></div>`,
            )
            .join("")}
        </dl>
      </section>
    </div>
  `;
};

const renderCurrentStep = () =>
  [
    renderUploadStep,
    renderBasicStep,
    renderDetailsStep,
    renderPriceStep,
    renderPreviewStep,
  ][state.step]();

const renderWorkspace = () => `
  <div class="app-shell">
    <header class="topbar">
      <a class="wordmark" href="./" aria-label="${t("appName")}">
        <span class="wordmark-symbol" aria-hidden="true"><i></i><i></i><i></i></span>
        <span><strong>${t("appName")}</strong><small>${t("appSummary")}</small></span>
      </a>
      <div class="topbar-actions">
        ${localeButtons()}
        <button type="button" class="text-button" data-action="logout">${t("logout")}</button>
      </div>
    </header>
    <main class="workspace">
      <div class="workspace-meta">
        <span class="protocol-pill">${t("protocolBadge")}</span>
        <span class="save-status"><i></i>${t("saved")}</span>
        <button type="button" class="text-button" data-action="reset">${t("reset")}</button>
      </div>
      ${renderStepper()}
      <section class="form-panel">
        ${renderNotice()}
        ${renderCurrentStep()}
        <footer class="form-footer">
          <span>${t("stepCounter", { current: state.step + 1, total: 5 })}</span>
          <div class="footer-actions">
            ${
              state.step > 0
                ? `<button class="button button-secondary" type="button" data-action="previous" ${
                    state.busy ? "disabled" : ""
                  }>${t("previous")}</button>`
                : ""
            }
            <button class="button button-primary" type="button" data-action="${
              state.step === 4 ? "submit" : "next"
            }" ${state.busy ? "disabled" : ""}>${
              state.step === 4
                ? state.busy
                  ? t("submitting")
                  : t("submit")
                : t("next")
            }</button>
          </div>
        </footer>
      </section>
    </main>
  </div>
`;

const renderSuccess = () => `
  <div class="success-shell">
    <header class="success-header">${localeButtons()}</header>
    <main class="success-card">
      <div class="success-mark" aria-hidden="true">✓</div>
      <p class="eyebrow">${t("protocolBadge")}</p>
      <h1>${state.success.duplicate ? t("duplicateTitle") : t("successTitle")}</h1>
      <p>${t("successSummary")}</p>
      <dl class="success-details">
        <div><dt>${t("productIdentifier")}</dt><dd>${escapeHtml(
          state.success.id,
        )}</dd></div>
        <div><dt>${t("productHandle")}</dt><dd>${escapeHtml(
          state.success.handle,
        )}</dd></div>
      </dl>
      <button type="button" class="button button-primary button-wide" data-action="another">${t(
        "createAnother",
      )}</button>
    </main>
  </div>
`;

const render = () => {
  document.documentElement.lang = state.locale;
  document.title = t("documentTitle");
  if (state.authenticated === null) app.innerHTML = renderLoading();
  else if (!state.authenticated) app.innerHTML = renderLogin();
  else if (!state.schema) app.innerHTML = renderLoading();
  else if (state.success) app.innerHTML = renderSuccess();
  else app.innerHTML = renderWorkspace();
};

const loadSchema = async () => {
  const response = await fetch("./api/schema", {
    headers: { accept: "application/json" },
  });
  if (response.status === 401) {
    state.authenticated = false;
    throw new Error(t("sessionExpired"));
  }
  if (!response.ok) throw new Error(t("loadFailed"));
  const payload = await response.json();
  state.schema = payload.schema;
  if (!state.draft.currencyCode) {
    state.draft.currencyCode = state.schema.defaultCurrency;
    saveDraft();
  }
};

const initialize = async () => {
  render();
  try {
    const response = await fetch("./api/session", {
      headers: { accept: "application/json" },
    });
    const session = await response.json();
    state.authenticated = session.authenticated === true;
    if (state.authenticated) await loadSchema();
  } catch {
    state.authenticated = false;
    setNotice(t("genericError"));
  }
  render();
};

const validateStep = (step) => {
  if (step === 0 && !state.draft.images.length) return t("missingImages");
  if (step === 1 && !state.draft.title.trim()) return t("missingTitle");
  if (step === 1 && !state.draft.description.trim())
    return t("missingDescription");
  if (step === 2) {
    const missing = state.schema.fields.find(
      (field) => field.required && !fieldValue(field.id)?.length,
    );
    if (missing) return t("missingField", { field: localized(missing.label) });
  }
  if (step === 3 && (!state.draft.amount || Number(state.draft.amount) <= 0)) {
    return t("invalidPrice");
  }
  return null;
};

const validateAll = () => {
  for (let step = 0; step < 4; step += 1) {
    const issue = validateStep(step);
    if (issue) return { step, issue };
  }
  return null;
};

const resetDraft = () => {
  state.draft = makeDraft();
  if (state.schema) state.draft.currencyCode = state.schema.defaultCurrency;
  state.step = 0;
  state.notice = null;
  localStorage.removeItem(draftStorageKey);
  saveDraft();
};

const bufferToBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + chunkSize),
    );
  }
  return btoa(binary);
};

const uploadImages = async (files) => {
  if (state.draft.images.length + files.length > state.schema.maxImages) {
    setNotice(t("tooManyImages"));
    render();
    return;
  }

  state.busy = true;
  state.notice = null;
  render();
  try {
    for (const file of files) {
      if (file.size > state.schema.maxImageBytes)
        throw new Error(t("imageTooLarge"));
      const response = await fetch("./api/images", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          type: file.type,
          data: bufferToBase64(await file.arrayBuffer()),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || t("imageFailed"));
      }
      state.draft.images.push({
        url: result.image.url,
        cover: state.draft.images.length === 0,
      });
    }
    saveDraft();
  } catch (error) {
    setNotice(error.message || t("imageFailed"));
  } finally {
    state.busy = false;
    render();
  }
};

const submitProduct = async () => {
  const invalid = validateAll();
  if (invalid) {
    state.step = invalid.step;
    setNotice(invalid.issue);
    render();
    return;
  }

  const attributes = state.schema.fields
    .map((field) => {
      const rawValue = fieldValue(field.id);
      return {
        fieldId: field.id,
        value: Array.isArray(rawValue) ? "" : String(rawValue || ""),
        values: Array.isArray(rawValue) ? rawValue : [],
      };
    })
    .filter((attribute) => attribute.value || attribute.values.length);
  const message = {
    contractVersion: state.schema.contractVersion,
    fieldSchemaVersion: state.schema.fieldSchemaVersion,
    submissionId: state.draft.submissionId,
    locale: state.locale,
    title: state.draft.title.trim(),
    description: state.draft.description.trim(),
    images: state.draft.images.map((image, position) => ({
      ...image,
      position,
    })),
    price: {
      currencyCode: state.draft.currencyCode,
      amount: String(state.draft.amount),
    },
    attributes,
    submittedAtMs: Date.now(),
  };

  state.busy = true;
  state.notice = null;
  render();
  try {
    const response = await fetch("./api/submit", {
      method: "POST",
      headers: { "content-type": "application/x-protobuf" },
      body: encodeProductSubmission(message),
    });
    if (response.status === 401) {
      state.authenticated = false;
      throw new Error(t("sessionExpired"));
    }
    if (!response.ok) throw new Error(t("genericError"));
    const result = await response.json();
    state.success = result.product;
    localStorage.removeItem(draftStorageKey);
  } catch (error) {
    setNotice(error.message || t("genericError"));
  } finally {
    state.busy = false;
    render();
  }
};

app.addEventListener("submit", async (event) => {
  if (event.target.id !== "login-form") return;
  event.preventDefault();
  state.busy = true;
  state.notice = null;
  render();
  try {
    const response = await fetch("./api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: event.target.password.value }),
    });
    if (!response.ok) throw new Error(t("loginFailed"));
    state.authenticated = true;
    await loadSchema();
  } catch (error) {
    state.authenticated = false;
    setNotice(error.message || t("loginFailed"));
  } finally {
    state.busy = false;
    render();
  }
});

app.addEventListener("input", (event) => {
  const draftField = event.target.dataset.draftField;
  const attribute = event.target.dataset.attribute;
  if (draftField) state.draft[draftField] = event.target.value;
  if (attribute) state.draft.attributes[attribute] = event.target.value;
  if (draftField || attribute) {
    state.notice = null;
    saveDraft();
  }
});

app.addEventListener("change", (event) => {
  if (event.target.id === "image-input") {
    uploadImages([...event.target.files]);
    return;
  }

  const draftField = event.target.dataset.draftField;
  const attribute = event.target.dataset.attribute;
  const multiAttribute = event.target.dataset.multiAttribute;
  if (draftField) state.draft[draftField] = event.target.value;
  if (attribute) state.draft.attributes[attribute] = event.target.value;
  if (multiAttribute) {
    state.draft.attributes[multiAttribute] = [
      ...app.querySelectorAll(
        `[data-multi-attribute="${CSS.escape(multiAttribute)}"]:checked`,
      ),
    ].map((input) => input.value);
  }
  if (draftField || attribute || multiAttribute) saveDraft();
});

app.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;

  if (action === "locale") {
    state.locale = button.dataset.locale;
    localStorage.setItem(localeStorageKey, state.locale);
    state.notice = null;
    render();
    return;
  }

  if (action === "logout") {
    await fetch("./api/logout", { method: "POST" });
    state.authenticated = false;
    state.schema = null;
    state.success = null;
    render();
    return;
  }

  if (action === "reset") {
    if (confirm(t("confirmReset"))) {
      resetDraft();
      render();
    }
    return;
  }

  if (action === "previous") {
    state.notice = null;
    state.step = Math.max(0, state.step - 1);
    render();
    return;
  }

  if (action === "next") {
    const issue = validateStep(state.step);
    if (issue) setNotice(issue);
    else {
      state.notice = null;
      state.step = Math.min(4, state.step + 1);
    }
    render();
    return;
  }

  if (action === "submit") {
    await submitProduct();
    return;
  }

  if (action === "another") {
    state.success = null;
    resetDraft();
    render();
    return;
  }

  const index = Number(button.dataset.index);
  if (!Number.isInteger(index) || !state.draft.images[index]) return;

  if (action === "cover") {
    state.draft.images.forEach((image, imageIndex) => {
      image.cover = imageIndex === index;
    });
  } else if (action === "earlier" && index > 0) {
    [state.draft.images[index - 1], state.draft.images[index]] = [
      state.draft.images[index],
      state.draft.images[index - 1],
    ];
  } else if (action === "later" && index < state.draft.images.length - 1) {
    [state.draft.images[index + 1], state.draft.images[index]] = [
      state.draft.images[index],
      state.draft.images[index + 1],
    ];
  } else if (action === "remove-image") {
    const wasCover = state.draft.images[index].cover;
    state.draft.images.splice(index, 1);
    if (wasCover && state.draft.images[0]) state.draft.images[0].cover = true;
  }

  saveDraft();
  render();
});

initialize();
