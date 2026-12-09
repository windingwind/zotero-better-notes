import { getFileContent } from "../../utils/str";

/**
 * Run a bundled script inside the note-editor iframe.
 *
 * Since Zotero 10.0.10 the editor page has a CSP (`script-src 'self' ...`)
 * that blocks inline `<script>` elements and `eval`. The subscript loader
 * runs privileged and is not subject to the page CSP; given the iframe
 * window as target, it compiles the script in the page's own realm, so the
 * script sees the same globals an inline `<script>` would.
 */
export function loadScriptIntoEditor(win: Window, url: string) {
  Services.scriptloader.loadSubScriptWithOptions(url, {
    target: win,
    // Plugin reloads in development must not run a stale cached copy.
    ignoreCache: true,
  });
}

export async function injectEditorScripts(win: Window) {
  const wrapped = (win as any).wrappedJSObject;
  // Editor iframes are reused between notes; inject once per window.
  // The element check covers copies injected by pre-CSP plugin versions.
  if (
    wrapped.__betterNotesEditorScript ||
    win.document.getElementById("betternotes-script")
  ) {
    return;
  }
  loadScriptIntoEditor(win, rootURI + "chrome/content/scripts/editorScript.js");
  wrapped.__betterNotesEditorScript = true;
}

export async function injectEditorCSS(win: Window) {
  ztoolkit.UI.appendElement(
    {
      tag: "style",
      id: "betternotes-style",
      properties: {
        innerHTML: await getFileContent(
          rootURI + "chrome/content/styles/editor.css",
        ),
      },
      removeIfExists: true,
    },
    win.document.head,
  );
}
