import { config } from "../package.json";
import { initLocale } from "./utils/locale";
import { registerPrefsWindow } from "./modules/preferenceWindow";
import { registerNoteLinkProxyHandler } from "./modules/noteLink";
import {
  registerEditorInstanceHook,
  unregisterEditorInstanceHook,
} from "./modules/editor/initalize";
import {
  registerBuiltinEditorSections,
  unregisterBuiltinEditorSections,
} from "./modules/editor/builtinSections";
import {
  importTemplateFromClipboard,
  initTemplates,
} from "./modules/template/controller";
import { registerMenus } from "./modules/menu";
import { initWorkspace } from "./modules/workspace/content";
import { openWorkspaceWindow } from "./modules/workspace/window";
import { openNotePreview } from "./modules/workspace/preview";
import { scrollTabEditorTo } from "./modules/workspace/tab";
import { registerNotify } from "./modules/notify";
import {
  registerReaderAnnotationButton,
  syncAnnotationNoteTags,
} from "./modules/annotationNote";
import { setSyncing, callSyncing } from "./modules/sync/hooks";
import { syncLinkedNoteOnEdit } from "./modules/sync/autoLink";
import { showTemplatePicker } from "./modules/template/picker";
import { showImageViewer } from "./modules/imageViewer";
import { showExportNoteOptions } from "./modules/export/exportWindow";
import { showSyncDiff } from "./modules/sync/diffWindow";
import { showSyncInfo } from "./modules/sync/infoWindow";
import { showSyncManager } from "./modules/sync/managerWindow";
import { showTemplateEditor } from "./modules/template/editorWindow";
import {
  createNoteFromTemplate,
  createNoteFromMD,
  createNote,
} from "./modules/createNote";
import { waitUtilAsync } from "./utils/wait";
import { initSyncList } from "./modules/sync/api";
import { getFocusedWindow } from "./utils/window";
import { registerNoteRelation } from "./modules/workspace/relation";
import { showLibraryGraph } from "./modules/relationGraphWindow";
import { closeRelationServer, removeNoteLinkIndex } from "./utils/relation";
import { registerNoteLinkSection } from "./modules/workspace/link";
import { showUserGuide } from "./modules/userGuide";
import { refreshTemplatesInNote } from "./modules/template/refresh";
import { closeParsingServer } from "./utils/parsing";
import { patchExportItems } from "./modules/patches/exportItems";
import { closeConvertServer } from "./utils/convert";
import { patchNoteEditorCE } from "./modules/patches/noteEditor";
import { patchNotes } from "./modules/patches/notes";

async function onStartup() {
  await Promise.all([
    Zotero.initializationPromise,
    Zotero.unlockPromise,
    Zotero.uiReadyPromise,
  ]);
  initLocale();
  ztoolkit.ProgressWindow.setIconURI(
    "default",
    `chrome://${config.addonRef}/content/icons/favicon.png`,
  );

  registerMenus();

  registerNoteLinkProxyHandler();

  registerEditorInstanceHook();

  // Inbound/outbound link and relation sections: shown in the item pane /
  // context pane (standalone window right side, note tabs) via ItemPaneManager...
  registerNoteRelation();
  registerNoteLinkSection("inbound");
  registerNoteLinkSection("outbound");
  // ...and in the main window item pane note view via the editor section
  // mechanism (where no context pane exists).
  registerBuiltinEditorSections();

  registerPrefsWindow();

  registerReaderAnnotationButton();

  patchNotes();

  initSyncList();

  setSyncing();

  // Zotero doesn't call window/library view hooks for windows that were
  // already open when the plugin started, so catch them up here.
  await Promise.all(
    Zotero.getMainWindows().map(async (win) => {
      await onMainWindowLoad(win);
      for (const libraryView of getLibraryViews(win)) {
        await onLibraryViewLoad(win, libraryView);
      }
    }),
  );

  // For testing
  addon.data.initialized = true;
}

// Zotero doesn't wait for async hooks, so library view hooks can start before
// their window's setup has finished; they await it through this map.
const windowSetup = new WeakMap<Window, Promise<void>>();

function onMainWindowLoad(win: _ZoteroTypes.MainWindow): Promise<void> {
  let setup = windowSetup.get(win);
  if (!setup) {
    setup = setUpMainWindow(win);
    windowSetup.set(win, setup);
  }
  return setup;
}

