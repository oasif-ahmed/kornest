import { describe, it, expect } from "vitest";
import { convertMarkdownToPlainText, convertMarkdownToHtml } from "./markdown";

describe("Markdown to Plain Text Utility", () => {
  it("should strip HTML tags", () => {
    const input = "<p>Hello <strong>World</strong>!</p>";
    const expected = "Hello World!";
    expect(convertMarkdownToPlainText(input)).toBe(expected);
  });

  it("should strip ATX headers and render matching underlines", () => {
    const input = "# Main Title\n## Sub Title\n### Section";
    const expected = "MAIN TITLE\n==========\n\nSUB TITLE\n---------\n\nSection\n~~~~~~~";
    expect(convertMarkdownToPlainText(input)).toBe(expected);
  });

  it("should strip text decorations (bold, italics, strikethrough, code)", () => {
    const input = "This is **bold**, *italic*, ~~deleted~~, and `inline code`.";
    const expected = "This is bold, italic, deleted, and inline code.";
    expect(convertMarkdownToPlainText(input)).toBe(expected);
  });

  it("should format and clean up bullet/numbered lists and checklists", () => {
    const input = `
- Item 1
* Item 2
+ Item 3
- [ ] Todo
- [x] Done
1. First
2. Second
    `.trim();

    const expected = `
• Item 1
• Item 2
• Item 3
[ ] Todo
[x] Done
1. First
2. Second
    `.trim();

    expect(convertMarkdownToPlainText(input)).toBe(expected);
  });

  it("should extract code contents from fenced code blocks and indent them", () => {
    const input = "Some text before.\n```typescript\nconst a = 1;\nconsole.log(a);\n```\nSome text after.";
    const expected = "Some text before.\n\n  const a = 1;\n  console.log(a);\n\nSome text after.";
    expect(convertMarkdownToPlainText(input)).toBe(expected);
  });

  it("should convert images and links", () => {
    const input = "Search on [Google](https://google.com) or view ![Logo](logo.png).";
    const expected = "Search on Google (https://google.com) or view Logo.";
    expect(convertMarkdownToPlainText(input)).toBe(expected);
  });

  it("should strip blockquotes and horizontal rules", () => {
    const input = "> This is a quote.\n---\nSome text.";
    const expected = "This is a quote.\n\nSome text.";
    expect(convertMarkdownToPlainText(input)).toBe(expected);
  });

  it("should convert and align markdown tables into beautiful plaintext grid tables", () => {
    const input = `
| Setting | Meaning |
|--------|--------|
| **\`unlimited: true\`** | Can book without wallet check; **owe wholesaler** on **ledger/statement**. |
| **\`limit\`** | Cap on exposure. |
    `.trim();

    const expected = `
| Setting         | Meaning                                                            |
|-----------------|--------------------------------------------------------------------|
| unlimited: true | Can book without wallet check; owe wholesaler on ledger/statement. |
| limit           | Cap on exposure.                                                   |
    `.trim();

    expect(convertMarkdownToPlainText(input)).toBe(expected);
  });
});

describe("Markdown to HTML Utility", () => {
  it("should translate headings properly", () => {
    const input = "# Title\n## Header 2\n### Header 3";
    const expected = "<h1>Title</h1>" +
                     "<h2>Header 2</h2>" +
                     "<h3>Header 3</h3>";
    expect(convertMarkdownToHtml(input)).toBe(expected);
  });

  it("should format lists (unordered, ordered, task)", () => {
    const inputUnordered = "- item 1\n- item 2";
    expect(convertMarkdownToHtml(inputUnordered)).toBe("<ul><li><p>item 1</p></li><li><p>item 2</p></li></ul>");

    const inputOrdered = "1. first\n2. second";
    expect(convertMarkdownToHtml(inputOrdered)).toBe("<ol><li><p>first</p></li><li><p>second</p></li></ol>");

    const inputTasks = "- [ ] todo\n- [x] done";
    expect(convertMarkdownToHtml(inputTasks)).toBe(
      '<ul data-type="taskList">' +
      '<li data-checked="false"><label><input type="checkbox"><span></span></label><div><p>todo</p></div></li>' +
      '<li data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>done</p></div></li>' +
      '</ul>'
    );
  });

  it("should format rich tables conforming to TipTap requirements", () => {
    const input = `
| Col1 | Col2 |
|------|------|
| **Bold** | *Italic* |
    `.trim();

    const expected = "<table><thead><tr><th><p>Col1</p></th><th><p>Col2</p></th></tr></thead><tbody>" +
                     "<tr><td><p><strong>Bold</strong></p></td><td><p><em>Italic</em></p></td></tr>" +
                     "</tbody></table>";
    expect(convertMarkdownToHtml(input)).toBe(expected);
  });

  it("should format codeblocks and inline formatting", () => {
    const inputFenced = "```js\nconst x = 1;\n```";
    expect(convertMarkdownToHtml(inputFenced)).toBe('<pre><code class="language-js">const x = 1;</code></pre>');

    const inputInline = "This is **bold**, *italic*, ~~strikethrough~~, `code`, and [Google](https://google.com).";
    const expectedInline = "<p>This is <strong>bold</strong>, <em>italic</em>, <s>strikethrough</s>, <code>code</code>, and <a href=\"https://google.com\">Google</a>.</p>";
    expect(convertMarkdownToHtml(inputInline)).toBe(expectedInline);
  });

  it("should format blockquotes and dividers", () => {
    const input = "> line 1\n> line 2\n---\ntext";
    const expected = "<blockquote><p>line 1</p><p>line 2</p></blockquote><hr /><p>text</p>";
    expect(convertMarkdownToHtml(input)).toBe(expected);
  });
});
