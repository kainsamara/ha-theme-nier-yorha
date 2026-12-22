// yorha-inject.js v24: theme style injector for HA 2026.11 + card-mod 4.2.1.
// card-mod 4.2.1 creates its sidebar/root/view style elements but leaves
// them empty on HA 2026.11 (broken theme data channel). The theme CSS
// custom properties DO reach the hosts, so this module reads them and
// injects the values verbatim into the matching shadow roots as plain
// style tags. Injection runs ONLY while the active theme is ours; on
// any other theme every injected style tag is removed. Only its own
// style tags are touched. :host rules style the host element itself.
//
// v12 architecture (kept): attachShadow hook, cached payloads, microtask
// observers on document.documentElement style + light-DOM childList,
// 5s safety interval, nothing inserted while the theme is undetermined.
//
// v13 changes (round 2 of the visual acceptance):
//  - cache key is (--card-mod-theme + --yorha-bg): light/dark share the
//    theme NAME, the bg var flips with the mode, so mode switches now
//    re-read the payloads and re-inject synchronously (dark grid fix).
//  - HEADER_CSS: no bottom rule line; button stripes inside header
//    strips are suppressed (they poked out of the 56px header).
//  - TOOLTIP_CSS: flat canon plates for any *tooltip* shadow root.
//  - dropdown items: unclipped stripes, canon block spread (-6/+6),
//    icon color follows the hover fill, transform in the transition.
//  - .description gets the secondary text color; sidebar .user chip
//    font is forced to the theme face (see nier_yorha.yaml).
//
// v15 changes (round 1 of the v15 acceptance):
//  - description rule hardened per round card: any .description (not
//    only div) gets var(--secondary-text-color) with !important, and
//    nested spans inherit it (components paint white spans on top).
//  - icon tile plates: .background wrappers (ha-tile-icon and friends)
//    keep color var(--primary-text-color) !important so the icon glyph
//    inherits a themed face; the plate background itself is untouched.
//  - sidebar stripe z-order + state palette live in nier_yorha.yaml.
//
// v16 changes (round 2): sidebar item chrome moved onto the inner
// div[part=base] (probe facts: the host box of the custom panel item
// "Automations" paints neither background nor pseudos while its inner
// base does; base is flex/relative and covers the full item box, so
// the plate gradient and the stripe pseudos now target it inside every
// ha-list-item-button root via :host() rules). Neighbor shifts and
// z-index stay on the host (host has a real box: display block,
// contain none).
//
// v17 changes (round 3): cache-bust (?v=17) + the top stripe
// rule hardened (probe17: base::before computed fully healthy, and the
// strengthened rule paints - 1800/1920 red px at rest; the r2 zero was
// a crop/hover artifact, not a native conflict). content/display are
// now explicit with !important on both base pseudos.
//
// v18 changes (round 4):
//  - sidebar hover plate position back to -100% 0: the v16 "empty
//    window" pixel fact was a slipped-hover artifact, the gradient
//    repeats (computed background-repeat: repeat), so -100% tiles the
//    solid half into view exactly like the pre-v16 theme rules.
//  - TOOLTIP_CSS narrowed: only the bubble (+ its arrow tail) is
//    painted with --yorha-tooltip-bg; carriers/anchors/bridges are
//    forced transparent. Probe facts: ha-tooltip shadow = wa-popup
//    (part "base tooltip") > div[part=popup] (carrier) > div[part=body]
//    (bubble) + div[part=arrow]; the old broad "div" selector painted
//    the carrier and bridged the gap under the header with dark.
//  - MENU_CSS (new): the ha-dropdown menu scroller div[part=menu]
//    (overflow-y auto, native padding 4px) gets 10px top/bottom so the
//    canon block spread (+6px shift of the rows below the hovered one)
//    stays inside the scroll box: probe v17 hover item1 = sH 170 >
//    cH 168 (scrollbar), with 10px padding = 180/180.
//
// v19 changes (round 5, auditor plan A71): TOOLTIP_CSS rebuilt so the
// bubble is the ONLY painted layer. :host and its pseudos lose
// border/outline/background/box-shadow/filter; the full carrier set
// (div, span, parts, classes, their pseudos and the wa-popup::part()
// forms) gets content none + transparent background + no shadow,
// filter, outline or border-color; wa-popup arrow vars are zeroed
// (--arrow-size 0px, --arrow-color transparent). The bubble list is
// [part=body] / .body / wa-popup::part(body) plus .surface /
// [part=surface] / #tooltip (audit keep-list): plate bg, no image,
// no border, no radius, no shadow, no filter, no backdrop-filter.
//
// v20 changes (round 6): header button stripe suppression made
// reliable. Probe facts: the header buttons (add/search/assist/edit)
// are ha-icon-button in the .toolbar of the hui-root light DOM, but
// the 2px stripes live on the INNER ha-button inside each button's
// OWN shadow root, which HEADER_CSS never reaches (it is injected
// into hui-root/hass-tabs-subpage roots only, and ".toolbar
// ha-button" cannot cross the shadow boundary). The old BUTTON_CSS
// suppression ":host(ha-icon-button) ha-button::before/after
// { display: none }" had no !important and could lose the cascade.
// Fixes: (1) that rule is now !important; (2) new NOHDR_CSS is
// injected into ANY visited root that has ha-button/ha-icon-button
// inside .header/.toolbar (div variants included) - display none
// !important for their stripe pseudos; (3) HEADER_CSS selector list
// extended with ha-icon-button and div.header/div.toolbar variants.
//
// v21 changes (round 8): tooltip open/close animation removed. At
// browser zoom above 100% the wa-popup open animation left a stuck
// compositor ghost layer under the header (a ~5px dark strip the
// width of the title area; disappears after Ctrl+0 repaint, returns
// after reload). TOOLTIP_CSS now forces transition/animation none on
// the popup parts: the bubble appears and vanishes instantly and no
// compositor layer survives.
//
// v22 changes (round 9, gap geometry): the ghost strip in the header
// gap survived the animation removal - root cause is fractional-DPR
// rasterization: the bubble paints ~4px above its own rect and fills
// the 56..60 gap. The gap itself is removed: every pass sets
// attribute distance="0" on each wa-popup found in a tooltip root
// (idempotent; the arrow stays zero from v19) and TOOLTIP_CSS pins
// --distance: 0px as a var-based fallback, so the bubble sits flush
// against its anchor (rect y == 56 under the 56px header) at any DPR.
//
// v23 changes (user addendum, same deploy chain): distance 0 killed
// the ghost strip but glued the bubble to the header button - the
// user asked for air between tooltip and button (v23 shipped 5px,
// replaced within the hour).
//
// v24 changes (final geometry): distance 4 - bubble rect y == 56
// (anchor bottom 52 + 4): the bubble top sits exactly on the header
// edge (header is 0..56), so the bubble-to-header gap is 0px and the
// fractional-DPR raster has no gap to fill, while the button keeps
// its 4px breathing space.
//
// v25 changes (settings navigation de-canon): /config/dashboard nav
// rows (ha-list-item-button inside ha-config-navigation-list, probe
// facts: paint on the inner div[part=base], canon gradient + 2px
// pseudo stripes from BUTTON_CSS v16 rules, hover swaps bgPos to
// -100%) lose the button chrome: NAV_ITEM_CSS is APPENDED to the btn
// tag of any ha-list-item-button whose host chain crosses
// HA-CONFIG-NAVIGATION-LIST (same stylesheet, later position, equal
// specificity - deterministic win over the v16 rules). Hover paints a
// light tint plate (--yorha-tint) instead. The colorful icon plates
// (ha-svg-icon.icon-background, slot=start, INLINE style
// background-color per item, e.g. #3B808E, radius 50%) are flattened
// from the nav list root via NAV_LIST_CSS: transparent plate + glyph
// color --yorha-nav-icon (author !important beats the inline color).
// Scope guard: the context climb matches ONLY the config navigation
// list, so standalone ha-button, the sidebar and ha-dropdown-item
// menus keep the full canon chrome.
//
// v26 changes (colored icons de-saturated under config + media
// panels): probe facts - /config/cloud/start paints div.icon-tile
// with an INLINE --feature-tint:var(--red-color|blue|green) custom
// property (color + a color-mix 15% plate), /config/voice-assistants
// paints div.round-icon purple (color rgb(110,65,171) + light lilac
// plate), /media-browser folder tiles are div.image.brand with an
// INLINE background-image: url(/api/brands/.../icon.png) colored
// bitmap. ICON_CSS is injected into EVERY shadow root whose host
// chain climbs to HA-PANEL-CONFIG or HA-PANEL-MEDIA-BROWSER (depth
// 15): the --feature-tint override is author !important and beats the
// inline custom property, force color var(--yorha-nav-icon) recolors
// the inherited svg glyphs, .round-icon loses its lilac plate, and
// the brand bitmaps are toned into the theme stone via
// background-color + background-blend-mode multiply (white -> stone,
// colored pixels -> darker stone; album covers are .image WITHOUT
// .brand and stay untouched). Lovelace state icons, the sidebar and
// the v25 config navigation live OUTSIDE these panels - untouched.
//
// v27 changes (deploy fix of v26, found by verify26): multiply blend
// alone keeps the hue of dark logo pixels (pixel probe: 3.1% of the
// first media tile stayed saturated - dark blue logo outlines).
// .image.brand now also gets filter: grayscale(1) so the toned bitmap
// is strictly monochrome; the stone plate + multiply keep the YoRHa
// gamma, the filter removes the residual chroma.
//
// v28 changes (user addendum): (A) the grayscale(1) on .image.brand
// is REMOVED again - the user wants the lively multiply toning, not
// dead gray (a slightly livelier saturation is accepted). (B) the
// quiet row mode (v25 NAV_ITEM_CSS) now applies to EVERY
// ha-list-item-button under inPanel (ha-panel-config /
// ha-panel-media-browser), not only the dashboard navigation list:
// probe facts - /config/mqtt rows (mqtt-config-panel root) and
// /config/bluetooth/dashboard rows (bluetooth-config-dashboard root)
// carry the v16 canon gradient on div[part=base] with hover stripes;
// their slotted row icons (siblings in the panel root) already paint
// stone rgb(63,61,54) but are normalized to var(--yorha-nav-icon)
// via the div:has(> ha-list-item-button) rule in ICON_CSS. The
// inNavList climb is gone (no double rules on the dashboard nav rows:
// they match inPanel once). Standalone ha-button, ha-dropdown-item
// menus, the sidebar and lovelace are outside the panels - untouched.
//
// v29 changes (deploy fix of v28, found by verify28): the row icons
// are slotted LIGHT-DOM children of ha-list-item-button itself (the
// panel-root div:has() selector never matched them - computed color
// stayed rgb(63,61,54)). The div:has rule is dropped from ICON_CSS;
// NAV_ITEM_CSS now paints the slotted glyphs directly from the item
// root (:host(ha-list-item-button) ha-svg-icon / ha-icon), which is
// the same stylesheet that already quiets the row chrome.
//
// v30 changes (deploy fix of v29, probe diag29b): the slotted row
// glyphs live in the PANEL root light DOM (ha-svg-icon[slot=start],
// div[slot=headline], ha-icon-next[slot=end] are children of the
// item HOST, their getRootNode() is the panel shadow root - e.g.
// mqtt-config-panel), so NO selector inside the item shadow can ever
// reach them and the v29 :host rule was dead. The descendant rule
// "ha-list-item-button ha-svg-icon" is added to ICON_CSS (panel
// roots see their light DOM) and the dead v29 rule is removed.
//
// v31 changes (four-block addendum):
// A: /config/info still had icon plates (ha-svg-icon.icon-background
// with INLINE background-color:#9e4dd1 etc. - the v25 NAV_LIST_CSS
// only reaches HA-CONFIG-NAVIGATION-LIST roots) and the HA logo
// (ha-logo-svg path fill ATTRIBUTES #18BCF2/#F2F4F9 inside its own
// shadow). Fix: the .icon-background rule is duplicated into ICON_CSS
// (all panel roots) and LOGO_CSS forces path fill currentColor in the
// ha-logo-svg root only. /config/labs probed clean.
// B: /config/logs, /config/backup/overview, /config/person rows are
// all ha-list-item-button under ha-panel-config - already quiet since
// v30, verification only.
// C: input fields are wa-input (shadow: div[part="base
// input-wrapper"].text-field + input). The fill is themed already
// (--wa-form-control-background-color #dad4bb) but hover/focus go
// WHITE through --wa-color-brand-fill-normal/quiet #f4f3ee, lines
// through --wa-color-surface-border #e6e6e6, the focus ring is
// --wa-focus-ring "solid 2px #989898", radius tokens are 12px.
// INPUT_CSS is a GLOBAL sheet (BUTTON_CSS pattern, every root):
// field tokens are re-pointed at the new theme vars
// (yorha-field-bg/line/line-focus/text) on the field hosts (custom
// properties on the host beat the inherited wa defaults), the inner
// wrapper/input/selection are pinned directly, div[part=base] is
// deliberately NOT touched (that is the quiet-row channel).
// D: /history + /logbook empty placeholders are div.description in
// the ha-sources-picker shadow with a HARDCODED rgb(243,243,243)
// plate and 12px radius (probe: all our surface vars are correct on
// the host). SRC_CSS is injected into HA-SOURCES-PICKER roots only:
// card surface, secondary text, radius 0.
//
// v32 changes (seven-block addendum):
// A (verification only, no code change): probe diag32/diag32g
// DISPROVED the "inPanel does not reach the root media browser"
// premise - the host chain from any div.image.brand climbs
// ha-media-browser-thumbnail < div < div < ha-card < div <
// lit-virtualizer < div < ha-media-player-browse <
// ha-top-app-bar-fixed < ha-panel-media-browser (hit at depth 9 of
// 15), the icon tag sits in every thumbnail root and all 7 root
// tiles compute bg rgb(87,84,74) + multiply + filter none. The
// entity dialog of media_player.masterskaia_* has NO media browser in
// this build (more-info = play/prev/next only), so the "both pages"
// comparison collapses to the root page numbers (1.47-7.62% sat per
// tile = the accepted v28 multiply liveliness; grayscale is
// explicitly forbidden by the acceptance).
// B+G: picker/select menu items are ha-combo-box-item /
// ha-list-item-option (shadow: div[part=base] > div[part=content] >
// slots incl. headline; probe diag32j). Native selected/hover fill =
// --wa-color-brand-fill-* (#dff3fc whitish) and slotted icons keep
// the stone color on the fill. BUTTON_CSS (global) now paints the
// family: selected = var(--yorha-sel-bg) tint + var(--yorha-nav-icon)
// content/icons; hover = canon dark plate (btn-b) + light content and
// icons (btn-text-hover) - the exact dropdown canon, so light icons
// are always on a dark fill by construction. Quiet rows
// (ha-list-item-button), ha-dropdown-item and bare ha-list-item(-base)
// static rows are NOT matched.
// C: toast action buttons are slotted ha-button whose own shadow
// paints the canon rest plate (fill-a beige + #57544a text) on the
// dark toast plate - invisible until hover. TOAST_CSS now redirects
// the button vars THROUGH the slotted host (custom properties set via
// ::slotted inherit into its shadow): flat rest (fill-a transparent,
// bar transparent), hover = light tint (--yorha-toast-btn-tint),
// text/icons = tooltip text at all times.
// D: /home/overview summary icons and the /home/areas-* unavailable
// banner live in ONE component, hui-home-summary-card; per-tile
// semantic colors arrive as --tile-color / --tile-icon-color custom
// properties (probe diag32c: #ffc107 via native --amber-color, the
// icon AND the banner hover plate resolve them). SUMMARY_CSS is
// injected into the HUI-HOME-SUMMARY-CARD root only: tile icons go
// var(--yorha-nav-icon), tile-container/ripple plates go quiet tint.
// Lovelace hui-tile-card tiles are outside that root - untouched.
// E: /profile/dashboard rows are ha-list-item-button inside
// ha-config-navigation-list under HA-PANEL-PROFILE (probe diag32e:
// chain ... ha-profile-dashboard < ha-panel-profile); inPanel now
// also matches HA-PANEL-PROFILE, so the v28 quiet-row rules (and
// ICON_CSS) cover them like /config.
// F: /config/voice-assistants/assistants colored marks are <img
// class="logo"> BITMAPS (/api/brands/integration/*.png - assist
// pipeline, google, alexa) inside voice-assistant-brand-icon (probe
// diag32f); no computed-style channel exists. ICON_CSS grayscales +
// multiplies img.logo under the panels (strictly monochrome
// silhouette on the card surface).
//
// v33 changes (final addendum): the blue 405x56 plate on the area
// page was NOT the summary banner - it is the WEATHER lovelace tile
// (probe diag33: hui-tile-card > ha-card[inline --tile-color:
// var(--state-weather-snowy-color) #c0e0ff] > ha-tile-container >
// ha-ripple > div.hover painting it). TILE_CSS is injected into every
// HUI-TILE-CARD root and re-points --tile-color on the ha-card with
// an outer author !important (beats the inline non-important
// declaration): the plate goes quiet tint. Tile icon colors are NOT
// touched (state palette channel).
//
// v34 changes (deploy fix of v33, found by verify v33): the weather
// tile GLYPH shares the --tile-color channel with the plate and went
// tint-transparent after the v33 rule. ha-tile-icon consumes
// --tile-icon-color with a --tile-color fallback, so TILE_CSS now
// also pins --tile-icon-color to var(--state-icon-color) on the
// tile-icon hosts: the plate stays quiet tint, the glyph stays a
// solid theme paint.
//
// v35 changes (user addendum, INPUT_CSS hover fill): field
// hover/press fills went LIGHT TRANSLUCENT. Probe diag35/diag35b/
// diag35c/diag35d: on mqtt and the Add-assistant dialog the wrapper
// [part="base input-wrapper"] computes rest rgb(218,212,187) and the
// focus line rgb(87,84,74) already - but the wa hover/press channels
// (--wa-color-brand-fill-quiet/loud) still resolved through stone
// (#57544a / #716e64 inherited natively above the repointed hosts),
// which the user saw as a near-black hover plate on some fields.
// Fix: fill-quiet/loud repoint to var(--yorha-tint) AND a direct
// :hover/:focus-within wrapper rule paints the tint explicitly. The
// focus LINE (border-bottom #57544a) and radii/text are untouched.
//
// v36 changes (user correction of v35 polarity): the field hover
// fill must LIGHTEN the plate, not darken it. New theme var
// --yorha-field-hover (light rgba(255,255,255,0.30), dark
// rgba(255,255,255,0.12)); INPUT_CSS points both the wa fill
// quiet/loud repoints and the direct :hover/:focus-within wrapper
// rule at it. Rest plate, focus line, radii and text untouched.
//
// v37 changes (field trigger dark hover): hovering the LEFT/CENTER of
// a closed select field (ha-picker-field) darkened it hard. Probe
// diag37: the trigger is button.trigger + a ha-combo-box-item in the
// picker light DOM; the v32 list-hover canon painted the item host
// and its inner div[part=base] with the solid dark btn-b plate, and
// the ripple hover plate resolved the dark wa fill tokens. INPUT_CSS
// now: the picker host joins the field token repoints; in-picker
// trigger items are flat at rest and field-hover on hover (inner base
// via :host-context(ha-picker-field) rules); field icons (arrow) go
// var(--yorha-nav-icon). The OPEN list keeps the v32 canon: its items
// live under ha-list-selectable-virtualized popups, not under
// ha-picker-field, so the :host-context gate never matches them.
//
// v38 changes (deploy fix of v37, found by verify37): the v37
// "ha-picker-field ha-combo-box-item" selectors never assembled in ANY
// root (the trigger item is a light-DOM child of the picker: not
// reachable from the picker shadow without ::slotted, not visible from
// outer roots past the host boundary), and Chrome dropped the
// :host-context rules. New channel: the v32 G canon in BUTTON_CSS now
// resolves var(--yor-list-hover, btn-b) / var(--yor-list-hover-text,
// btn-text-hover); PICKER_CSS (tag-scoped to HA-PICKER-FIELD roots,
// where plain selectors DO reach the light-DOM trigger item) sets the
// light pair, repoints the ripple hover plate (--primary-text-color
// probe fact #3F3D36) and stones the arrow. Open lists keep the dark
// fallback - no PICKER_CSS root there.
//
// v39 changes (final polish, probe diag38): the ripple hover plate
// (.hover in the ha-ripple shadow) computes a dark background but
// paints at opacity 0 - invisible, no fix needed (the earlier verify
// FAILs were an opacity-blind probe artifact). The real leftover was
// the RIGHT side of the picker field (arrow zone): PICKER_CSS now
// also lights the whole .field plate on hover.
//
// v40 changes: the ripple plate DOES show on hover in card contexts
// (profile): same var(--tile-color) channel as the summary tiles -
// repointed on the ripple host inside PICKER_CSS.
//
// v41 changes (user polish, single light layer): the closed-field
// trigger item no longer paints ANY plate of its own - the
// --yor-list-hover channel is transparent in PICKER_CSS, so the only
// hover light over a closed select field is .field:hover (one
// rgba(255,255,255,0.30) layer instead of two stacked). Text and the
// arrow are untouched; the open list keeps the dark canon fallback.


