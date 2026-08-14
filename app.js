const config = window.TEGA_CONFIG ?? {};
const endpoint = config.useProductionApi ? config.productionEndpoint : config.dataEndpoint;

const state = {
  data: null,
  activePayoutId: null,
  countdownTimer: null
};

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function safeUrl(value = "#") {
  const url = String(value).trim();
  return /^(https?:\/\/|\/|#|\.\/)/i.test(url) ? url : "#";
}

function setText(selector, value) {
  const node = $(selector);
  if (node) node.textContent = value ?? "";
}

function setLink(selector, value) {
  const node = $(selector);
  if (node) node.href = safeUrl(value);
}

function formatMoney(value, currency = "NGN") {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "Set by pool";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0
  }).format(Number(value));
}

function formatDate(value, options = {}) {
  if (!value) return "To be announced";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...options
  }).format(new Date(value));
}

async function loadHomepage() {
  const response = await fetch(endpoint, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Homepage data request failed (${response.status})`);
  return response.json();
}

function renderPlatform(data) {
  document.title = `${data.brand.name} — Football Pools`;
  setText("#licence-short", data.company.licenceShort);
  setText("#legal-summary", data.company.legalSummary);
  setText("#footer-address", data.company.address);
  setText("#copyright", `© ${new Date().getFullYear()} ${data.brand.name}. All rights reserved.`);

  setLink("#login-link", data.links.login);
  setLink("#register-link", data.links.register);
  setLink("#all-pools-link", data.links.pools);
  setLink("#all-fixtures-link", data.links.fixtures);
  setLink("#all-odds-link", data.links.payoutOdds);
  setLink("#winners-link", data.links.winners);
  setLink("#agent-register-link", data.links.agentRegister);
  setLink("#agent-login-link", data.links.agentLogin);
  setLink("#support-link", data.links.support);
  setLink("#support-link-top", data.links.support);
  setLink("#footer-support-link", data.links.support);
  setLink("#support-fab", data.links.whatsapp);
  setLink("#coupon-link", data.links.fixtures);
  setLink("#fixture-stake-link", data.links.stake);
  setLink("#hero-stake-link", data.links.stake);
  setText("#agent-description", data.agent.description);
}

function renderCoupon(data) {
  const coupon = data.currentCoupon;
  const status = coupon.status.toLowerCase();
  const isOpen = status === "open";
  setText("#hero-status", `${coupon.label} is ${coupon.status}`);
  setText("#coupon-week", coupon.label);
  setText("#coupon-availability", coupon.status);
  setText("#coupon-fixtures", coupon.fixtureCount);
  setText("#coupon-min-stake", formatMoney(coupon.minimumStake, coupon.currency));
  setText("#coupon-top-odd", `${coupon.topMultiplier} to 1`);
  setText("#coupon-close-time", `${formatDate(coupon.closesAt, { hour: "numeric", minute: "2-digit" })} WAT`);
  setText("#fixture-week", coupon.label);
  setText("#fixture-window", `${formatDate(coupon.opensAt)} — ${formatDate(coupon.closesAt)}`);
  setText("#fixtures-subtitle", `Approved pool fixtures for ${coupon.label}.`);
  setText("#fixture-count", `Showing ${data.fixtures.preview.length} of ${coupon.fixtureCount} fixtures`);

  const availability = $("#coupon-availability");
  availability.classList.toggle("availability--closed", !isOpen);
  $("#hero-stake-link").setAttribute("aria-disabled", String(!isOpen));
  $("#fixture-stake-link").setAttribute("aria-disabled", String(!isOpen));
  startCountdown(coupon.closesAt);
}

function startCountdown(closesAt) {
  if (state.countdownTimer) clearInterval(state.countdownTimer);
  const container = $("#countdown");

  const update = () => {
    const difference = new Date(closesAt).getTime() - Date.now();
    if (difference <= 0) {
      container.innerHTML = '<div><strong>00</strong><small>Days</small></div><span>:</span><div><strong>00</strong><small>Hours</small></div><span>:</span><div><strong>00</strong><small>Mins</small></div>';
      setText("#coupon-availability", "Closed");
      $("#coupon-availability").classList.add("availability--closed");
      clearInterval(state.countdownTimer);
      return;
    }

    const days = Math.floor(difference / 86400000);
    const hours = Math.floor((difference % 86400000) / 3600000);
    const minutes = Math.floor((difference % 3600000) / 60000);
    const unit = (number, label) => `<div><strong>${String(number).padStart(2, "0")}</strong><small>${label}</small></div>`;
    container.innerHTML = `${unit(days, "Days")}<span>:</span>${unit(hours, "Hours")}<span>:</span>${unit(minutes, "Mins")}`;
  };

  update();
  state.countdownTimer = window.setInterval(update, 30000);
}

function renderAnnouncement(data) {
  const item = data.announcements.find((announcement) => announcement.active);
  if (!item) return;
  const container = $("#announcement");
  setText("#announcement-text", item.message);
  setText("#announcement-link", item.linkLabel || "Learn more");
  setLink("#announcement-link", item.link || "#fixtures");
  container.hidden = false;
}

function renderQuickActions(data) {
  $("#quick-actions-grid").innerHTML = data.quickActions
    .map(
      (item) => `
        <a class="quick-action" href="${escapeHtml(safeUrl(item.link))}">
          <span class="quick-action__icon" aria-hidden="true">${escapeHtml(item.icon)}</span>
          <span>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.description)}</p>
          </span>
        </a>`
    )
    .join("");
}

function renderProducts(data) {
  $("#product-grid").innerHTML = data.products
    .map((product) => {
      const disabled = !product.available;
      return `
        <article class="product-card">
          <div class="product-card__top">
            <span class="product-card__badge ${disabled ? "product-card__badge--unavailable" : ""}">
              ${disabled ? "Unavailable" : "Available"}
            </span>
            <span class="product-card__odd">Up to ${escapeHtml(product.topMultiplier)}:1</span>
          </div>
          <h3>${escapeHtml(product.name)}</h3>
          <p>${escapeHtml(product.description)}</p>
          <div class="product-card__footer">
            <span class="product-card__meta">Min. ${escapeHtml(formatMoney(product.minimumStake, data.currentCoupon.currency))}</span>
            <a class="button ${disabled ? "button--ghost" : "button--ink"} button--compact"
              href="${escapeHtml(safeUrl(product.link))}" aria-disabled="${disabled}">
              ${disabled ? "Closed" : "Play now"}
            </a>
          </div>
        </article>`;
    })
    .join("");
}

function renderFixtures(data) {
  const header = `
    <div class="fixture-row fixture-row--header" role="row">
      <span role="columnheader">No.</span>
      <span role="columnheader">Match</span>
      <span role="columnheader">Result</span>
      <span role="columnheader">Status</span>
    </div>`;

  const rows = data.fixtures.preview
    .map((fixture) => {
      const complete = fixture.status.toLowerCase() === "complete";
      return `
        <div class="fixture-row" role="row">
          <span class="fixture-row__number" role="cell">${escapeHtml(fixture.position)}</span>
          <span class="fixture-row__match" role="cell">${escapeHtml(fixture.home)} <span>vs</span> ${escapeHtml(fixture.away)}</span>
          <span class="fixture-row__result ${complete ? "fixture-row__result--complete" : ""}" role="cell">${escapeHtml(fixture.result || "Soon")}</span>
          <span class="fixture-row__status ${complete ? "fixture-row__status--complete" : ""}" role="cell">${escapeHtml(fixture.status)}</span>
        </div>`;
    })
    .join("");

  $("#fixture-list").innerHTML = header + rows;
  $("#previous-week").disabled = !data.fixtures.pagination.previous;
  $("#next-week").disabled = !data.fixtures.pagination.next;
}

function renderPayouts(data) {
  state.activePayoutId = data.payouts[0]?.id ?? null;
  $("#payout-tabs").innerHTML = data.payouts
    .map(
      (payout, index) => `
        <button class="payout-tab" type="button" role="tab" data-payout-id="${escapeHtml(payout.id)}"
          aria-selected="${index === 0}" aria-controls="odds-list">
          ${escapeHtml(payout.name)}
        </button>`
    )
    .join("");

  $("#calculator-pool").innerHTML = data.payouts
    .map((payout) => `<option value="${escapeHtml(payout.id)}">${escapeHtml(payout.name)}</option>`)
    .join("");

  drawPayoutRows();
  updateCalculator();

  $$(".payout-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.activePayoutId = tab.dataset.payoutId;
      $$(".payout-tab").forEach((button) => button.setAttribute("aria-selected", String(button === tab)));
      $("#calculator-pool").value = state.activePayoutId;
      drawPayoutRows();
      updateCalculator();
    });
  });
}

function drawPayoutRows() {
  const payout = state.data.payouts.find((item) => item.id === state.activePayoutId);
  $("#odds-list").innerHTML = payout.ranges
    .map(
      (range) => `
        <div class="odds-row">
          <span>${escapeHtml(range.label)} draws</span>
          <strong>${escapeHtml(range.multiplier)} to 1</strong>
        </div>`
    )
    .join("");
}

function getRangeForDraws(payout, draws) {
  return payout?.ranges.find((range) => draws >= range.min && (range.max === null || draws <= range.max));
}

function updateCalculator() {
  const payout = state.data?.payouts.find((item) => item.id === $("#calculator-pool").value);
  const draws = Number($("#calculator-draws").value);
  const stake = Number($("#calculator-stake").value);
  const range = getRangeForDraws(payout, draws);

  if (!range || draws < 1 || stake <= 0) {
    setText("#calculated-return", "₦0");
    setText("#calculation-note", "Enter a valid stake and number of draws.");
    return;
  }

  setText("#calculated-return", formatMoney(stake * range.multiplier, state.data.currentCoupon.currency));
  setText("#calculation-note", `${range.multiplier} to 1 multiplier for ${range.label} draws.`);
}

function renderSteps(data) {
  $("#steps-list").innerHTML = data.howItWorks
    .map(
      (step, index) => `
        <li class="step reveal">
          <span class="step__number">${String(index + 1).padStart(2, "0")}</span>
          <h3>${escapeHtml(step.title)}</h3>
          <p>${escapeHtml(step.description)}</p>
        </li>`
    )
    .join("");
}

function renderWinners(data) {
  const container = $("#winners-content");
  if (!data.winners.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div>
          <span class="empty-state__icon" aria-hidden="true">✓</span>
          <h3>No approved winner records yet</h3>
          <p>Verified winners will appear here after the payout record has been reviewed and approved for publication.</p>
        </div>
      </div>`;
    return;
  }

  container.innerHTML = data.winners
    .map(
      (winner) => `
        <article class="winner-card">
          <div class="winner-card__top">
            <span class="winner-card__avatar">${escapeHtml(winner.player.slice(0, 1))}</span>
            <span class="winner-card__verified">✓ Verified payout</span>
          </div>
          <strong>${escapeHtml(formatMoney(winner.amount, data.currentCoupon.currency))}</strong>
          <p>${escapeHtml(winner.player)} · ${escapeHtml(winner.pool)}</p>
          <small>${escapeHtml(winner.week)} · Paid ${escapeHtml(formatDate(winner.paidAt))}</small>
        </article>`
    )
    .join("");
}

