import { getAddon } from "../utils/global";
import { resetAll } from "../utils/status";
import { getTempDirectory } from "../utils/io";

// Regression tests for #1641: display math was only recognized if the `$$`
// were alone on their lines.
describe("Import - Display math", function () {
  const addon = getAddon();
  // The Markdown conversion runs through a worker, so give it some room.
  this.timeout(30000);

  let note: Zotero.Item;

  this.beforeAll(async function () {
    await resetAll();
    note = new Zotero.Item("note");
    await note.saveTx();
  });

  this.afterAll(async function () {
    await Zotero.Items.erase(note.id);
  });

  async function importMD(...lines: string[]) {
    const mdStatus = addon.api.sync.getMDStatusFromContent(lines.join("\n"));
    return await addon.api.convert.md2note(mdStatus, note, { isImport: true });
  }

  it("imports a formula in one line as display math", async function () {
    const content = await importMD(
      "$$\\gamma_1 \\tag{1}$$",
      "",
      "$$",
      "\\gamma_2 \\tag{2}",
      "$$",
    );
    expect(content).to.equal(
      [
        '<pre class="math">$$\\gamma_1 \\tag{1}$$</pre>',
        '<pre class="math">$$\\gamma_2 \\tag{2}$$</pre>',
      ].join("\n"),
    );
  });

  it("splits the paragraph around a formula in its own line", async function () {
    expect(await importMD("before", "$$x$$", "$$y$$", "after $z$")).to.equal(
      [
        "<p>before</p>",
        '<pre class="math">$$x$$</pre>',
        '<pre class="math">$$y$$</pre>',
        '<p>after <span class="math">$z$</span></p>',
      ].join("\n"),
    );
    expect(await importMD("- before", "  $$x$$", "  after")).to.equal(
      [
        "<ul>",
        '<li><span>before</span><pre class="math">$$x$$</pre><span>after</span></li>',
        "</ul>",
      ].join("\n"),
    );
  });

  it("keeps a formula between other text inline", async function () {
    expect(await importMD("before $$x$$ after")).to.equal(
      '<p>before <span class="math">$x$</span> after</p>',
    );
  });

  it("imports a multi-line formula next to the `$$`", async function () {
    const tex = "\\begin{aligned}\na\n+ b\n\\end{aligned}";
    const expected = `<pre class="math">$$${tex}$$</pre>`;

    expect(await importMD(`$$${tex}$$`, "", "after")).to.equal(
      `${expected}\n<p>after</p>`,
    );
    expect(
      await importMD(...`$$${tex}$$`.split("\n").map((l) => `> ${l}`)),
    ).to.equal(`<blockquote>\n${expected}\n</blockquote>`);
  });

  it("does not change code blocks", async function () {
    expect(await importMD("```", "$$x", "y$$", "$$z$$", "```")).to.equal(
      "<pre>$$x\ny$$\n$$z$$</pre>",
    );
  });
});
