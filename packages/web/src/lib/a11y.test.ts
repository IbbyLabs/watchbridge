import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..');
const CONTROLS = new Set(['button', 'Button', 'a', 'Link', 'NavLink']);
const NAME_ATTRS = new Set(['aria-label', 'aria-labelledby', 'title']);

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? tsxFiles(join(dir, e.name)) : e.name.endsWith('.tsx') ? [join(dir, e.name)] : [],
  );
}

/** Text a reader would hear from the children: literal text, or any expression that is not an element. */
function hasTextChild(children: ts.NodeArray<ts.JsxChild>): boolean {
  return children.some((c) => {
    if (ts.isJsxText(c)) return c.text.trim().length > 0;
    if (ts.isJsxExpression(c)) return Boolean(c.expression) && !ts.isJsxElement(c.expression!) && !ts.isJsxSelfClosingElement(c.expression!);
    if (ts.isJsxElement(c)) return hasTextChild(c.children) && !/^Icon/.test(c.openingElement.tagName.getText());
    return false;
  });
}

/** Controls with no accessible name in a source file, as "file:line <tag>". */
export function unnamedControls(file: string, source: string): string[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const named = (attrs: ts.JsxAttributes) =>
    attrs.properties.some((p) => ts.isJsxSpreadAttribute(p) || NAME_ATTRS.has(p.name.getText()));
  const visit = (node: ts.Node) => {
    const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
    if (opening && CONTROLS.has(opening.tagName.getText()) && !named(opening.attributes)) {
      const text = ts.isJsxElement(node) && hasTextChild(node.children);
      if (!text) found.push(`${file}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1} <${opening.tagName.getText()}>`);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

describe('icon-only controls', () => {
  it('flags a button with only an icon and no name', () => {
    expect(unnamedControls('x.tsx', 'const a = <button type="button"><IconEye /></button>;')).toHaveLength(1);
    expect(unnamedControls('x.tsx', 'const a = <Button onClick={f}><IconTrash /></Button>;')).toHaveLength(1);
  });

  it('accepts text, aria-label, aria-labelledby or title', () => {
    for (const src of [
      '<button>Save</button>',
      '<button>{label}</button>',
      '<button aria-label="View"><IconEye /></button>',
      '<button aria-labelledby="h"><IconEye /></button>',
      '<a href="/" title="Home"><img alt="" /></a>',
      '<Button><IconPlus /> New Catalog</Button>',
    ]) {
      expect(unnamedControls('x.tsx', `const a = ${src};`)).toEqual([]);
    }
  });

  it('every button and link in the app has an accessible name', () => {
    const misses = tsxFiles(SRC).flatMap((f) => unnamedControls(relative(SRC, f), readFileSync(f, 'utf8')));
    expect(misses).toEqual([]);
  });
});