async function setUpMainWindow(win: _ZoteroTypes.MainWindow): Promise<void> {
  await waitUtilAsync(() => win.document.readyState === "complete");

  Services.scriptloader.loadSubScriptWithOptions(
    `chrome://${config.addonRef}/content/scripts/customElements.js`,
    { target: win, allowUnsafeURL: true },
  );

  win.document.l10n?.addResourceIds([
    `${config.addonRef}-mainWindow.ftl`,
    // Note editor section headers (inbound/outbound link, relation) live here.
    `${config.addonRef}-noteRelation.ftl`,
  ]);

  registerNotify(["tab", "item", "item-tag"], win);

  initTemplates();

  patchExportItems(win);

  patchNoteEditorCE(win);

  // Zotero 11 creates library views after onMainWindowLoad and calls
  // onLibraryViewLoad for them; older versions have no library views.
  if (!supportsLibraryViews(win)) {
    showUserGuide(win);
  }
}

/**
 * Zotero 11+: called for each library view (library tab) once it has loaded.
 * A main window can have any number of library views, including none.
 */
async function onLibraryViewLoad(
  win: _ZoteroTypes.MainWindow,
  libraryView: unknown,
): Promise<void> {
  await windowSetup.get(win);
  showUserGuide(win);
}

async function onMainWindowUnload(win: Window): Promise<void> {
  windowSetup.delete(win);
  // Only undo this window's own setup. Since Zotero 11, note/reader windows
  // are main windows too, so anything global here would also break the
  // windows that stay open; global teardown belongs in onShutdown.
  win.document.l10n?.removeResourceIds([
    `${config.addonRef}-mainWindow.ftl`,
    `${config.addonRef}-notePreview.ftl`,
    `${config.addonRef}-noteRelation.ftl`,
    `${config.addonRef}-outline.ftl`,
  ]);
}

function supportsLibraryViews(win: _ZoteroTypes.MainWindow) {
  return "libraryViews" in (win.ZoteroPane ?? {});
}

function getLibraryViews(win: _ZoteroTypes.MainWindow): unknown[] {
  if (!supportsLibraryViews(win)) return [];
  return (
    (win.ZoteroPane as any).libraryViews as { loaded?: boolean }[]
  ).filter((view) => view.loaded);
}

function onShutdown(): void {
  closeRelationServer();
  closeParsingServer();
  closeConvertServer();

  unregisterBuiltinEditorSections();

  unregisterEditorInstanceHook();

  Zotero.getMainWindows().forEach((win) => {
    onMainWindowUnload(win);
  });

  ztoolkit.unregisterAll();
  // Remove addon object
  addon.data.alive = false;
  // @ts-ignore plugin instance
  delete Zotero[config.addonInstance];
}

/**
 * This function is just an example of dispatcher for Notify events.
 * Any operations should be placed in a function to keep this funcion clear.
 */
async function onNotify(
  event: Parameters<_ZoteroTypes.Notifier.Notify>["0"],
  type: Parameters<_ZoteroTypes.Notifier.Notify>["1"],
  ids: Parameters<_ZoteroTypes.Notifier.Notify>["2"],
  extraData: Parameters<_ZoteroTypes.Notifier.Notify>["3"],
) {
  if (extraData?.skipBN) {
    return;
  }
  if (
    ["add", "close"].includes(event) &&
    type === "tab" &&
    extraData[ids[0]]?.type === "note"
  ) {
    Zotero.Session.debounceSave();
  }
  if (event === "modify" && type === "item") {
    const modifiedNotes = Zotero.Items.get(ids).filter((item) => item.isNote());
    if (modifiedNotes.length) {
      addon.hooks.onSyncing(modifiedNotes, {
        quiet: true,
        skipActive: true,
        reason: "item-modify",
      });
      for (const item of modifiedNotes) {
        await addon.api.relation.updateNoteLinkRelation(item.id);
        await syncLinkedNoteOnEdit(item.id);
      }
    }
  }
  if (event === "delete" && type === "item") {
    for (const id of ids) {
      const data = extraData?.[id] as
        | { libraryID?: number; key?: string }
        | undefined;
      if (data?.libraryID && data?.key) {
        await removeNoteLinkIndex(data.libraryID, data.key);
      }
    }
  }
  if (type === "item-tag") {
    for (const itemTagID of ids) {
      await syncAnnotationNoteTags(
        Number((itemTagID as string).split("-")[0]),
        event as "add" | "remove",
        extraData[itemTagID],
      );
    }
  }
}