(function () {
  "use strict";

  if (window.__yorhaInjectVersion) return;
  window.__yorhaInjectVersion = "86";

  var THEME_NAME = "Nier: YoRHa Edition";
  var STYLE_SEL = 'style[data-yorha-theme="1"]';
  var PURGE_SEL = "style[data-yorha-theme]";
  var NAVPAD_CSS = "div[part=base] { padding-top: 8px !important; padding-bottom: 12px !important; }";
  var NAVPAD_SEL = 'style[data-yorha-theme="navpad"]';
  var BUTTON_CSS = [
    "ha-button { position: relative; }",
    "ha-button:hover { z-index: 1; }",
    "ha-button::part(base) {",
    "  border-radius: 0px !important;",
    "  background-image: linear-gradient(90deg, var(--yorha-btn-fill-a) 50%, var(--yorha-btn-fill-a) 50%, var(--yorha-btn-fill-b, var(--yorha-btn-b)) 50%, var(--yorha-btn-fill-b, var(--yorha-btn-b)) 100%) !important;",
    "  background-size: 200% 100% !important;",
    "  background-position: 0% 0% !important;",
    "  color: var(--yorha-btn-fill-text, var(--yorha-btn-text)) !important;",
    "  border: none !important;",
    "  box-shadow: none !important;",
    "  transition: background-position 0.2s linear, color 0.2s linear !important;",
    "}",
    ":host(ha-icon-button) ha-button::part(base), :host(ha-icon-button-toggle) ha-button::part(base) { background-image: linear-gradient(90deg, var(--yorha-btn-a) 50%, var(--yorha-btn-a) 50%, var(--yorha-btn-b) 50%, var(--yorha-btn-b) 100%) !important; background-color: transparent !important; color: inherit !important; }",
    "ha-button:hover::part(base) { background-position: -100% 0% !important; color: var(--yorha-btn-fill-text-hover, var(--yorha-btn-text-hover)) !important; }",
    // v81: keep icon-buttons inheriting the HEADER text color on hover
    // too (the v69 hover fill pair drowns them in dark otherwise)
    ":host(ha-icon-button:hover) ha-button::part(base), :host(ha-icon-button-toggle:hover) ha-button::part(base) { color: inherit !important; }",
    // v83 (user: v82 killed the hover swap). Canonical hover for icon
    // buttons back on: the btn-a/b gradient re-appears on hover with
    // the -100% slide (dark plate + light glyph in light, beige plate
    // + dark glyph in dark); REST keeps the v82 inherit.
    ":host(ha-icon-button) ha-button:hover::part(base), :host(ha-icon-button-toggle) ha-button:hover::part(base) { background-image: linear-gradient(90deg, var(--yorha-btn-a) 50%, var(--yorha-btn-a) 50%, var(--yorha-btn-b) 50%, var(--yorha-btn-b) 100%) !important; background-color: transparent !important; color: var(--yorha-btn-text-hover) !important; }",
    ":host(ha-icon-button) ha-button:hover ha-svg-icon, :host(ha-icon-button-toggle) ha-button:hover ha-svg-icon { color: var(--yorha-btn-text-hover) !important; }",
    "ha-button::before, ha-button::after { content: \"\"; position: absolute; left: 0px; right: 0px; height: 0px; background-color: var(--yorha-btn-bar); pointer-events: none; transition: height 0.2s, transform 0.2s; }",
    "ha-button::before { top: 0px; transform: translate(0px, 0px); }",
    "ha-button::after { bottom: 0px; transform: translate(0px, 0px); z-index: -1; }",
    "ha-button:hover::before { height: 2px; transform: translate(0px, -5px); }",
    "ha-button:hover::after { height: 2px; transform: translate(0px, 5px); }",
    "ha-button[disabled], ha-button[aria-disabled=\"true\"] { opacity: 0.6; pointer-events: none; }",
    // ---- v32 B: selected item in picker/select menus. Family:
    // ha-combo-box-item / ha-list-item-option / wa-list-item /
    // mwc-list-item (+ ha-list-item-base for selected only - it also
    // hosts static settings rows which never carry [selected]).
    // Probe diag32j: shadow = div[part=base] > div[part=content] >
    // slots (overline/default/headline/supporting-text); the native
    // selected/hover fill resolves --wa-color-brand-fill-* #dff3fc
    // (whitish). Selected: quiet tint plate + stone content/icons;
    // the brand fill vars are re-pointed on the hosts so every native
    // consumer paints ours. Quiet rows (ha-list-item-button) and
    // ha-dropdown-item are NOT matched.
    "ha-combo-box-item, ha-list-item-option, wa-list-item, mwc-list-item {",
    "  --wa-color-brand-fill-normal: var(--yorha-sel-bg) !important;",
    "  --wa-color-brand-fill-quiet: var(--yorha-btn-b) !important;",
    "  --wa-color-brand-fill-loud: var(--yorha-btn-b) !important;",
    "}",
    "ha-combo-box-item[selected], ha-list-item-option[selected], wa-list-item[selected], mwc-list-item[selected], ha-list-item-base[selected],",
    "ha-combo-box-item[aria-selected=\"true\"], ha-list-item-option[aria-selected=\"true\"], wa-list-item[aria-selected=\"true\"], mwc-list-item[aria-selected=\"true\"], ha-list-item-base[aria-selected=\"true\"] {",
    "  background-color: var(--yorha-sel-bg) !important;",
    "  color: var(--yorha-nav-icon) !important;",
    "}",
    ":host(ha-combo-box-item[selected]) div[part=base], :host(ha-list-item-option[selected]) div[part=base], :host(wa-list-item[selected]) div[part=base], :host(mwc-list-item[selected]) div[part=base], :host(ha-list-item-base[selected]) div[part=base],",
    ":host(ha-combo-box-item[aria-selected=\"true\"]) div[part=base], :host(ha-list-item-option[aria-selected=\"true\"]) div[part=base], :host(wa-list-item[aria-selected=\"true\"]) div[part=base], :host(mwc-list-item[aria-selected=\"true\"]) div[part=base], :host(ha-list-item-base[aria-selected=\"true\"]) div[part=base] {",
    "  background-color: var(--yorha-sel-bg) !important;",
    "  color: var(--yorha-nav-icon) !important;",
    "}",
    // ---- v32 G (v38 var-channel): hover on the same family = canon
    // dark plate + light content and icons. The merge bug: slotted
    // icons kept the stone color on the filling row. v38: the paint
    // resolves var(--yor-list-hover, btn-b) / var(--yor-list-hover-text,
    // btn-text-hover) - a closed select field (ha-picker-field) sets
    // the light pair via PICKER_CSS on its light-DOM trigger item,
    // everywhere else (the open list) the dark fallback is the canon.
    "ha-combo-box-item:hover, ha-list-item-option:hover, wa-list-item:hover, mwc-list-item:hover {",
    "  background-color: var(--yor-list-hover, var(--yorha-btn-b)) !important;",
    "  color: var(--yor-list-hover-text, var(--yorha-btn-text-hover)) !important;",
    "}",
    ":host(ha-combo-box-item:hover) div[part=base], :host(ha-list-item-option:hover) div[part=base], :host(wa-list-item:hover) div[part=base], :host(mwc-list-item:hover) div[part=base] {",
    "  background-color: var(--yor-list-hover-base, var(--yor-list-hover, var(--yorha-btn-b))) !important;",
    "  color: var(--yor-list-hover-text, var(--yorha-btn-text-hover)) !important;",
    "}",
    // icons on hover: light (both channels - slotted icons live in the
    // list root light DOM, shadow icons in the item root)
    "ha-combo-box-item:hover ha-svg-icon, ha-list-item-option:hover ha-svg-icon, wa-list-item:hover ha-svg-icon, mwc-list-item:hover ha-svg-icon,",
    "ha-combo-box-item:hover ha-icon, ha-list-item-option:hover ha-icon, wa-list-item:hover ha-icon, mwc-list-item:hover ha-icon,",
    "ha-combo-box-item:hover ha-icon-next, ha-list-item-option:hover ha-icon-next, wa-list-item:hover ha-icon-next, mwc-list-item:hover ha-icon-next {",
    "  color: var(--yor-list-hover-text, var(--yorha-btn-text-hover)) !important;",
    "}",
    ":host(ha-combo-box-item:hover) ha-svg-icon, :host(ha-list-item-option:hover) ha-svg-icon, :host(wa-list-item:hover) ha-svg-icon, :host(mwc-list-item:hover) ha-svg-icon,",
    ":host(ha-combo-box-item:hover) ha-icon, :host(ha-list-item-option:hover) ha-icon, :host(wa-list-item:hover) ha-icon, :host(mwc-list-item:hover) ha-icon,",
    ":host(ha-combo-box-item:hover) ha-icon-next, :host(ha-list-item-option:hover) ha-icon-next, :host(wa-list-item:hover) ha-icon-next, :host(mwc-list-item:hover) ha-icon-next {",
    "  color: var(--yor-list-hover-text, var(--yorha-btn-text-hover)) !important;",
    "}",
    // icons of the selected item: stone
    "ha-combo-box-item[selected] ha-svg-icon, ha-list-item-option[selected] ha-svg-icon, wa-list-item[selected] ha-svg-icon, mwc-list-item[selected] ha-svg-icon, ha-list-item-base[selected] ha-svg-icon,",
    "ha-combo-box-item[aria-selected=\"true\"] ha-svg-icon, ha-list-item-option[aria-selected=\"true\"] ha-svg-icon, wa-list-item[aria-selected=\"true\"] ha-svg-icon, mwc-list-item[aria-selected=\"true\"] ha-svg-icon, ha-list-item-base[aria-selected=\"true\"] ha-svg-icon,",
    "ha-combo-box-item[selected] ha-icon, ha-list-item-option[selected] ha-icon, wa-list-item[selected] ha-icon, mwc-list-item[selected] ha-icon, ha-list-item-base[selected] ha-icon,",
    "ha-combo-box-item[aria-selected=\"true\"] ha-icon, ha-list-item-option[aria-selected=\"true\"] ha-icon, wa-list-item[aria-selected=\"true\"] ha-icon, mwc-list-item[aria-selected=\"true\"] ha-icon, ha-list-item-base[aria-selected=\"true\"] ha-icon {",
    "  color: var(--yorha-nav-icon) !important;",
    "}",
    ":host(ha-combo-box-item[selected]) ha-svg-icon, :host(ha-list-item-option[selected]) ha-svg-icon, :host(wa-list-item[selected]) ha-svg-icon, :host(mwc-list-item[selected]) ha-svg-icon, :host(ha-list-item-base[selected]) ha-svg-icon,",
    ":host(ha-combo-box-item[aria-selected=\"true\"]) ha-svg-icon, :host(ha-list-item-option[aria-selected=\"true\"]) ha-svg-icon, :host(wa-list-item[aria-selected=\"true\"]) ha-svg-icon, :host(mwc-list-item[aria-selected=\"true\"]) ha-svg-icon, :host(ha-list-item-base[aria-selected=\"true\"]) ha-svg-icon,",
    ":host(ha-combo-box-item[selected]) ha-icon, :host(ha-list-item-option[selected]) ha-icon, :host(wa-list-item[selected]) ha-icon, :host(mwc-list-item[selected]) ha-icon, :host(ha-list-item-base[selected]) ha-icon,",
    ":host(ha-combo-box-item[aria-selected=\"true\"]) ha-icon, :host(ha-list-item-option[aria-selected=\"true\"]) ha-icon, :host(wa-list-item[aria-selected=\"true\"]) ha-icon, :host(mwc-list-item[aria-selected=\"true\"]) ha-icon, :host(ha-list-item-base[aria-selected=\"true\"]) ha-icon {",
    "  color: var(--yorha-nav-icon) !important;",
    "}",
    // v20: !important - the header icon buttons live in their own
    // shadow roots and this display:none must never lose the cascade
    // (probe: the 2px ::after poked 5px below the header on hover).
    ":host(ha-icon-button) ha-button::before, :host(ha-icon-button) ha-button::after, :host(ha-icon-button-toggle) ha-button::before, :host(ha-icon-button-toggle) ha-button::after { display: none !important; }",
    // Dropdown menu items: canon list rows. v13: overflow visible so the
    // hover stripes are not clipped by the item box; transform joined
    // the transition so the block spread glides like the sidebar.
    "ha-dropdown-item { position: relative; overflow: visible !important; border-radius: 0px !important; background-color: transparent !important; background-image: linear-gradient(90deg, var(--yorha-btn-a) 50%, var(--yorha-btn-a) 50%, var(--yorha-btn-b) 50%, var(--yorha-btn-b) 100%) !important; background-size: 200% 100% !important; background-position: 0% 0% !important; color: var(--yorha-btn-text) !important; transition: background-position 0.2s linear, color 0.2s linear, transform 0.2s linear !important; }",
    "ha-dropdown-item:hover { background-position: -100% 0% !important; color: var(--yorha-btn-text-hover) !important; --primary-text-color: var(--yorha-btn-text-hover); --secondary-text-color: var(--yorha-btn-text-hover); z-index: 1; }",
    // Icons inside menu rows follow the row color (they kept a native
    // gray rgb(94,94,94) while the row filled - probe fact).
    "ha-dropdown-item ha-svg-icon, ha-dropdown-item ha-icon, ha-dropdown-item .leading, ha-dropdown-item .trailing { color: inherit; transition: color 0.2s linear; }",
    // Canon block spread: rows above the hovered one lift, rows below sink.
    "ha-dropdown-item:has(~ ha-dropdown-item:hover) { transform: translateY(-6px); }",
    "ha-dropdown-item:hover ~ ha-dropdown-item { transform: translateY(6px); }",
    "ha-dropdown-item::before, ha-dropdown-item::after { content: \"\"; position: absolute; left: 0px; right: 0px; height: 0px; background-color: var(--yorha-btn-bar); pointer-events: none; transition: height 0.2s, transform 0.2s; }",
    "ha-dropdown-item::before { top: 0px; transform: translate(0px, 0px); }",
    "ha-dropdown-item::after { bottom: 0px; transform: translate(0px, 0px); z-index: -1; }",
    "ha-dropdown-item:hover::before { height: 2px; transform: translate(0px, -5px); }",
    "ha-dropdown-item:hover::after { height: 2px; transform: translate(0px, 5px); }",
    "ha-dropdown-item[aria-disabled=\"true\"], ha-dropdown-item[disabled] { opacity: 0.6; }",
    "ha-button.danger::part(base), ha-button.critical::part(base), mwc-button.danger::part(base), mwc-button.critical::part(base) { color: var(--error-color) !important; }",
    "ha-button.danger:hover::part(base), ha-button.critical:hover::part(base), mwc-button.danger:hover::part(base), mwc-button.critical:hover::part(base) { color: var(--error-color) !important; }",
    ":host(hass-tabs-subpage) .container { background-color: var(--yorha-bg) !important; background-image: linear-gradient(90deg, var(--yorha-grid) 1px, transparent 0), linear-gradient(180deg, var(--yorha-grid) 1px, transparent 0) !important; background-size: 0.3rem 0.3rem !important; }",
    // Secondary hint text stays themed where components hardcode grays.
    // v15: !important + any tag + nested span inherits (round card p.1).
    ".description, div.description { color: var(--secondary-text-color) !important; }",
    ".description span { color: inherit !important; }",
    // Icon tile plates (ha-tile-icon / ha-tile-container .background,
    // role=button wrappers around slotted icons): the icon glyph inherits
    // color, the plate keeps its own background (round card p.2).
    ".background[role=\"button\"], div.background { color: var(--primary-text-color) !important; }",
    // ---- v16: sidebar list item chrome on the inner base (see header).
    // Plate: canon gradient, transparent at rest (light AND dark via the
    // yorha-btn vars); v18: hover/selected position is -100% 0 again -
    // the gradient repeats, so the solid half tiles into view and the
    // wipe direction matches the pre-v16 canon (the v16 "empty window"
    // was a slipped-hover artifact, probe18 computed repeat).
    ":host(ha-list-item-button) div[part=base] { border-radius: 0px !important; background-image: linear-gradient(90deg, var(--yorha-btn-a) 50%, var(--yorha-btn-a) 50%, var(--yorha-btn-b) 50%, var(--yorha-btn-b) 100%) !important; background-size: 200% 100% !important; background-position: 0% 0% !important; transition: background-position 0.2s linear, color 0.2s linear !important; }",
    // v85(B): dashboard sections - the 16px native rounding (this sheet
    // is the everywhere-list: hui-sections-view roots are not panels,
    // the ICON_CSS copy never shipped there)
    ":host(hui-sections-view) div.section { border-radius: 0px !important; }",
    ":host(ha-list-item-button:hover) div[part=base], :host(ha-list-item-button.selected) div[part=base], :host(ha-list-item-button.yorha-auto-selected) div[part=base] { background-position: -100% 0% !important; }",
    // Stripes on the same base: zero height at rest, grow and shift on
    // hover; ::after never negative z (round-1 addendum).
    ":host(ha-list-item-button) div[part=base]::before, :host(ha-list-item-button) div[part=base]::after { content: \"\" !important; display: block !important; position: absolute; left: 0px; right: 0px; height: 0px; background-color: var(--yorha-btn-bar); pointer-events: none; transition: height 0.2s, transform 0.2s; }",
    ":host(ha-list-item-button) div[part=base]::before { top: 0px; transform: translate(0px, 0px); }",
    ":host(ha-list-item-button) div[part=base]::after { bottom: 0px; transform: translate(0px, 0px); }",
    ":host(ha-list-item-button:hover) div[part=base]::before { height: 2px; transform: translate(0px, -5px); }",
    ":host(ha-list-item-button:hover) div[part=base]::after { height: 2px; transform: translate(0px, 5px); }",
    "@media (prefers-reduced-motion: reduce) { ha-button::part(base), ha-button::before, ha-button::after, ha-dropdown-item, ha-dropdown-item::before, ha-dropdown-item::after, :host(ha-list-item-button) div[part=base] { transition: none; } }"
  ].join("\n");
  var BTN_SEL = 'style[data-yorha-theme="btn"]';

  // v66: ha-switch in theme colors (Web Awesome anatomy: label
  // part=base > span part=control switch > span part=thumb, state on
  // the inner input[type=checkbox]). Global sheet like BUTTON_CSS:
  // off track/thumb first, :has(input:checked) flips to the on pair.
  // Radius 0 everywhere; base/label untouched; disabled stays native.
  var SWITCH_CSS = [
    "ha-switch::part(control) { background-color: var(--yorha-sw-off-track) !important; border-radius: 0px !important; }",
    "ha-switch::part(thumb) { background-color: var(--yorha-sw-off-thumb) !important; border-radius: 0px !important; }",
    // ::part is NOT valid inside the host own shadow and the outer
    // :has cannot see the input there - the ON state rides a JS-set
    // host class (syncSwitches below)
    "ha-switch.yorha-sw-on::part(control) { background-color: var(--yorha-sw-on-track) !important; }",
    "ha-switch.yorha-sw-on::part(thumb) { background-color: var(--yorha-sw-on-thumb) !important; }"
  ].join("\n");
  var SW_SEL = 'style[data-yorha-theme="sw"]';

  // v76: radios in theme colors. Native inputs ride accent-color; the
  // Web Awesome shadows ride ::part(control) from OUTSIDE plus the
  // yorha-radio-on host class set by the JS pass (same pattern as the
  // switches - the checked state lives in the host shadow).
  var RADIO_CSS = [
    "input[type=radio] { accent-color: var(--yorha-radio-on) !important; }",
    "ha-radio::part(control), wa-radio::part(control) { border-color: var(--yorha-radio-off) !important; border-radius: 0px !important; }",
    "ha-radio.yorha-radio-on::part(control), wa-radio.yorha-radio-on::part(control) { border-color: var(--yorha-radio-on) !important; background-color: var(--yorha-radio-on) !important; }",
    "ha-radio.yorha-radio-on::part(control)::after, wa-radio.yorha-radio-on::part(control)::after { background-color: var(--yorha-radio-dot) !important; }",
    // v77 (probe diag77: profile dark_mode group) - the real component
    // is ha-radio-option (span part=control + svg part=checked-icon,
    // the checked state rides the HOST aria-checked - a direct CSS
    // channel, no JS pass needed)
    "ha-radio-option::part(control) { background-color: transparent !important; border-color: var(--yorha-radio-off) !important; border-radius: 0px !important; }",
    "ha-radio-option[aria-checked='true']::part(control) { background-color: var(--yorha-radio-on) !important; border-color: var(--yorha-radio-on) !important; }",
    "ha-radio-option[aria-checked='true']::part(checked-icon) { color: var(--yorha-radio-dot) !important; border-radius: 0px !important; }"
  ].join("\n");
  var RAD_SEL = 'style[data-yorha-theme="rad"]';

  // v84: selected TABS invert fully (user: the underline alone is not
  // enough). Probe diag84: header tabs are ha-tab[active] (no shadow
  // parts - plain light DOM); the weather group tabs are
  // ha-tab-group-tab[aria-selected=true] with part="base tab" inside
  // their shadow. Channel: outer selectors on the host + ::part for
  // the group tab; reuses the switch on-pair (--yorha-sw-*). The
  // native indicator bar is neutralized where reachable. Sidebar
  // selected and list-row selected keep their own canons.
  var TAB_CSS = [
    "ha-tab[active], ha-tab[aria-selected=\"true\"] { background-color: var(--yorha-sw-on-track) !important; color: var(--yorha-sw-on-thumb) !important; border-radius: 0px !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; }",
    "ha-tab[active] ha-svg-icon, ha-tab[active] ha-icon { color: var(--yorha-sw-on-thumb) !important; }",
    "ha-tab-group-tab[aria-selected=\"true\"], ha-tab-group-tab[active] { background-color: var(--yorha-sw-on-track) !important; color: var(--yorha-sw-on-thumb) !important; border-radius: 0px !important; }",
    "ha-tab-group-tab[aria-selected=\"true\"]::part(base), ha-tab-group-tab[active]::part(base) { background-color: var(--yorha-sw-on-track) !important; color: var(--yorha-sw-on-thumb) !important; border-radius: 0px !important; }",
    "ha-tab-group-tab::part(indicator), ha-tab-group-tab::part(selection-bar) { background-color: transparent !important; }",
    "wa-tab[aria-selected=\"true\"], wa-tab[active] { background-color: var(--yorha-sw-on-track) !important; color: var(--yorha-sw-on-thumb) !important; border-radius: 0px !important; }",
    "wa-tab[aria-selected=\"true\"]::part(base), wa-tab[active]::part(base) { background-color: var(--yorha-sw-on-track) !important; color: var(--yorha-sw-on-thumb) !important; border-radius: 0px !important; }"
  ].join("\n");
  var TAB_SEL = 'style[data-yorha-theme="tab"]';

  function syncRadios(root) {
    var list;
    try { list = root.querySelectorAll("ha-radio, wa-radio"); } catch (e) { return; }
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var checked = false;
      try {
        var input = el.shadowRoot ? el.shadowRoot.querySelector("input[type=radio]") : null;
        checked = !!(input && input.checked);
        if (!input) checked = !!el.checked;
      } catch (e2) { checked = false; }
      if (checked) el.classList.add("yorha-radio-on");
      else el.classList.remove("yorha-radio-on");
    }
  }

  // v70/v71/v72: the unified page grid rides the PANEL HOSTS (todo/
  // media/config/profile pages have no hui-root - the grid lived only
  // on lovelace). HA-PANEL-CONFIG/PROFILE have NO shadow root of their
  // own (probe diag71: panel.shadowRoot null) - :host is impossible
  // there, so the sheet uses OUTER selectors injected into EVERY root
  // (the panel element is a light-DOM child of some ancestor root).
  // ha-panel-home is excluded (hui-root paints its own grid).
  // v70/v71/v72/v73: the unified page grid rides the PANEL HOSTS via
  // OUTER selectors injected into EVERY root (the panel element is a
  // light-DOM child of an ancestor root; HA-PANEL-CONFIG/PROFILE have
  // no shadow of their own - probe diag71 - so :host is impossible,
  // and a BARE :host line would paint EVERY host incl. ha-card: that
  // v72 defect is why only the outer selector list remains).
  // ha-panel-home is excluded (hui-root paints its own grid).
  var GRIDPANEL_CSS = [
    "ha-panel-config, ha-panel-profile, ha-panel-todo, ha-panel-media-browser, ha-panel-settings, ha-panel-energy { background-color: var(--yorha-bg) !important; background-image: linear-gradient(90deg, var(--yorha-grid) 1px, transparent 0), linear-gradient(180deg, var(--yorha-grid) 1px, transparent 0) !important; background-size: 0.3rem 0.3rem !important; }",
    // v74: the ACTUAL render wrappers (probe diag74: the panel hosts on
    // media are display:inline (image not painted) and config/profile
    // render through ha-config-dashboard/ha-profile-dashboard - the
    // outer panel selector never reaches them). Grid onto: the media
    // browse host (flex box), the top-app-bar content adjust wrapper
    // (config dashboard), the profile container.
    ":host(ha-media-player-browse) { background-color: var(--yorha-bg) !important; background-image: linear-gradient(90deg, var(--yorha-grid) 1px, transparent 0), linear-gradient(180deg, var(--yorha-grid) 1px, transparent 0) !important; background-size: 0.3rem 0.3rem !important; }",
    "div[class*='top-app-bar-fixed-adjust'] { background-color: var(--yorha-bg) !important; background-image: linear-gradient(90deg, var(--yorha-grid) 1px, transparent 0), linear-gradient(180deg, var(--yorha-grid) 1px, transparent 0) !important; background-size: 0.3rem 0.3rem !important; }",
    ":host(ha-profile-dashboard) div.container, :host(ha-profile-dashboard) div.content { background-color: var(--yorha-bg) !important; background-image: linear-gradient(90deg, var(--yorha-grid) 1px, transparent 0), linear-gradient(180deg, var(--yorha-grid) 1px, transparent 0) !important; background-size: 0.3rem 0.3rem !important; }",
    // v77 (probe diag77: the profile bottom wrapper div.content lives
    // in the HASS-SUBPAGE shadow, one level below the profile root -
    // the profile-root rule never reached it; this line ships into
    // every hass-subpage root via the everywhere-tag)
    ":host(hass-subpage) div.content { background-color: var(--yorha-bg) !important; background-image: linear-gradient(90deg, var(--yorha-grid) 1px, transparent 0), linear-gradient(180deg, var(--yorha-grid) 1px, transparent 0) !important; background-size: 0.3rem 0.3rem !important; }"
  ].join("\n");
  var GRD_SEL = 'style[data-yorha-theme="grd"]';

  function syncSwitches(root) {
    var list;
    try { list = root.querySelectorAll("ha-switch"); } catch (e) { return; }
    for (var i = 0; i < list.length; i++) {
      var sw = list[i];
      var checked = false;
      try {
        var input = sw.shadowRoot ? sw.shadowRoot.querySelector("input[type=checkbox]") : null;
        checked = !!(input && input.checked);
      } catch (e2) { checked = false; }
      if (checked) sw.classList.add("yorha-sw-on");
      else sw.classList.remove("yorha-sw-on");
    }
  }

  // v63: ALL list rows OUTSIDE the sidebar go quiet (user concept:
  // the canon dark selected plate drowns the dark icon/text - e.g.
  // "Список покупок" todo row). Same rules as the panel NAV_ITEM_CSS
  // but global: rest flat, hover/auto-selected light tint, selected
  // sel-tint; text/icons stay dark (readable). Injected AFTER the btn
  // tag so the equal-specificity canon (BUTTON_CSS) loses the cascade.
  // Sidebar roots are excluded (inSidebar) - the canon selected plate
  // (dark + light text) survives there.
  var QUIET_CSS = [
    ":host(ha-list-item-button) div[part=base] { background-image: none !important; background-color: transparent !important; }",
    ":host(ha-list-item-button) div[part=base]::before, :host(ha-list-item-button) div[part=base]::after { display: none !important; }",
    ":host(ha-list-item-button:hover) div[part=base], :host(ha-list-item-button.yorha-auto-selected) div[part=base] { background-color: var(--yorha-tint) !important; }",
    ":host(ha-list-item-button.selected) div[part=base], :host(ha-list-item-button[aria-current=\"true\"]) div[part=base] { background-color: var(--yorha-sel-bg) !important; }"
  ].join("\n");
  var QUIET_SEL = 'style[data-yorha-theme="quiet"]';

  // v65: more-info weather inline SVGs (probe diag65: path.sun
  // rgb(253,217,60), cloud-back rgb(212,212,212), cloud-front
  // rgb(249,249,249) inside div.icon-image / div.forecast-image-ico -
  // every path in that root is an icon, no charts). Tag-scoped to
  // hosts containing MORE-INFO-WEATHER: all svg paths go stone.
  var WEATHER_CSS = [
    ".icon-image path, .forecast-image-icon path, svg path { fill: var(--yorha-nav-icon) !important; }"
  ].join("\n");
  var WTH_SEL = 'style[data-yorha-theme="weather"]';

  function inSidebar(el) {
    var node = el;
    for (var i = 0; i < 15 && node; i++) {
      if (node.tagName === "HA-SIDEBAR") return true;
      var p = node.parentElement;
      if (!p) {
        try { p = node.getRootNode().host || null; } catch (e) { p = null; }
      }
      node = p;
    }
    return false;
  }

  // Flat header sheet for hui-root and hass-tabs-subpage roots.
  // v13: the 1px bottom line is GONE (round-2 feedback) and button
  // stripes inside the header strips are suppressed - the Add/search
  // buttons sit directly in .toolbar, their hover stripes poked above
  // the 56px strip and read as the header "growing".
  var HEADER_CSS = [
    "div.header, .header, .toolbar {",
    "  background-color: var(--yorha-header-bg) !important;",
    "  color: var(--yorha-header-text) !important;",
    "  backdrop-filter: none !important;",
    "  -webkit-backdrop-filter: none !important;",
    "  box-shadow: none !important;",
    "  transition: none !important;",
    "}",
    // v20: widened - ha-icon-button pseudos and the div variants too
    "div.header ha-button::before, div.header ha-button::after,",
    ".header ha-button::before, .header ha-button::after,",
    ".toolbar ha-button::before, .toolbar ha-button::after,",
    "div.header ha-icon-button::before, div.header ha-icon-button::after,",
    ".header ha-icon-button::before, .header ha-icon-button::after,",
    ".toolbar ha-icon-button::before, .toolbar ha-icon-button::after { display: none !important; }",
    "ha-tabs, ha-tab { transition: color 0.2s linear, background-color 0.2s linear !important; }"
  ].join("\n");
  var HDR_SEL = 'style[data-yorha-theme="hdr"]';

  // v20: root-independent header stripe suppression. Injected into
  // EVERY visited root that has a ha-button / ha-icon-button inside a
  // .header/.toolbar container (no matter which component owns the
  // root) so the 2px hover stripes of header buttons stay dead even
  // where HEADER_CSS never arrives. Idempotent like the other tags;
  // removed with all [data-yorha-theme] styles on a foreign theme and
  // dropped again whenever the root stops matching the probe selector.
  var NOHDR_CSS = [
    ".header ha-button::before, .header ha-button::after,",
    ".toolbar ha-button::before, .toolbar ha-button::after,",
    "div.header ha-button::before, div.header ha-button::after,",
    "div.toolbar ha-button::before, div.toolbar ha-button::after,",
    ".header ha-icon-button::before, .header ha-icon-button::after,",
    ".toolbar ha-icon-button::before, .toolbar ha-icon-button::after,",
    "div.header ha-icon-button::before, div.header ha-icon-button::after,",
    "div.toolbar ha-icon-button::before, div.toolbar ha-icon-button::after {",
    "  display: none !important;",
    "}"
  ].join("\n");
  var NOHDR_SEL = 'style[data-yorha-theme="nohdr"]';
  var NOHDR_PROBE = ".header ha-button, .toolbar ha-button, .header ha-icon-button, .toolbar ha-icon-button, div.header ha-button, div.toolbar ha-button, div.header ha-icon-button, div.toolbar ha-icon-button";

  // Canon tooltip plate, v19 (auditor plan A71): the bubble is the
  // ONLY painted layer; everything around it is neutralized. Shadow
  // anatomy (probe facts): ha-tooltip root hosts a nested wa-popup
  // whose own shadow carries div[part=popup] (carrier), div[part=body]
  // (bubble) and div[part=arrow]; the v18 carrier paint left a layer
  // bridging the gap between the header and the bubble.
  var TOOLTIP_CSS = [
    // the tooltip host itself: no chrome of its own
    ":host, :host::before, :host::after {",
    "  border: transparent !important;",
    "  outline: 0px !important;",
    "  background: transparent !important;",
    "  box-shadow: none !important;",
    "  filter: none !important;",
    "}",
    // everything except the bubble: carriers, anchors, bridges,
    // arrows and their pseudos - never painted, never outlined
    "div, span, [part=base], [part=tooltip], [part=popup], [part=anchor], [part=arrow],",
    ".popup, .tooltip, .anchor, .trigger, .arrow, .popup-hover-bridge, [part=hover-bridge],",
    "div::before, div::after, span::before, span::after,",
    "wa-popup::part(base), wa-popup::part(tooltip), wa-popup::part(popup),",
    "wa-popup::part(arrow), wa-popup::part(anchor), wa-popup::part(hover-bridge) {",
    "  content: none !important;",
    "  background: transparent !important;",
    "  box-shadow: none !important;",
    "  filter: none !important;",
    "  outline: 0px !important;",
    "  border-color: transparent !important;",
    "}",
    // wa-popup arrow tail: zero size, zero color; v24: --distance 4px
    // keeps a 4px bubble-to-anchor space if the component positions
    // through the var instead of the attribute
    "wa-popup { --arrow-size: 0px !important; --arrow-color: transparent !important; --distance: 4px !important; }",
    // v21: no open animation - prevents compositor ghost layer at
    // fractional zoom (stuck dark strip under the header after the
    // tooltip opened and closed)
    "[part=popup], [part=body], .popup, .body, wa-popup::part(popup), wa-popup::part(body) {",
    "  transition: none !important;",
    "  animation: none !important;",
    "}",
    // the bubble itself: the only painted plate (+ audit keep-list)
    "[part=body], .body, wa-popup::part(body), .surface, [part=surface], #tooltip {",
    "  background-color: var(--yorha-tooltip-bg) !important;",
    "  background-image: none !important;",
    "  color: var(--yorha-tooltip-text) !important;",
    "  border: 0px !important;",
    "  border-radius: 0px !important;",
    "  box-shadow: none !important;",
    "  filter: none !important;",
    "  backdrop-filter: none !important;",
    "  -webkit-backdrop-filter: none !important;",
    "}"
  ].join("\n");
  var TIP_SEL = 'style[data-yorha-theme="tip"]';

  // v18: ha-dropdown menu scroller headroom. The canon block spread
  // shifts the rows below the hovered one +6px (transform) and the
  // hover stripes overshoot up to 7px; the native div[part=menu]
  // padding of 4px let the last row poke 2px past the scroll bottom
  // and summon a scrollbar on hover (probe: sH 170 > cH 168; with
  // 10px padding 180/180, no bar).
  var MENU_CSS = [
    "div[part=menu] { padding-top: 10px !important; padding-bottom: 10px !important; }"
  ].join("\n");
  var MENU_SEL = 'style[data-yorha-theme="menu"]';

  // v25: settings navigation (ha-config-navigation-list) de-canon.
  // Appended AFTER BUTTON_CSS inside the same btn style tag of every
  // ha-list-item-button hosted under HA-CONFIG-NAVIGATION-LIST. Probe
  // facts (diag_nav25): the canon paint on these rows lives on the
  // inner div[part=base] (gradient plate + ::before/::after stripes,
  // hover swaps background-position to -100% 0%). Same-tree, same
  // specificity, later position: these rules win the cascade.
  var NAV_ITEM_CSS = [
    // kill the gradient plate and its hover swap (image gone = the
    // -100% background-position slide has nothing to move)
    ":host(ha-list-item-button) div[part=base] { background-image: none !important; background-color: transparent !important; transition: background-color 0.15s linear, color 0.15s linear !important; }",
    // hover (and selected marker): light tint plate only
    ":host(ha-list-item-button:hover) div[part=base], :host(ha-list-item-button.selected) div[part=base], :host(ha-list-item-button.yorha-auto-selected) div[part=base] { background-color: var(--yorha-tint) !important; }",
    // stripes dead: none of the v16 hover rules re-set display, so
    // display none + content none wins over "block"/"" !
    ":host(ha-list-item-button) div[part=base]::before, :host(ha-list-item-button) div[part=base]::after { display: none !important; content: none !important; }"
  ].join("\n");
  var NAVL_SEL = 'style[data-yorha-theme="navlist"]';
  // v25: injected into the HA-CONFIG-NAVIGATION-LIST shadow root.
  // The icon plates are LIGHT-DOM children of this root (slot=start
  // into the items) with INLINE background-color per item - the
  // transparent + var(--yorha-nav-icon) pair is author !important and
  // beats the inline color channel.
  var NAV_LIST_CSS = [
    "ha-svg-icon.icon-background { background-color: transparent !important; border-radius: 0px !important; color: var(--yorha-nav-icon) !important; }"
  ].join("\n");

  // v26: generalized colored-icon kill switch for the config and
  // media panels. Injected into every shadow root under those panels
  // (same pattern as NOHDR v20). Channel facts in the header comment.
  var ICON_CSS = [
    // cloud features: the inline --feature-tint custom property is
    // overridden by this author !important rule; their own
    // color: var(--feature-tint) + color-mix 15% plate resolve to
    // the theme stone, force color keeps the glyph on stone even if
    // their rule chain changes
    ".icon-tile { --feature-tint: var(--yorha-nav-icon) !important; color: var(--yorha-nav-icon) !important; }",
    // assistants cloud-discover plate: purple glyph + lilac circle
    ".round-icon { color: var(--yorha-nav-icon) !important; background-color: transparent !important; }",
    // media browser folder tiles: v26-v47 toned the brand bitmaps
    // (multiply + stone plate); v48 masked a generic folder glyph -
    // WRONG per user correction; v49: the NATIVE source logo is kept
    // as a MASK painted with the theme stone (clean glyph, no plate
    // square) - applied by the JS pass (maskBrandTiles) which keeps
    // the original url in data-yorha-orig-bg and restores it when the
    // theme goes off. This CSS only neutralizes blend/filter.
    ".image.brand { background-blend-mode: normal !important; filter: none !important; }",
    // v85(B): global radius cleanup - targeted (probe diag85): list-row
    // bases (4px), media tiles (.image 4/4/0/0), dashboard sections
    // (16px). PRESERVED round: user-badge initials (avatar), ha-tile-icon
    // containers (design circles), slider thumbs, radio dots.
    ":host(ha-list-item-base) div[part=base] { border-radius: 0px !important; }",
    ".image { border-radius: 0px !important; }",
    // v30: quiet-row glyphs. The slot=start icons / slot=end chevrons
    // are children of the item HOST living in the PANEL root light
    // DOM (probe diag29b: getRootNode() = the panel shadow root), so
    // the descendant selector here - in the panel roots - is the only
    // channel that reaches them.
    "ha-list-item-button ha-svg-icon, ha-list-item-button ha-icon, ha-list-item-button ha-icon-next { color: var(--yorha-nav-icon) !important; }",
    // v55: size classes for the inserted brand glyphs (CSS !important
    // channel - survives Lit re-renders that drop inline styles; the
    // user saw the native 24px after a re-render) + tile centering.
    "[data-yorha-icon] .yorha-i70, .yorha-i70 { width: 70px !important; height: 70px !important; }",
    "[data-yorha-icon] .yorha-i56, .yorha-i56 { width: 56px !important; height: 56px !important; }",
    "[data-yorha-icon] .yorha-i24, .yorha-i24 { width: 24px !important; height: 24px !important; }",
    // v58: kill the bitmap SYNCHRONOUSLY (attachShadow hook injects
    // this sheet before paint) - no colored flash while the JS glyph
    // pass catches up; the JS pass keeps the bitmap url in
    // data-yorha-orig-bg for the foreign-theme restore.
    ".image.brand { background-image: none !important; display: flex !important; align-items: center !important; justify-content: center !important; }",
    // v56: list mode - center the 56px cell content (.graphic sits in
    // the list row [part=start]; the block hugged the top-left before)
    "div.graphic, [part=start] { display: flex !important; align-items: center !important; justify-content: center !important; }",
    // v31 A: the /config/info icon plates use the same INLINE
    // background-color channel as the dashboard nav but live in other
    // panel roots - same fix as NAV_LIST_CSS, now for every panel root
    "ha-svg-icon.icon-background { background-color: transparent !important; border-radius: 0px !important; color: var(--yorha-nav-icon) !important; }",
    // v32 F: assistant brand logos are <img class="logo"> BITMAPS
    // (probe diag32f: /api/brands/integration/*.png - colored). An img
    // has no background channel, so grayscale + multiply tone the
    // bitmap into a strictly monochrome silhouette on the card
    // surface (white pixels dissolve into the plate).
    "img.logo { filter: grayscale(1) !important; mix-blend-mode: multiply !important; }"
  ].join("\n");
  var ICON_SEL = 'style[data-yorha-theme="icon"]';

  // v31 A: the Home Assistant logo paints its paths with fill
  // ATTRIBUTES (#18BCF2 / #F2F4F9, probe diag31b) inside its own
  // shadow root - recolor to the inherited host color.
  var LOGO_CSS = [
    "path { fill: currentColor !important; }"
  ].join("\n");
  var LOGO_SEL = 'style[data-yorha-theme="logo"]';

  // v31 C: global input field canon (BUTTON_CSS pattern - injected
  // into EVERY visited root). Probe diag31b (/profile/security,
  // /config/mqtt): fields are wa-input; the themed fill already
  // arrives (--wa-form-control-background-color) but hover/focus turn
  // white via --wa-color-brand-fill-* #f4f3ee, lines are #e6e6e6,
  // the focus ring is "solid 2px #989898", radii are 12px. The host
  // rules re-point the wa tokens at the yorha-field-* theme vars
  // (custom properties set on the host element itself always beat the
  // inherited wa defaults); the inner rules pin the wrapper, the
  // input text, the caret and the selection. div[part=base] is NOT
  // matched globally - that selector belongs to the quiet rows.
  var INPUT_CSS = [
    "wa-input, ha-input, ha-textfield {",
    "  --wa-form-control-background-color: var(--yorha-field-bg) !important;",
    "  --wa-color-surface-default: var(--yorha-field-bg) !important;",
    "  --wa-color-surface-raised: var(--yorha-field-bg) !important;",
    "  --wa-color-brand-fill-normal: var(--yorha-field-bg) !important;",
    // v36: the hover/press fill channel goes LIGHT TRANSLUCENT WHITE
    // (the field LIGHTENS - user correction of v35 which darkened:
    // rest stays the beige plate via the direct wrapper rule).
    "  --wa-color-brand-fill-quiet: var(--yorha-field-hover) !important;",
    "  --wa-color-brand-fill-loud: var(--yorha-field-hover) !important;",
    "  --wa-color-surface-border: var(--yorha-field-line) !important;",
    "  --wa-form-control-border-color: var(--yorha-field-line) !important;",
    "  --wa-color-brand-border-quiet: var(--yorha-field-line) !important;",
    "  --wa-color-brand-border-normal: var(--yorha-field-line) !important;",
    "  --wa-color-brand-border-loud: var(--yorha-field-line-focus) !important;",
    "  --wa-focus-ring-color: var(--yorha-field-line-focus) !important;",
    "  --wa-focus-ring: none !important;",
    "  --wa-form-control-border-radius: 0px !important;",
    "  --wa-border-radius-l: 0px !important;",
    "  --wa-border-radius-m: 0px !important;",
    "  --wa-form-control-value-color: var(--yorha-field-text) !important;",
    "  --wa-form-control-placeholder-color: var(--yorha-field-text) !important;",
    "  --wa-color-text-normal: var(--yorha-field-text) !important;",
    "  --wa-color-text-quiet: var(--yorha-field-text) !important;",
    "}",
    "[part=\"base input-wrapper\"], .text-field { background-color: var(--yorha-field-bg) !important; border-radius: 0px !important; border-color: var(--yorha-field-line) !important; }",
    // v36: hover/focus fill = light translucent WHITE (the field
    // lightens at rest plate); the focus LINE keeps the dark stone via
    // the rule below.
    "[part=\"base input-wrapper\"]:hover, .text-field:hover,",
    "[part=\"base input-wrapper\"]:focus-within, .text-field:focus-within { background-color: var(--yorha-field-hover) !important; }",
    "[part=\"base input-wrapper\"]:focus-within { border-bottom-color: var(--yorha-field-line-focus) !important; }",
    // v44: the ripple internals (hover plate + surface) keep the native
    // "4px 4px 0px 0px" top rounding - pin them flat (this sheet is
    // injected into the ha-ripple shadow too).
    ":host(ha-ripple) .hover, :host(ha-ripple) .surface { border-radius: 0px !important; }",
    "input, textarea { color: var(--yorha-field-text) !important; caret-color: var(--yorha-field-line-focus) !important; background-color: transparent !important; }",
    "input::selection, textarea::selection { background-color: var(--yorha-field-line-focus) !important; color: var(--yorha-sel-text) !important; }",
    // v37/v38: the CLOSED select field (ha-picker-field) must hover
    // LIGHT like the rest of the field. The wa fill tokens are
    // repointed on the picker host (below); the trigger item paint
    // goes through the --yor-list-hover channel consumed by the
    // BUTTON_CSS canon - PICKER_CSS (tag-scoped to HA-PICKER-FIELD
    // roots, where the trigger item is a light-DOM child) sets the
    // light pair; the open list under ha-list-selectable-virtualized
    // has no such root, keeps the dark fallback.
    "ha-picker-field {",
    "  --wa-form-control-background-color: var(--yorha-field-bg) !important;",
    "  --wa-color-brand-fill-normal: var(--yorha-field-bg) !important;",
    "  --wa-color-brand-fill-quiet: var(--yorha-field-hover) !important;",
    "  --wa-color-brand-fill-loud: var(--yorha-field-hover) !important;",
    "}"
  ].join("\n");
  var INPUT_SEL = 'style[data-yorha-theme="input"]';

  // v31 D: /history + /logbook empty placeholders (div.description
  // in the ha-sources-picker shadow) paint a HARDCODED
  // rgb(243,243,243) plate with 12px radius (probe diag31b: our
  // surface vars are already correct on the host). Tag-scoped sheet.
  var SRC_CSS = [
    "div.description { background-color: var(--card-background-color) !important; color: var(--secondary-text-color) !important; border-radius: 0px !important; }"
  ].join("\n");
  var SRC_SEL = 'style[data-yorha-theme="src"]';

  // v32 D: hui-home-summary-card (overview + area dashboards) carries
  // per-tile semantic colors as --tile-color / --tile-icon-color
  // custom properties (probe diag32c: amber #ffc107 on the alert tile;
  // the tile icon AND the banner hover plate inside ha-ripple both
  // resolve them). Tag-scoped sheet: tile icons go stone, the
  // tile-container / ripple plates go quiet tint (the unavailable
  // banner reads as a quiet plate with a dark glyph). Lovelace
  // hui-tile-card tiles are outside this root - untouched.
  var SUMMARY_CSS = [
    "ha-tile-icon, ha-tile-badge { --tile-icon-color: var(--yorha-nav-icon) !important; --tile-color: var(--yorha-nav-icon) !important; }",
    "ha-tile-container, ha-ripple { --tile-color: var(--yorha-tint) !important; }"
  ].join("\n");
  var SUM_SEL = 'style[data-yorha-theme="sum"]';

  // v33: lovelace weather tile plate. Probe diag33: the 405x56 plate
  // div.hover (inside the ha-ripple shadow of a hui-tile-card
  // ha-tile-container) paints var(--tile-color), which an INLINE style
  // on the ha-card resolves to --state-weather-snowy-color #c0e0ff
  // (blue). An outer author !important custom property on the ha-card
  // (light DOM child of the hui-tile-card root) beats the inline
  // non-important declaration, so the plate goes quiet tint. The tile
  // ICONS are NOT touched: their channel is the state palette
  // (state-icon-color family), not --tile-color (the area page scan
  // found zero colored tile icons before this fix).
  var TILE_CSS = [
    "ha-card { --tile-color: var(--yorha-tint) !important; }",
    // the weather tile ICON shares the --tile-color channel (probe v33:
    // after the plate fix the glyph went tint-transparent); ha-tile-icon
    // consumes --tile-icon-color with a --tile-color fallback, so the
    // glyph gets a solid theme paint back (state-icon-color = stone).
    "ha-tile-icon { --tile-icon-color: var(--state-icon-color) !important; }"
  ].join("\n");
  var TILE_SEL = 'style[data-yorha-theme="tile"]';

  // v38: closed select field trigger (ha-picker-field root only - the
  // trigger ha-combo-box-item is a light-DOM child of THIS root, so
  // plain selectors reach it and custom properties inherit into its
  // shadow where the BUTTON_CSS canon consumes them). Sets the LIGHT
  // hover pair; everywhere else the canon falls back to the dark
  // plate. The ripple hover plate (div.hover in the ha-ripple shadow)
  // paints var(--primary-text-color) natively (probe diag37: #3F3D36
  // solid) - repointed locally on the ripple host. The arrow icon
  // goes stone.
  var PICKER_CSS = [
    // v41/v43: the trigger item carries the ONE light hover layer
    // (--yor-list-hover, consumed by the BUTTON_CSS canon in the item
    // host AND its inner div[part=base]) - a single
    // rgba(255,255,255,0.30) plate over the whole trigger area; no
    // second layer anywhere (the v39 .field:hover rule never painted:
    // .field and the item are siblings, and the :host(:hover) form
    // did not render either - probe pixel v41/v42).
    // v44: (a) every field layer goes radius 0 - the native
    // "4px 4px 0px 0px" top rounding (probe: .field, ha-ripple,
    // ripple .surface) is killed on the layers reachable from this
    // root; the ripple internals are pinned from INPUT_CSS
    // (:host(ha-ripple) rules live in every root incl. the ripple
    // shadow). (b) the inner div[part=base] is transparent rest and
    // hover (--yor-list-hover-base channel, consumed by the canon in
    // the item shadow); the light stays on the item host.
    "ha-combo-box-item, ha-list-item-option { --yor-list-hover: var(--yorha-field-hover) !important; --yor-list-hover-base: var(--yorha-field-hover) !important; --yor-list-hover-text: var(--yorha-field-text) !important; background-color: transparent !important; background-image: none !important; border-radius: 0px !important; }",
    ".field, ha-ripple, .trigger { border-radius: 0px !important; }",
    // v40: the ripple hover plate (.hover in the ha-ripple shadow)
    // appears dark on hover in some contexts (profile card). Same
    // mechanism as the summary tiles (probe diag33: .hover paints
    // var(--tile-color)): repoint it on the ripple host.
    "ha-ripple { --tile-color: var(--yorha-field-hover) !important; }",
    "ha-svg-icon { color: var(--yorha-nav-icon) !important; }"
  ].join("\n");
  var PKR_SEL = 'style[data-yorha-theme="pkr"]';

  // v46: the OPEN picker list (ha-list-selectable-virtualized root - the
  // popup items are its light-DOM children). The v38 canon paints their
  // hover with the dark btn-b fallback (probe: hostBg rgb(87,84,74),
  // hostColor rgb(180,175,154)); the user wants the SAME light fill as
  // the closed field. Channel: the canon already consumes
  // --yor-list-hover(-base/-text) - this sheet sets the light trio on
  // the items; rest and SELECTED states are untouched (separate rules).
  // v46/v47: the OPEN picker lists hover LIGHT (same field tint).
  // Roots: HA-LIST-SELECTABLE-VIRTUALIZED (profile/config pickers) and
  // HA-PICKER-COMBO-BOX (the media browser bottom player picker - probe
  // diag48: items ha-list-item-option, selected/aria-selected markers,
  // hover was the dark v38 canon, selected already the v32 tint canon).
  // The v38 canon in BUTTON_CSS consumes the --yor-list-hover channel;
  // this sheet sets the light trio on the items. Rest and SELECTED
  // states are untouched (separate canon rules); ha-dropdown-item
  // (kebab menus) keeps the dark canon.
  var LIST_CSS = [
    "ha-combo-box-item, ha-list-item-option { --yor-list-hover: var(--yorha-field-hover) !important; --yor-list-hover-base: var(--yorha-field-hover) !important; --yor-list-hover-text: var(--yorha-field-text) !important; }"
  ].join("\n");
  var LST_SEL = 'style[data-yorha-theme="lst"]';

  function inPanel(el) {
    var node = el;
    for (var i = 0; i < 15 && node; i++) {
      // v32 E: HA-PANEL-PROFILE added - the /profile/dashboard rows
      // (ha-list-item-button inside ha-config-navigation-list under
      // ha-profile-dashboard) get the same quiet-row treatment as
      // /config (probe diag32e).
      if (node.tagName === "HA-PANEL-CONFIG" || node.tagName === "HA-PANEL-MEDIA-BROWSER" || node.tagName === "HA-PANEL-PROFILE") return true;
      var p = node.parentElement;
      if (!p) {
        try { p = node.getRootNode().host || null; } catch (e) { p = null; }
      }
      node = p;
    }
    return false;
  }

  // v49/v50/v51: brand tiles. v49 masked the native bitmap full-size
  // (contain) - user saw a "picture"; v50 compacted the mask to 48px -
  // pixel verdict FAILED (center zone: colored sat 27-54%, solid stone
  // glyph 0%: the semi-transparent bitmaps do not read as clean icons).
  // v51 (FIRST plan, per the user rule): vector mdi icons by content
  // domain, etalon 48px, centered; the original bitmap is kept in
  // data-yorha-orig-bg and restored when the theme goes off.
  var BRAND_ICONS = {
    image_upload: "folder-download",
    image: "folder-image",
    camera: "camera",
    tts: "speaker-message",
    radio_browser: "radio-tower",
    ai_task: "folder-star",
    media_source: "folder-file",
    music: "folder-music"
  };
  function brandIconFor(url) {
    var m = url.match(/api\/brands\/integration\/([a-z0-9_]+)\//i);
    var domain = m ? m[1].toLowerCase() : "";
    return "mdi:" + (BRAND_ICONS[domain] || "folder");
  }
  function iconBrandTiles(root) {
    var list;
    try { list = root.querySelectorAll(".image.brand"); } catch (e) { return; }
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (!el.dataset) continue;
      if (el.dataset.yorhaIcon === "1") {
        // fallback pass: if the mdi name did not resolve (no rendered
        // path inside), swap to the generic folder glyph
        var prev = el.querySelector("ha-icon[data-yorha-brand]");
        if (prev) {
          var svg = prev.shadowRoot ? prev.shadowRoot.querySelector("ha-svg-icon") : null;
          var path = svg && svg.shadowRoot ? svg.shadowRoot.querySelector("path") : null;
          if (!path || !path.getAttribute("d")) prev.setAttribute("icon", "mdi:folder");
        }
        // v55 self-heal: the virtualizer/Lit re-render can drop the
        // inline size (user saw the native 24px) - verify the COMPUTED
        // size against the expected class and re-pin both channels
        if (prev) {
          var want = el.dataset.yorhaSize || "24";
          var pc = window.getComputedStyle(prev);
          if (pc.width !== want + "px" || pc.height !== want + "px") {
            prev.className = want === "70" ? "yorha-i70" : "yorha-i24";
            prev.style.width = want + "px";
            prev.style.height = want + "px";
            prev.style.margin = "auto";
          }
          // v56: re-pin the inner chain every pass (cheap, survives
          // inner re-renders that drop the descendant inline styles)
          try {
            var inner2 = prev.shadowRoot ? prev.shadowRoot.querySelector("ha-svg-icon") : null;
            if (inner2) {
              inner2.style.width = "100%";
              inner2.style.height = "100%";
              inner2.style.display = "block";
              var svg2 = inner2.shadowRoot ? inner2.shadowRoot.querySelector("svg") : null;
              if (svg2) { svg2.style.width = "100%"; svg2.style.height = "100%"; svg2.style.display = "block"; }
            }
          } catch (e6) { /* never break the page */ }
        }
        continue;
      }
      var img = null;
      // v59: the ICON_CSS "background-image: none !important" flash-kill
      // hides the bitmap from getComputedStyle - read the INLINE style
      // first (the native tile sets it inline), computed as fallback.
      if (el.style && el.style.backgroundImage && el.style.backgroundImage.indexOf("url(") !== -1) {
        img = el.style.backgroundImage;
      } else {
        try { img = window.getComputedStyle(el).backgroundImage; } catch (e2) { img = null; }
      }
      if (!img || img === "none" || img.indexOf("url(") === -1) continue;
      // v60: size by context (user DOM report: GRID 70px full-block,
      // LIST 24px glyph centered in the 56px cell - like the native
      // slot; the 56px full-block stretch was rejected). The walk
      // crosses shadow boundaries via getRootNode().host.
      var size = "24px";
      var anc = el.parentElement;
      if (!anc) { try { anc = el.getRootNode().host || null; } catch (e3) { anc = null; } }
      for (var k = 0; k < 8 && anc; k++) {
        if (anc.classList && anc.classList.contains("thumbnail")) { size = "70px"; break; }
        var next = anc.parentElement;
        if (!next) { try { next = anc.getRootNode().host || null; } catch (e4) { next = null; } }
        anc = next;
      }
      el.dataset.yorhaOrigBg = img;
      el.dataset.yorhaSize = size === "70px" ? "70" : "24";
      el.style.backgroundImage = "none";
      el.style.backgroundColor = "transparent";
      el.style.color = "var(--yorha-nav-icon)";
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";
      // ha-icon (NOT bare ha-svg-icon): on HA 2026.11 the bare svg host
      // does not resolve the icon= attribute when created dynamically
      // (probe diag52: native icons render with nested paths, our
      // icon=-attributed one stayed path-empty) - ha-icon wraps the
      // resolver itself. Size rides BOTH the class (CSS !important -
      // survives inline drops) and the inline style (double pin).
      var ic = document.createElement("ha-icon");
      ic.setAttribute("icon", brandIconFor(img));
      ic.setAttribute("data-yorha-brand", "1");
      ic.className = el.dataset.yorhaSize === "70" ? "yorha-i70" : "yorha-i24";
      ic.style.display = "block";
      ic.style.width = size;
      ic.style.height = size;
      ic.style.margin = "auto";
      el.appendChild(ic);
      // v56/v57: stretch the INNER chain (ha-icon > shadow > ha-svg-icon
      // > shadow > svg): the native svg-icon keeps its own 24px box in
      // the top-left otherwise (user DOM report). The immediate pin can
      // be wiped by the first Lit render of the ha-icon shadow - pin
      // again on the NEXT frame; the self-heal pass re-pins on every
      // walk (list mode moves nodes and re-renders them).
      var pinInner = function (host) {
        try {
          var inner = host.shadowRoot ? host.shadowRoot.querySelector("ha-svg-icon") : null;
          if (inner) {
            inner.style.width = "100%";
            inner.style.height = "100%";
            inner.style.display = "block";
            var svgEl = inner.shadowRoot ? inner.shadowRoot.querySelector("svg") : null;
            if (svgEl) { svgEl.style.width = "100%"; svgEl.style.height = "100%"; svgEl.style.display = "block"; }
          }
        } catch (e5) { /* never break the page */ }
      };
      pinInner(ic);
      if (window.requestAnimationFrame) window.requestAnimationFrame(function () { pinInner(ic); });
      el.dataset.yorhaIcon = "1";
    }
  }

  function uniconBrandTiles(root) {
    var list;
    try { list = root.querySelectorAll(".image.brand"); } catch (e) { return; }
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (!el.dataset || el.dataset.yorhaIcon !== "1") continue;
      var ic = el.querySelector("ha-icon[data-yorha-brand]");
      if (ic && ic.parentNode) ic.parentNode.removeChild(ic);
      el.style.backgroundImage = el.dataset.yorhaOrigBg || "";
      el.style.backgroundColor = "";
      el.style.color = "";
      el.style.display = "";
      el.style.alignItems = "";
      el.style.justifyContent = "";
      delete el.dataset.yorhaIcon;
      delete el.dataset.yorhaOrigBg;
      delete el.dataset.yorhaSize;
    }
  }


  // Canon toast plates. Probe facts (live hass-notification event):
  // ha-toast shadow renders div.toast (surface, native bg rgb(32,32,32),
  // radius 4px) -> div.text -> span.message, plus a slotted actions area
  // with ha-button (already canon via BUTTON_CSS in the same root).
  // Reuses the tooltip plate vars: dark plate + light text in light mode.
  var TOAST_CSS = [
    "div.toast {",
    "  background-color: var(--yorha-tooltip-bg) !important;",
    "  color: var(--yorha-tooltip-text) !important;",
    "  border-radius: 0px !important;",
    "  box-shadow: none !important;",
    "  font-family: \"Manrope\", sans-serif !important;",
    "}",
    ".text, .message { color: inherit !important; font-family: \"Manrope\", sans-serif !important; }",
    // v16 (round-2 addendum): toast icons must contrast with the plate.
    // Probe facts: the actions/slot area inherits a native white
    // (rgb(255,255,255)) and light-mode icons painting --primary-text-color
    // (#3F3D36) drown on the dark plate - force the tooltip text color on
    // both shadow icons and slotted ones.
    "div.toast ha-svg-icon, div.toast ha-icon, div.toast ha-state-icon,",
    "::slotted(ha-svg-icon), ::slotted(ha-icon), ::slotted(ha-state-icon) {",
    "  color: var(--yorha-tooltip-text) !important;",
    "}",
    // v32 C: toast action buttons are slotted ha-button elements whose
    // own shadow paints the canon rest plate (fill-a beige + #57544a
    // text) - invisible on the dark toast plate until hover. Custom
    // properties set on the slotted host inherit INTO its shadow, so
    // the canon vars are redirected here: flat rest (transparent fill,
    // no stripes), hover = light tint plate, text/icons = tooltip text
    // at all times.
    "::slotted(ha-button) {",
    "  color: var(--yorha-tooltip-text) !important;",
    "  --yorha-btn-fill-a: transparent !important;",
    "  --yorha-btn-a: transparent !important;",
    "  --yorha-btn-b: var(--yorha-toast-btn-tint) !important;",
    "  --yorha-btn-bar: transparent !important;",
    "  --yorha-btn-text: var(--yorha-tooltip-text) !important;",
    "  --yorha-btn-text-hover: var(--yorha-tooltip-text) !important;",
    "}",
    // v78 (user report, repeated): the toast action buttons must be
    // forced FLAT with the tooltip text pair - these rules sit in the
    // toast root with raised specificity so any page-level button
    // canon (incl. the v69 fill-vars) never bleeds through here.
    ":host(ha-toast) ha-button::part(base) { background-image: none !important; background-color: transparent !important; color: var(--yorha-tooltip-text) !important; }",
    ":host(ha-toast) ha-button { position: static !important; }",
    ":host(ha-toast) ha-button::before, :host(ha-toast) ha-button::after { display: none !important; }",
    ":host(ha-toast) ha-button:hover::part(base) { background-color: var(--yorha-toast-btn-tint, rgba(255,255,255,0.15)) !important; color: var(--yorha-tooltip-text) !important; }",
    ":host(ha-toast) ha-button ha-svg-icon, :host(ha-toast) ha-button ha-icon { color: var(--yorha-tooltip-text) !important; }",
    // v80 (user: the SECOND toast line drowns). Probe diag80: the
    // secondary line is span.assistive-message (light rgb(0,0,0) on
    // the stone plate, dark rgb(255,255,255) on the beige plate) -
    // the global secondary channel. Pin every toast text node to the
    // tooltip pair (buttons live in their own shadows - untouched).
    ":host(ha-toast) span, :host(ha-toast) div.text, :host(ha-toast) .title { color: var(--yorha-tooltip-text) !important; }"
  ].join("\n");
  var TST_SEL = 'style[data-yorha-theme="tst"]';

  // ---- theme state cache: read once per theme state ----
  // Key = --card-mod-theme + --yorha-bg: the name is mode-invariant but
  // the bg var flips between light and dark, so mode switches re-read.
  var active = false;
  var seenKey = "\x00";
  var STR = { sidebar: "", rootView: "", moreInfo: "", card: "" };

  function themeHost() {
    return document.querySelector("home-assistant") || document.documentElement;
  }

  function cssVar(host, name) {
    try {
      var v = window.getComputedStyle(host).getPropertyValue(name);
      return typeof v === "string" ? v.trim() : "";
    } catch (e) {
      return "";
    }
  }

  function refreshTheme() {
    var ha = themeHost();
    var key = cssVar(ha, "--card-mod-theme") + "|" + cssVar(ha, "--yorha-bg");
    if (key === seenKey) return;
    seenKey = key;
    active = key.indexOf(THEME_NAME) === 0;
    if (active) {
      STR.sidebar = cssVar(ha, "--card-mod-sidebar-yaml");
      STR.rootView = cssVar(ha, "--card-mod-root-yaml") + "\n" +
                     cssVar(ha, "--card-mod-view-yaml");
      STR.moreInfo = cssVar(ha, "--card-mod-more-info-yaml");
      STR.card = cssVar(ha, "--card-mod-card");
    } else {
      STR.sidebar = STR.rootView = STR.moreInfo = STR.card = "";
    }
  }

  function purgeRoot(root) {
    var list;
    try {
      list = root.querySelectorAll(PURGE_SEL);
    } catch (e) {
      return;
    }
    for (var i = 0; i < list.length; i++) {
      if (list[i].parentNode) list[i].parentNode.removeChild(list[i]);
    }
  }

  function setTag(root, sel, suffix, css, atEnd) {
    var style = null;
    try {
      style = root.querySelector(sel);
    } catch (e) {
      return;
    }
    if (css === "") {
      if (style && style.parentNode) style.parentNode.removeChild(style);
      return;
    }
    if (!style) {
      style = document.createElement("style");
      style.setAttribute("data-yorha-theme", suffix);
      if (atEnd) root.appendChild(style);
      else root.insertBefore(style, root.firstChild);
    }
    if (style.textContent !== css) style.textContent = css;
  }

  function injectHost(host, root) {
    var tag = host.tagName;
    var toastRootPending = null;
    var val = null;
    if (tag === "HA-SIDEBAR") {
      val = STR.sidebar;
    } else if (tag === "HUI-ROOT") {
      val = STR.rootView;
    } else if (tag === "HA-MORE-INFO-DIALOG" || tag === "HA-DIALOG") {
      val = STR.moreInfo;
    } else if (tag.indexOf("HUI-") === 0) {
      val = STR.card;
    }
    if (val !== null) setTag(root, STYLE_SEL, "1", val);
    if (tag === "HUI-ROOT" || tag === "HASS-TABS-SUBPAGE") {
      setTag(root, HDR_SEL, "hdr", HEADER_CSS);
    }
    if (tag === "HA-LIST-NAV") {
      setTag(root, NAVPAD_SEL, "navpad", NAVPAD_CSS);
    }
    // v20: any root that hosts header buttons gets the stripe
    // suppression, regardless of which component owns the root
    var hasHdr = false;
    try {
      hasHdr = !!root.querySelector(NOHDR_PROBE);
    } catch (e) { /* leave as is */ }
    setTag(root, NOHDR_SEL, "nohdr", hasHdr ? NOHDR_CSS : "");
    // v26: colored icons die under the config/media panels
    setTag(root, ICON_SEL, "icon", inPanel(host) ? ICON_CSS : "");
    // v51: brand tiles -> vector mdi glyph via JS pass (same panel
    // context as ICON_CSS)
    if (active && inPanel(host)) iconBrandTiles(root);
    if (tag.indexOf("TOOLTIP") !== -1) {
      setTag(root, TIP_SEL, "tip", TOOLTIP_CSS);
      // v24: 4px air between the bubble and its anchor (the v22 zero
      // killed the fractional-DPR ghost strip but glued the bubble to
      // the header button; 4 puts the bubble top exactly on the 56px
      // header edge - no gap for the raster to fill). Idempotent:
      // same value on every pass, no mutation storm (attribute value
      // is checked first).
      try {
        var pops = root.querySelectorAll("wa-popup");
        for (var j = 0; j < pops.length; j++) {
          if (pops[j].getAttribute("distance") !== "4") {
            pops[j].setAttribute("distance", "4");
          }
        }
      } catch (e) { /* never break the host page */ }
    }
    if (tag === "HA-DROPDOWN") {
      setTag(root, MENU_SEL, "menu", MENU_CSS);
    }
    if (tag === "HA-CONFIG-NAVIGATION-LIST") {
      setTag(root, NAVL_SEL, "navlist", NAV_LIST_CSS);
    }
    if (tag === "HA-LOGO-SVG") {
      setTag(root, LOGO_SEL, "logo", LOGO_CSS);
    }
    if (tag === "HA-SOURCES-PICKER") {
      setTag(root, SRC_SEL, "src", SRC_CSS);
    }
    if (tag === "HUI-HOME-SUMMARY-CARD") {
      setTag(root, SUM_SEL, "sum", SUMMARY_CSS);
    }
    if (tag === "HUI-TILE-CARD") {
      setTag(root, TILE_SEL, "tile", TILE_CSS);
    }
    if (tag.indexOf("MORE-INFO-WEATHER") !== -1) {
      setTag(root, WTH_SEL, "weather", WEATHER_CSS);
    }
    if (tag === "HA-PICKER-FIELD") {
      setTag(root, PKR_SEL, "pkr", PICKER_CSS);
    }
    if (tag === "HA-LIST-SELECTABLE-VIRTUALIZED" || tag === "HA-PICKER-COMBO-BOX") {
      setTag(root, LST_SEL, "lst", LIST_CSS);
    }
    if (tag === "HA-TOAST") {
      // v78: injected LAST (after the btn tag below) so the flat toast
      // button rules win the cascade at equal specificity; the btn tag
      // is appended atEnd too, order inside injectHost matters.
      toastRootPending = root;
    }
    // v25/v28: config+media panel rows get BUTTON_CSS + the quiet
    // appendix (context-gated by the panel climb: sidebar items,
    // dropdown rows and dialog lists never match it; the dashboard
    // navigation rows match it once - the old inNavList gate is gone)
    var btnCss = BUTTON_CSS;
    if (tag === "HA-LIST-ITEM-BUTTON" && inPanel(host)) {
      btnCss = BUTTON_CSS + "\n" + NAV_ITEM_CSS;
    }
    setTag(root, BTN_SEL, "btn", btnCss, true);
    if (toastRootPending === root) {
      setTag(root, TST_SEL, "tst", TOAST_CSS, true);
      toastRootPending = null;
    }
    // v66/v67: switches everywhere (BUTTON_CSS mechanics) + the JS
    // state pass (the checked input lives in the host shadow - no CSS
    // channel reaches it from outside)
    setTag(root, SW_SEL, "sw", SWITCH_CSS, true);
    if (active) syncSwitches(root);
    setTag(root, RAD_SEL, "rad", RADIO_CSS, true);
    if (active) syncRadios(root);
    setTag(root, TAB_SEL, "tab", TAB_CSS, true);
    // v72: unified panel grid - OUTER selectors need every root; the
    // :host line only matches where the panel HAS its own shadow
    setTag(root, GRD_SEL, "grd", GRIDPANEL_CSS, true);
    // v63: quiet rows outside the sidebar (after the btn tag - wins the
    // equal-specificity cascade against the canon plate)
    setTag(root, QUIET_SEL, "quiet", inSidebar(host) ? "" : QUIET_CSS, true);
    // v31 C: the field canon is global (fields live in dialogs of
    // every panel, not only under ha-panel-config)
    setTag(root, INPUT_SEL, "input", INPUT_CSS, true);
  }

  function walk(root) {
    // v61: arm this root with a mutation observer (idempotent flag)
    if (!root.__yorhaRootObs) {
      root.__yorhaRootObs = true;
      try {
        new MutationObserver(rootObserverCb).observe(root, { childList: true, subtree: true });
      } catch (e) { /* interval fallback still covers */ }
    }
    if (!active) {
      purgeRoot(root);
      // v51: foreign theme - restore the original brand bitmaps and
      // remove the inserted vector glyphs
      try { uniconBrandTiles(root); } catch (e) { /* never break the page */ }
    }
    var els;
    try {
      els = root.querySelectorAll("*");
    } catch (e) {
      return;
    }
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.tagName.indexOf("-") === -1) continue;
      if (el.shadowRoot) {
        if (active) injectHost(el, el.shadowRoot);
        walk(el.shadowRoot);
      }
    }
  }

  function syncAll() {
    watchHa();
    refreshTheme();
    walk(document);
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    var run = function () {
      queued = false;
      try { syncAll(); } catch (e) { /* ignore */ }
    };
    if (typeof window.queueMicrotask === "function") window.queueMicrotask(run);
    else window.Promise.resolve().then(run);
  }

  // v61: per-root mutation observers kill the navigation lag - new
  // tiles deep inside EXISTING shadow roots were invisible to the
  // document observer and waited for the 1s interval. Every visited
  // root (document included) gets a childList observer on a shared
  // 100ms debounce. Loop guard: our own insertions (style tags, brand
  // glyphs) are filtered out of the callback, so the walk never
  // triggers itself.
  var debounceTimer = null;
  function isOwnNode(n) {
    if (n.nodeType !== 1) return true; // text/comments - not ours but harmless
    if (n.tagName === "STYLE" && n.hasAttribute && n.hasAttribute("data-yorha-theme")) return true;
    if (n.hasAttribute && n.hasAttribute("data-yorha-brand")) return true;
    return false;
  }
  function scheduleDebounced() {
    if (debounceTimer) return;
    debounceTimer = window.setTimeout(function () {
      debounceTimer = null;
      window.__yorhaObsCount = (window.__yorhaObsCount || 0) + 1;
      try { syncAll(); } catch (e) { /* ignore */ }
    }, 100);
  }
  function rootObserverCb(mutations) {
    for (var i = 0; i < mutations.length; i++) {
      var added = mutations[i].addedNodes;
      for (var j = 0; j < added.length; j++) {
        if (!isOwnNode(added[j])) { scheduleDebounced(); return; }
      }
    }
  }

  try {
    var obs = new MutationObserver(schedule);
    obs.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) { /* interval fallback only */ }

  try {
    new MutationObserver(function () {
      seenKey = "\x00";
      schedule();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  } catch (e) { /* interval fallback only */ }

  // v15: the theme custom properties land on the home-assistant element,
  // not on documentElement - watch its style attribute directly so a
  // quiet DOM right after boot still re-checks the theme immediately.
  function watchHa() {
    var ha = document.querySelector("home-assistant");
    if (!ha || ha.__yorhaWatched) return;
    ha.__yorhaWatched = true;
    try {
      new MutationObserver(function () {
        seenKey = "\x00";
        schedule();
      }).observe(ha, { attributes: true, attributeFilter: ["style"] });
    } catch (e) { /* walker still covers everything */ }
  }

  try {
    var nativeAttach = Element.prototype.attachShadow;
    if (typeof nativeAttach === "function") {
      Element.prototype.attachShadow = function (init) {
        var root = nativeAttach.call(this, init);
        try {
          if (active && this.tagName && this.tagName.indexOf("-") !== -1) {
            injectHost(this, root);
          }
        } catch (e) { /* never break the host page */ }
        return root;
      };
    }
  } catch (e) { /* walker still covers everything */ }

  window.setInterval(function () {
    try { syncAll(); } catch (e) { /* ignore */ }
  }, 1000);

  schedule();
})();
