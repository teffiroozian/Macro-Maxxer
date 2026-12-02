// Showcase chrome only. Everything is sc- prefixed so it cannot affect specimens.
export const CSS = `
body:has([data-sc-root]) nav.native-bottom-nav:not([data-sc-root] nav), body:has([data-sc-root="gallery"]) > [data-cart-icon-dropdown] { display: none !important; }
body:has([data-sc-root="frame"]) nextjs-portal { display: none; }
[data-sc-root="gallery"] { --sc-bg:#e7e9ee; --sc-panel:#fff; --sc-ink:#16181d; --sc-mute:#5b6270; --sc-line:#d3d7df; --sc-stage:#f8fafc; font-family: ui-sans-serif, -apple-system, system-ui, sans-serif; background: var(--sc-bg); color: var(--sc-ink); min-height: 100vh; }
.dark [data-sc-root="gallery"] { --sc-bg:#0b0e14; --sc-panel:#14181f; --sc-ink:#eceff4; --sc-mute:#9aa3b2; --sc-line:#2a303b; --sc-stage:#020617; }
.sc-top { position: sticky; top: 0; z-index: 60; display: flex; align-items: center; gap: 12px; padding: calc(var(--safe-area-top) + 10px) 20px 10px; background: var(--sc-panel); border-bottom: 1px solid var(--sc-line); }
.sc-top h1 { font-size: 15px; font-weight: 650; white-space: nowrap; }
.sc-tag { font-size: 11px; color: var(--sc-mute); white-space: nowrap; }
.sc-btn { font-size: 13px; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--sc-line); background: transparent; color: inherit; cursor: pointer; white-space: nowrap; }
.sc-btn[aria-pressed="true"] { background: var(--sc-ink); color: var(--sc-panel); border-color: var(--sc-ink); }
.sc-btn:focus-visible, .sc-nav a:focus-visible { outline: 2px solid #5457e6; outline-offset: 2px; }
.sc-body { display: grid; grid-template-columns: 210px minmax(0,1fr); }
.sc-nav { position: sticky; top: calc(var(--safe-area-top) + 53px); align-self: start; max-height: calc(100vh - 53px); overflow-y: auto; padding: 18px 10px 40px 20px; display: flex; flex-direction: column; gap: 1px; }
.sc-nav a { font-size: 13px; padding: 6px 10px; border-radius: 7px; color: var(--sc-mute); display: flex; justify-content: space-between; gap: 8px; }
.sc-nav a:hover { background: var(--sc-panel); color: var(--sc-ink); }
.sc-nav b { font-weight: 500; font-variant-numeric: tabular-nums; opacity: .7; }
.sc-main { padding: 20px 24px 120px 8px; min-width: 0; }
.sc-sec { scroll-margin-top: calc(var(--safe-area-top) + 64px); margin-bottom: 44px; }
.sc-sec > h2 { font-size: 20px; font-weight: 650; letter-spacing: -.01em; }
.sc-lede { font-size: 14px; color: var(--sc-mute); max-width: 68ch; margin: 4px 0 14px; line-height: 1.5; }
.sc-sub { font-size: 13px; font-weight: 600; margin: 22px 0 10px; }
.sc-row { display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-start; }
.sc-spec { background: var(--sc-panel); border: 1px solid var(--sc-line); border-radius: 12px; overflow: hidden; max-width: 100%; }
.sc-cap { padding: 9px 12px 10px; border-bottom: 1px solid var(--sc-line); max-width: 420px; }
.sc-cap strong { font-size: 12.5px; font-weight: 600; display: block; }
.sc-cap span { font-size: 11.5px; color: var(--sc-mute); display: block; line-height: 1.4; }
.sc-meas { font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; color: var(--sc-mute); padding: 7px 12px; border-top: 1px solid var(--sc-line); line-height: 1.5; max-width: 420px; }
.sc-meas i { font-style: normal; color: #b42318; }
.dark .sc-meas i { color: #ff8a7a; }
.sc-scroll { overflow-x: auto; }
.sc-stage { position: relative; background: var(--sc-stage); padding: 18px; font-family: var(--sc-font); color: #0f172a; transform: translateZ(0); overflow: hidden; }
.sc-stage.flush { padding: 0; } .sc-stage.white { background: #fff; }
.dark .sc-stage.white { background: #fff; }
.sc-find { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 10px; margin: 0 0 16px; }
.sc-f { background: var(--sc-panel); border: 1px solid var(--sc-line); border-radius: 10px; padding: 12px 14px; }
.sc-f h3 { font-size: 13.5px; font-weight: 600; line-height: 1.35; margin-top: 5px; }
.sc-f p { font-size: 12.5px; line-height: 1.5; color: var(--sc-mute); margin-top: 4px; }
.sc-f code { font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; color: var(--sc-mute); overflow-wrap: anywhere; display: block; margin-top: 7px; line-height: 1.5; }
.sc-sev { font-size: 11px; font-weight: 600; display: inline-flex; gap: 7px; align-items: center; }
.sc-sev::before { content: ""; width: 8px; height: 8px; border-radius: 2px; background: currentColor; }
.sc-sev.inconsistent { color: #a15c07; } .sc-sev.redundant { color: #4146c9; } .sc-sev.a11y { color: #b42318; } .sc-sev.unused { color: #5b6270; }
.dark .sc-sev.inconsistent { color: #f0b35b; } .dark .sc-sev.redundant { color: #9da1ff; } .dark .sc-sev.a11y { color: #ff8a7a; } .dark .sc-sev.unused { color: #9aa3b2; }
.sc-table { width: 100%; border-collapse: collapse; background: var(--sc-panel); border: 1px solid var(--sc-line); border-radius: 10px; font-size: 13px; }
.sc-table th { text-align: left; font-weight: 600; font-size: 12px; color: var(--sc-mute); padding: 9px 14px; border-bottom: 1px solid var(--sc-line); }
.sc-table td { padding: 8px 14px; border-bottom: 1px solid var(--sc-line); vertical-align: top; } .sc-table tr:last-child td { border-bottom: 0; }
.sc-table td:nth-child(2) { font-variant-numeric: tabular-nums; font-weight: 600; } .sc-table td:last-child { color: var(--sc-mute); }
.sc-table a { text-decoration: underline; text-underline-offset: 3px; }
.sc-phone { position: relative; overflow: hidden; background: #fff; }
.sc-phone iframe { border: 0; display: block; transform-origin: 0 0; background: #fff; }
.sc-toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 300; background: #16181d; color: #fff; font-size: 13px; padding: 10px 16px; border-radius: 10px; max-width: min(92vw, 520px); }
.sc-foot { display: flex; justify-content: flex-end; padding: 7px 12px; border-top: 1px solid var(--sc-line); }
@media (max-width: 820px) {
  .sc-body { grid-template-columns: minmax(0,1fr); }
  .sc-nav { position: sticky; top: calc(var(--safe-area-top) + 53px); z-index: 50; flex-direction: row; overflow-x: auto; padding: 8px 14px; background: var(--sc-panel); border-bottom: 1px solid var(--sc-line); }
  .sc-nav a { white-space: nowrap; } .sc-main { padding: 18px 12px 100px; } .sc-hide-s { display: none; }
  .sc-sec { scroll-margin-top: calc(var(--safe-area-top) + 110px); }
}
`;