function renderTrust(data) {
  $("#trust-grid").innerHTML = data.trustPoints
    .map(
      (item) => `
        <article class="trust-card">
          <span class="trust-card__icon" aria-hidden="true">${escapeHtml(item.icon)}</span>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.description)}</p>
        </article>`
    )
    .join("");
}

function renderFaqs(data) {
  $("#faq-list").innerHTML = data.faqs
    .map(
      (faq, index) => `
        <div class="faq-item">
          <button class="faq-item__question" id="faq-question-${index}" type="button"
            aria-expanded="${index === 0}" aria-controls="faq-answer-${index}">
            <span>${escapeHtml(faq.question)}</span><span aria-hidden="true">+</span>
          </button>
          <div class="faq-item__answer" id="faq-answer-${index}" role="region" aria-labelledby="faq-question-${index}">
            <p>${escapeHtml(faq.answer)}</p>
          </div>
        </div>`
    )
    .join("");

  $$(".faq-item__question").forEach((button) => {
    button.addEventListener("click", () => {
      const isOpen = button.getAttribute("aria-expanded") === "true";
      $$(".faq-item__question").forEach((item) => item.setAttribute("aria-expanded", "false"));
      button.setAttribute("aria-expanded", String(!isOpen));
    });
  });
}

function showError(error) {
  console.error(error);
  const message = `
    <div class="error-state">
      <strong>Homepage data could not be loaded.</strong><br />
      Check the configured API endpoint and try again.
    </div>`;
  $("#product-grid").innerHTML = message;
  $("#quick-actions-grid").innerHTML = message;
  setText("#hero-status", "Coupon data unavailable");
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("toast--visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("toast--visible"), 2600);
}

function bindStaticInteractions() {
  $("#menu-button").addEventListener("click", () => {
    const isOpen = $("#menu-button").getAttribute("aria-expanded") === "true";
    $("#menu-button").setAttribute("aria-expanded", String(!isOpen));
    $("#primary-navigation").classList.toggle("is-open", !isOpen);
    document.body.classList.toggle("menu-open", !isOpen);
  });

  $$("#primary-navigation a").forEach((link) => {
    link.addEventListener("click", () => {
      $("#menu-button").setAttribute("aria-expanded", "false");
      $("#primary-navigation").classList.remove("is-open");
      document.body.classList.remove("menu-open");
    });
  });

  $("#announcement-close").addEventListener("click", () => {
    $("#announcement").hidden = true;
  });

  $("#calculator-form").addEventListener("input", updateCalculator);
  $("#calculator-pool").addEventListener("change", () => {
    state.activePayoutId = $("#calculator-pool").value;
    $$(".payout-tab").forEach((button) => {
      button.setAttribute("aria-selected", String(button.dataset.payoutId === state.activePayoutId));
    });
    drawPayoutRows();
  });

  $("#previous-week").addEventListener("click", () => showToast("Connect this control to the previous-week API route."));
  $("#next-week").addEventListener("click", () => showToast("Connect this control to the next-week API route."));
}

async function init() {
  bindStaticInteractions();
  try {
    state.data = await loadHomepage();
    renderPlatform(state.data);
    renderCoupon(state.data);
    renderAnnouncement(state.data);
    renderQuickActions(state.data);
    renderProducts(state.data);
    renderFixtures(state.data);
    renderPayouts(state.data);
    renderSteps(state.data);
    renderWinners(state.data);
    renderTrust(state.data);
    renderFaqs(state.data);
  } catch (error) {
    showError(error);
  }
}

init();
