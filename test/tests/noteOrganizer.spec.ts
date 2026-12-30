import { wait } from "zotero-plugin-toolkit";
import { getAddon } from "../utils/global";

describe("Note organizer", function () {
  const api = getAddon().api.editor;
  const id = "test.noteOrganizer";
  const link = '<p><a href="https://example.org/study">Source</a></p>';
  const original = `<div data-schema-version="9"><h1>Survey</h1><p>24 participants.</p>${link}<p>My note: small sample.</p></div>`;
  const merged = "We surveyed 24 participants. I think the sample is small.";
  const plan = (items: unknown[]) =>
    JSON.stringify({ sections: [{ title: "Limitations", items }] });
  const reply = plan([{ ids: [1, 3], text: merged }, { ids: [2] }]);
  let note: Zotero.Item;
  let editor: Zotero.EditorInstance;
  let host: Element & { destroy(): void };

  async function currentEditor() {
    await wait.waitUtilAsync(() => !!api.getEditorInstance(note.id));
    const instance = api.getEditorInstance(note.id)!;
    await instance._initPromise;
    return instance;
  }

  this.beforeEach(async function () {
    note = new Zotero.Item("note");
    note.setNote(original);
    await note.saveTx({ skipSelect: true });
    const doc = Zotero.getMainWindow().document;
    host = doc.createXULElement("note-editor") as typeof host;
    doc.documentElement.append(host);
    Object.assign(host, { mode: "edit", item: note });
    editor = await currentEditor();
  });

  this.afterEach(async function () {
    api.unregisterNoteOrganizer(id);
    if (note?.id) {
      host?.destroy();
      host?.remove();
      await wait.waitUtilAsync(() => !api.getEditorInstance(note.id));
      await note.eraseTx();
    }
  });

  it("merges personal observations, keeps rich text and restores the original", async function () {
    let input = "";
    const provider = {
      id,
      name: "Test",
      async organize({ data }: { data: string }) {
        input = data;
        return reply;
      },
    };
    assert.equal(api.registerNoteOrganizer(provider), id);
    assert.isFalse(api.registerNoteOrganizer(provider));
    assert.isFalse(api.hasNoteBackup(note));
    assert.equal(await api.organizeNote(editor, id), "organized");
    assert.include(input, "My note: small sample.");
    assert.notInclude(input, "https://example.org/study");
    assert.include(
      note.getNote(),
      `<h2>Limitations</h2><p>${merged}</p>${link}`,
    );
    assert.notInclude(note.getNote(), "My note:");
    assert.isTrue(api.hasNoteBackup(note));
    assert.isTrue(api.unregisterNoteOrganizer(id));

    // Saving can replace the editor instance. Restore without the provider.
    assert.equal(await api.restoreNote(await currentEditor()), "restored");
    assert.equal(note.getNote(), original);
    assert.isFalse(api.hasNoteBackup(note));
  });

  it("rejects missing output, omitted blocks and rewritten links", async function () {
    const results = [
      null,
      "invalid JSON",
      plan([{ ids: [1, 3], text: merged }, { ids: [2] }, { ids: [1] }]),
      plan([{ ids: [1, 3], text: merged }]),
      plan([
        { ids: [1, 3], text: merged },
        { ids: [2], text: "Changed" },
      ]),
    ];
    let calls = 0;
    api.registerNoteOrganizer({
      id,
      name: "Test",
      organize: async () => results[calls++],
    });
    for (let i = 0; i < results.length; i++) {
      assert.oneOf(await api.organizeNote(editor, id), [
        "unavailable",
        "unchanged",
      ]);
      assert.equal(calls, i + 1);
      assert.equal(note.getNote(), original);
      assert.isFalse(api.hasNoteBackup(note));
    }
  });

  it("protects later embedded images when restoring an older note", async function () {
    this.timeout(15000);
    api.registerNoteOrganizer({
      id,
      name: "Test",
      organize: async () => reply,
    });
    assert.equal(await api.organizeNote(editor, id), "organized");
    const win = Zotero.getMainWindow() as unknown as Window &
      Pick<typeof globalThis, "Uint8Array" | "Blob">;
    const png = win.atob(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    );
    const bytes = win.Uint8Array.from(png, (c) => c.charCodeAt(0));
    const attachment = await Zotero.Attachments.importEmbeddedImage({
      blob: new win.Blob([bytes], { type: "image/png" }),
      parentItemID: note.id,
      saveOptions: {},
    });
    const image = `<img data-attachment-key="${attachment.key}" width="1" height="1"/>`;
    api.insert(await currentEditor(), `<p>${image}</p>`, "end");
    await wait.waitUtilAsync(() => note.getNote().includes(attachment.key));
    assert.equal(await api.restoreNote(await currentEditor()), "images");
    assert.include(note.getNote(), attachment.key);
    assert.isTrue(api.hasNoteBackup(note));
  });

  it("keeps changes made while the provider is working", async function () {
    const updated = original.replace("</div>", "<p>New observation</p></div>");
    api.registerNoteOrganizer({
      id,
      name: "Test",
      async organize() {
        note.setNote(updated);
        await note.saveTx();
        return reply;
      },
    });
    assert.equal(await api.organizeNote(editor, id), "conflict");
    assert.equal(note.getNote(), updated);
    assert.isFalse(api.hasNoteBackup(note));
  });
});
