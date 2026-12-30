import { getPref, setPref } from "../../utils/prefs";
import { isMarkdownMode } from "./markdownMode";
import { imageKeys, noteSections, ORGANIZE_BRIEF } from "./noteSections";

interface NoteOrganizer {
  id: string;
  name: string;
  /** Only the instructions and visible block data cross the provider boundary. */
  organize(input: {
    instructions: string;
    data: string;
  }): Promise<string | null>;
}

const organizers = new Map<string, NoteOrganizer>();
const running = new Set<number>();

export function registerNoteOrganizer(provider: NoteOrganizer) {
  if (
    !provider?.id?.trim() ||
    !provider.name?.trim() ||
    typeof provider.organize !== "function" ||
    organizers.has(provider.id)
  )
    return false;
  organizers.set(provider.id, provider);
  return provider.id;
}

export function unregisterNoteOrganizer(id: string) {
  return organizers.delete(id);
}

export function getNoteOrganizers() {
  return Array.from(organizers.values());
}

function backupKey(note: Zotero.Item) {
  return `editor.organizer.${note.libraryID}.${note.key}`;
}

function backupID(note: Zotero.Item) {
  return String(getPref(backupKey(note)) || "");
}

export function hasNoteBackup(note: Zotero.Item) {
  return !!note.id && !!backupID(note);
}

function editors(note: Zotero.Item) {
  return Zotero.Notes._editorInstances.filter((e) => e.itemID === note.id);
}

// Check the same pending data Zotero uses for a synchronous save. Forcing an
// old editor to save here could overwrite a newer change from another editor.
function hasPendingEdit(note: Zotero.Item, before: string) {
  return editors(note).some((editor) => {
    if (editor._readOnly || !editor._iframeWindow) return false;
    const frame = editor._iframeWindow as Window & {
      wrappedJSObject: {
        getDataSync(onlyChanged: boolean): { html: string } | null;
      };
    };
    const pending = frame.wrappedJSObject.getDataSync(true);
    return !!pending && pending.html !== before;
  });
}

export function canOrganize(editor: Zotero.EditorInstance) {
  const note = editor._item;
  if (!note?.id || !note.isNote()) return false;
  const library = Zotero.Libraries.get(note.libraryID);
  return (
    !!library &&
    library.editable &&
    !note.deleted &&
    !note.parentItem?.deleted &&
    !editor._readOnly &&
    !editor._disableUI &&
    !editors(note).some((e) => isMarkdownMode(e))
  );
}

async function requestPlan(provider: NoteOrganizer, data: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      provider.organize({ instructions: ORGANIZE_BRIEF, data }),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 180000);
      }),
    ]);
  } catch {
    // Provider errors can contain note text or credentials.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function organizeNote(editor: Zotero.EditorInstance, id: string) {
  const provider = organizers.get(id);
  if (!provider) return "unavailable";
  return changeNote(editor, provider);
}

export async function restoreNote(editor: Zotero.EditorInstance) {
  return changeNote(editor, null);
}

type Snapshot = { key: string; html: string; previous: string };

async function changeNote(
  editor: Zotero.EditorInstance,
  provider: NoteOrganizer | null,
) {
  const note = editor._item;
  if (!note?.id || !canOrganize(editor)) return "unavailable";
  if (running.has(note.id)) return "busy";
  running.add(note.id);
  try {
    const parent = note.parentID;
    const previous = backupID(note);
    if (!provider && !previous) return "unavailable";
    const key = backupKey(note);
    const folder = PathUtils.join(
      PathUtils.profileDir,
      "better-notes",
      "backups",
      key,
    );
    const path = (id: string) => PathUtils.join(folder, id + ".json");
    const read = async (id: string) => {
      if (!/^\d+$/.test(id)) throw new Error("Invalid backup ID");
      const s: Snapshot = JSON.parse(await IOUtils.readUTF8(path(id)));
      if (
        s.key !== key ||
        typeof s.html !== "string" ||
        !s.html.trim() ||
        typeof s.previous !== "string" ||
        !/^\d*$/.test(s.previous)
      )
        throw new Error("Invalid backup");
      return s;
    };
    const valid = () =>
      addon.data.alive &&
      editor._item === note &&
      canOrganize(editor) &&
      backupID(note) === previous &&
      parent === note.parentID &&
      Zotero.Items.getByLibraryAndKey(note.libraryID, note.key) === note &&
      (!provider || organizers.get(provider.id) === provider);

    // Let recent input autosave, then queue behind any in-flight transactions.
    // The provider and disk operations stay outside the write transaction.
    for (let i = 0; i < 15 && hasPendingEdit(note, note.getNote()); i++) {
      await Zotero.Promise.delay(100);
    }
    const before = await Zotero.DB.executeTransaction(async () =>
      note.getNote(),
    );
    if (!valid() || hasPendingEdit(note, before)) return "conflict";
    let after: string;
    let restoreTo: string | undefined;
    if (provider) {
      const plan = noteSections(Zotero.getMainWindow(), before);
      if (!plan) return "unchanged";
      const reply = await requestPlan(provider, plan.data);
      if (!reply || typeof reply !== "string") return "unavailable";
      const result = plan.apply(reply);
      if (!result) return "unavailable";
      if (before === result) return "unchanged";
      after = result;
    } else {
      const saved = await read(previous);
      const win = Zotero.getMainWindow();
      if (imageKeys(win, before) !== imageKeys(win, saved.html))
        return "images";
      after = saved.html;
      restoreTo = saved.previous;
    }
    const unchanged = () => valid() && note.getNote() === before;
    if (!unchanged()) return "conflict";

    await IOUtils.makeDirectory(folder, {
      createAncestors: true,
      ignoreExisting: true,
    });
    const stamp = String(Date.now());
    const file = path(stamp);
    await IOUtils.writeUTF8(
      file,
      JSON.stringify({ key, previous, html: before }),
      {
        tmpPath: file + ".tmp",
        flush: true,
        mode: "create",
      },
    );
    if ((await read(stamp)).html !== before) return "error";

    const saved = await Zotero.DB.executeTransaction(async () => {
      if (!unchanged() || hasPendingEdit(note, before)) return false;
      note.setNote(after);
      await note.save();
      return true;
    });
    if (!saved) return "conflict";
    setPref(key, restoreTo ?? stamp);
    return provider ? "organized" : "restored";
  } catch {
    return "error";
  } finally {
    running.delete(note.id);
  }
}