/**
 * This function is just an example of dispatcher for Preference UI events.
 * Any operations should be placed in a function to keep this funcion clear.
 * @param type event type
 * @param data event data
 */
async function onPrefsEvent(type: string, data: { [key: string]: any }) {
  switch (type) {
    case "load":
      // registerPrefsScripts(data.window);
      break;
    default:
      return;
  }
}

interface OpenNoteReturns {
  auto: Window | string | void;
  preview: void;
  tab: string | void;
  window: Window | void;
  builtin: void;
}

async function onOpenNote<K extends keyof OpenNoteReturns>(
  noteId: number,
  mode: K = "auto" as K,
  options: {
    workspaceUID?: string;
    lineIndex?: number;
    sectionName?: string;
    forceTakeover?: boolean;
  } = {},
): Promise<OpenNoteReturns[K]> {
  const win = Zotero.getMainWindow();
  if (!win) {
    return;
  }
  if (!options.forceTakeover) {
    win.ZoteroPane.openNote(noteId);
    return;
  }
  let { workspaceUID } = options;
  const noteItem = Zotero.Items.get(noteId);
  if (!noteItem?.isNote()) {
    ztoolkit.log(`onOpenNote: ${noteId} is not a note.`);
    return;
  }
  if (mode === "auto") {
    const currentWindow = getFocusedWindow();

    if (
      (currentWindow as _ZoteroTypes.MainWindow)?.Zotero_Tabs?.selectedType ===
      "note"
    ) {
      mode = "preview" as K;
      workspaceUID = (
        currentWindow as _ZoteroTypes.MainWindow
      ).Zotero_Tabs.getTabInfo().id;
    } else if (currentWindow?.document.querySelector("body.workspace-window")) {
      mode = "preview" as K;
      workspaceUID = (
        currentWindow.document.querySelector("bn-workspace") as
          | HTMLElement
          | undefined
      )?.dataset.uid;
    } else {
      mode = "tab" as K;
    }
  }
  switch (mode) {
    case "preview":
      if (!workspaceUID) {
        throw new Error(
          "Better Notes onOpenNote mode=preview must have workspaceUID provided.",
        );
      }
      openNotePreview(noteItem, workspaceUID, options);
      break;
    case "tab": {
      const editorInstance = await (win.ZoteroPane.openNote(noteId, {
        openInWindow: false,
      }) as unknown as Promise<Zotero.EditorInstance | null>);
      // Forward the navigation target to the tab editor.
      scrollTabEditorTo(editorInstance, options);
      return (editorInstance as any)?.tabID;
    }
    case "window":
      return (await openWorkspaceWindow(noteItem, options)) as any;
      break;
    case "builtin":
      win.ZoteroPane.openNote(noteId);
      break;
    default:
      break;
  }
}

const onInitWorkspace = initWorkspace;

const onSyncing = callSyncing;

const onShowTemplatePicker = showTemplatePicker;

const onImportTemplateFromClipboard = importTemplateFromClipboard;

const onRefreshTemplatesInNote = refreshTemplatesInNote;

const onShowImageViewer = showImageViewer;

const onShowExportNoteOptions = showExportNoteOptions;

const onShowSyncInfo = showSyncInfo;

const onShowSyncManager = showSyncManager;

const onShowSyncDiff = showSyncDiff;

const onShowTemplateEditor = showTemplateEditor;

const onCreateNoteFromTemplate = createNoteFromTemplate;

const onCreateNote = createNote;

const onCreateNoteFromMD = createNoteFromMD;

const onShowUserGuide = showUserGuide;

const onShowLibraryGraph = showLibraryGraph;

// Add your hooks here. For element click, etc.
// Keep in mind hooks only do dispatch. Don't add code that does real jobs in hooks.
// Otherwise the code would be hard to read and maintain.

export default {
  onStartup,
  onMainWindowLoad,
  onLibraryViewLoad,
  onMainWindowUnload,
  onShutdown,
  onNotify,
  onPrefsEvent,
  onOpenNote,
  onInitWorkspace,
  onSyncing,
  onShowTemplatePicker,
  onImportTemplateFromClipboard,
  onRefreshTemplatesInNote,
  onShowImageViewer,
  onShowExportNoteOptions,
  onShowSyncDiff,
  onShowSyncInfo,
  onShowSyncManager,
  onShowTemplateEditor,
  onCreateNoteFromTemplate,
  onCreateNoteFromMD,
  onCreateNote,
  onShowUserGuide,
  onShowLibraryGraph,
};
