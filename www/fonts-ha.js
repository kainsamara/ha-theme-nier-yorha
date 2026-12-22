// fonts-ha.js: font registrar + minimal heading tagger for the
// "Nier: YoRHa Edition" theme. Part 1 registers @font-face rules
// (harmless globally). Part 2 assigns font families to headings that
// CSS variables cannot reach (shadow DOM), but ONLY while the active
// theme is ours; switching to another theme reverts every inline
// font property we set. No legacy DOM-walker hacks.
// Version marker must match ?v= in extra_module_url.

(function () {
  "use strict";

  // Run once per page even if the module is loaded twice.
  if (window.__fontsHaVersion) return;
  window.__fontsHaVersion = "14";

  var THEME_NAME = "Nier: YoRHa Edition";

  function isYorha() {
    try {
      var ha = document.querySelector("home-assistant") || document.documentElement;
      return getComputedStyle(ha).getPropertyValue("--card-mod-theme").trim() === THEME_NAME;
    } catch (e) {
      return false;
    }
  }

  // --- Part 1: @font-face registration ---

  var fonts = [
    { family: "Manrope", weight: "400", style: "normal", src: "/local/fonts/Manrope-Regular.ttf", format: "truetype" },
    { family: "Manrope", weight: "500", style: "normal", src: "/local/fonts/Manrope-Medium.ttf", format: "truetype" },
    { family: "Manrope", weight: "600", style: "normal", src: "/local/fonts/Manrope-SemiBold.ttf", format: "truetype" },
    { family: "Manrope", weight: "700", style: "normal", src: "/local/fonts/Manrope-Bold.ttf", format: "truetype" },
    { family: "Manrope", weight: "800", style: "normal", src: "/local/fonts/Manrope-ExtraBold.ttf", format: "truetype" },
    { family: "Benguiat YT", weight: "400", style: "normal", src: "/local/fonts/itc-benguiat-book-v2.ttf", format: "truetype" },
    { family: "Angelic Agrippa", weight: "400", style: "normal", src: "/local/fonts/AngelicAgrippaRegular.otf", format: "opentype" }
  ];

  var css = fonts.map(function (f) {
    return '@font-face{font-family:"' + f.family + '";font-style:' + f.style +
      ";font-weight:" + f.weight + ';font-display:swap;src:url("' + f.src +
      '") format("' + f.format + '")}';
  }).join("\n");

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  // --- Part 2: minimal heading tagger, gated by the active theme ---

  var TITLE_FONT = '"Benguiat YT", serif';
  var TITLE_WEIGHT = "400";
  var CARD_HEADER_FONT = '"Manrope", sans-serif';
  var CARD_HEADER_WEIGHT = "700";
  // "Avtomatizatsii" in unicode escapes to keep this file pure ASCII.
  var MENU_TEXT = "\u0410\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0437\u0430\u0446\u0438\u0438";
  // Same selector set as the theme sidebar rules.
  var ITEM_SEL = ".ha-menu-item, a.ha-menu-item, ha-menu-item, paper-item, ha-app-menu-item, ha-list-item-button, .menu-item, a.menu-item";
  // CSS class that styles the item like a real selected one (theme rules).
  var HL_CLASS = "yorha-auto-selected";

  // Elements we touched, with the properties we set on them.
  var touched = [];

  function remember(el, prop) {
    for (var i = 0; i < touched.length; i++) {
      if (touched[i].el === el) {
        if (touched[i].props.indexOf(prop) === -1) touched[i].props.push(prop);
        return;
      }
    }
    touched.push({ el: el, props: [prop] });
  }

  function setFont(els, family, weight) {
    for (var i = 0; i < els.length; i++) {
      els[i].style.setProperty("font-family", family);
      remember(els[i], "font-family");
      if (weight) {
        els[i].style.setProperty("font-weight", weight);
        remember(els[i], "font-weight");
      }
    }
  }

  // Revert every inline font property we set (empty value = inherit).
  function clearTouched() {
    for (var i = 0; i < touched.length; i++) {
      var t = touched[i];
      for (var j = 0; j < t.props.length; j++) {
        try { t.el.style.setProperty(t.props[j], ""); } catch (e) { /* ignore */ }
      }
    }
    touched = [];
  }

  function onAutomationPage() {
    return window.location.pathname.indexOf("/config/automation") === 0;
  }

  function tagSidebarItems(root) {
    var want = isYorha() && onAutomationPage();
    var items = root.querySelectorAll(ITEM_SEL);
    for (var i = 0; i < items.length; i++) {
      var txt = (items[i].textContent || "").trim();
      var hit = want && txt === MENU_TEXT;
      if (hit) {
        items[i].classList.add(HL_CLASS);
      } else {
        // Clean up inline shadows left by module v12 in live sessions.
        items[i].style.removeProperty("box-shadow");
        items[i].classList.remove(HL_CLASS);
      }
    }
  }

  function tagRoot(root) {
    var host = root.host ? root.host.tagName : "";
    if (host === "HA-SIDEBAR") {
      setFont(root.querySelectorAll(".title"), TITLE_FONT, TITLE_WEIGHT);
      tagSidebarItems(root);
    }
    if (host === "HA-DIALOG") {
      setFont(root.querySelectorAll(".title"), TITLE_FONT, TITLE_WEIGHT);
    }
    setFont(root.querySelectorAll(".card-header"), CARD_HEADER_FONT, CARD_HEADER_WEIGHT);
    setFont(root.querySelectorAll("ha-card-header"), CARD_HEADER_FONT, CARD_HEADER_WEIGHT);
  }

  // Walk shadow roots of custom elements only: skips native DOM nodes
  // and keeps the pass cheap even on large dashboards.
  function walk(root) {
    if (!isYorha()) return;
    tagRoot(root);
    var els = root.querySelectorAll("*");
    for (var i = 0; i < els.length; i++) {
      if (els[i].tagName.indexOf("-") === -1) continue;
      if (els[i].shadowRoot) walk(els[i].shadowRoot);
    }
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    window.setTimeout(function () {
      scheduled = false;
      try {
        if (isYorha()) walk(document);
        else clearTouched();
      } catch (e) { /* ignore */ }
    }, 250);
  }

  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(
      document.documentElement, { childList: true, subtree: true });
  }
  window.setInterval(schedule, 3000);
  schedule();
})();
