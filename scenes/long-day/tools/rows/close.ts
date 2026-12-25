// Rewrites a street design (types stripped) so that no name's value ever changes, which is the form the row
// tables hold (src/rowcodes.ts). The designs are written as ordinary code, and this runs when the scene is built.
//
//   a name given a new value       each value gets a name of its own (x$1, x$2)
//   one changed in a branch        a choice: a name declared empty and filled at each branch's end (x$p3)
//   one changed in a loop          carried from turn to turn (x$c4)
//   a list pushed to and read after   left as it is, since nothing reads it half made; any other list is remade
//   a part that changes a name outside it   takes that name's value as an input and gives the new one back
//   break, continue, early return  the rows after them go inside a condition
//   while                          a counted loop of at most WHILE_TURNS turns that does nothing once it is over
//   a field of the kit's record    set by a call (rows.ts rowSet, rowBump, rowAdd)
//
// Where it cannot, it throws Open with the reason, and the design stays in the scene as code. A rewritten design
// is only trusted because test/rows.ts draws every building both ways.
import ts from "typescript";

const K = ts.SyntaxKind, isFn = ts.isFunctionLike, WHILE_TURNS = 400;
const CHANGES_LIST = new Set(["push", "unshift", "pop", "shift", "splice", "sort", "reverse", "fill", "copyWithin"]);

export class Open extends Error {}
export function open(why: string, n?: ts.Node): never { throw new Open(n ? `${why}: ${n.getText().replace(/\s+/g, " ").slice(0, 100)}` : why); }

export const parseJs = (text: string) => ts.createSourceFile("design.js", text, ts.ScriptTarget.ESNext, true, ts.ScriptKind.JS);
// (The marks are never there: they only tell the type checker that an expression that is not one may still be any other of its kind.)
export type Assign = ts.BinaryExpression & { readonly isAssign: true };
export type Step = (ts.PrefixUnaryExpression | ts.PostfixUnaryExpression) & { readonly isStep: true };
export const isAssign = (n: ts.Node): n is Assign => ts.isBinaryExpression(n) && n.operatorToken.kind >= K.FirstAssignment && n.operatorToken.kind <= K.LastAssignment;
export const isStep = (n: ts.Node): n is Step => (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === K.PlusPlusToken || n.operator === K.MinusMinusToken);
const isAccess = (n: ts.Node): n is ts.PropertyAccessExpression | ts.ElementAccessExpression => ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n);
const isComma = (n: ts.Node): n is ts.BinaryExpression => ts.isBinaryExpression(n) && n.operatorToken.kind === K.CommaToken;
const isLoop = (n: ts.Node): n is ts.IterationStatement => ts.isIterationStatement(n, false);
const targetOf = (n: ts.Node) => (isAssign(n) ? n.left : isStep(n) ? n.operand : null);   // what an expression changes
const baseOf = (n: ts.Node): ts.Node => { while (isAccess(n)) n = n.expression; return n; };
const within = (n: ts.Node, a: ts.Node) => n.pos >= a.pos && n.end <= a.end;
const flat = (s?: ts.Statement): ts.Statement[] => (!s ? [] : ts.isBlock(s) ? [...s.statements] : [s]);
function some(n: ts.Node, test: (c: ts.Node) => boolean, into: (c: ts.Node) => boolean = () => true): boolean {
  let hit = false; const w = (c: ts.Node) => { if (hit) return; if (test(c)) { hit = true; return; } if (into(c)) ts.forEachChild(c, w); };
  w(n); return hit;
}

// `list.forEach((v, i) => { … });` as a loop, so that what it changes is carried like any loop's.
function forEachLoops(text: string): string {
  for (;;) {
    let hit: ts.ExpressionStatement | null = null, call!: ts.CallExpression, turn!: ts.ArrowFunction;
    some(parseJs(text), (n) => {
      if (!ts.isExpressionStatement(n) || !ts.isCallExpression(n.expression)) return false;
      const c = n.expression, f = c.arguments[0];
      if (!ts.isPropertyAccessExpression(c.expression) || c.expression.name.text !== "forEach" || !f || !ts.isArrowFunction(f)) return false;
      hit = n; call = c; turn = f; return true;
    });
    if (!hit) return text;
    const at: ts.Node = hit, list = (call.expression as ts.PropertyAccessExpression).expression.getText(), [v, i] = turn.parameters.map((p) => p.getText());
    let body = turn.body.getText();
    if (!ts.isBlock(turn.body)) body = `{ ${body}; }`;
    else {
      const returns: ts.ReturnStatement[] = [], from = turn.body.getStart();
      const w = (n: ts.Node) => { if (isFn(n)) return; if (ts.isReturnStatement(n)) returns.push(n); else ts.forEachChild(n, w); };
      ts.forEachChild(turn.body, w);
      for (const r of returns.reverse()) body = body.slice(0, r.getStart() - from) + (r.expression ? `{ ${r.expression.getText()}; continue; }` : "continue;") + body.slice(r.end - from);
    }
    text = text.slice(0, at.getStart()) + (i ? `for (const [${i}, ${v}] of (${list}).entries()) ${body}` : `for (const ${v ?? "_"} of ${list}) ${body}`) + text.slice(at.end);
  }
}

// A name of the design: where it is declared, the function that is in, and everywhere it is read or changed.
interface Name { name: string; node: ts.Node; fn: ts.Node | null; how: "part" | "value" | "input" | "loop"; reads: ts.Identifier[]; changes: Change[] }
interface Change { node: ts.Node; fn: ts.Node | null; push: boolean }
// A part (a function inside the design): the changing names it reads and changes outside itself. `lifted`: it takes and gives them.
interface Part { fn: ts.FunctionDeclaration | ts.ArrowFunction; takes: Set<Name>; gives: Set<Name>; asValue: boolean; lifted: boolean }
type Env = Map<Name, string>;                          // what each changing name is called at this point
interface Where { loop?: boolean; stop?: string | null; gives: Name[] }   // `stop`: the name that ends the loop being written
type End = ((env: Env) => string) | null;              // what closes a run of rows

export function close(source: string): string {   // (source: `const name = (…) => …` or `function name(…) { … }`)
  const text = forEachLoops(source), first = parseJs(text).statements[0];
  const declared = ts.isFunctionDeclaration(first), top = (declared ? first : (first as ts.VariableStatement).declarationList.declarations[0].initializer) as ts.FunctionDeclaration | ts.ArrowFunction;
  const topName = declared ? first.name!.text : (first as ts.VariableStatement).declarationList.declarations[0].name.getText();

  // ---- which name each identifier means ----
  const nameOf = new Map<ts.Node, Name>(), names: Name[] = [];
  {
    const scopes: Map<string, Name>[] = [];
    const declare = (p: ts.BindingName, node: ts.Node, fn: ts.Node | null, how: Name["how"]) => {
      if (!ts.isIdentifier(p)) { for (const e of p.elements) if (!ts.isOmittedExpression(e)) declare(e.name, node, fn, how); return; }
      const s: Name = { name: p.text, node, fn, how, reads: [], changes: [] };
      names.push(s); scopes[scopes.length - 1].set(p.text, s); nameOf.set(p, s);
    };
    const hoist = (rows: readonly ts.Statement[], fn: ts.Node | null) => {
      for (const s of rows) {
        if (ts.isFunctionDeclaration(s)) declare(s.name!, s, fn, "part");
        else if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) declare(d.name, d, fn, d.initializer && ts.isArrowFunction(d.initializer) && ts.isIdentifier(d.name) ? "part" : "value");
      }
    };
    const isRead = (n: ts.Node) => { const p = n.parent; return !((ts.isPropertyAccessExpression(p) || ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p)) && p.name === n || ts.isBindingElement(p) && p.propertyName === n); };
    const scoped = (go: () => void) => { scopes.push(new Map()); go(); scopes.pop(); };
    const walk = (n: ts.Node, fn: ts.Node | null): void => {
      if (ts.isIdentifier(n)) {
        if (nameOf.has(n) || !isRead(n)) return;
        for (let i = scopes.length - 1; i >= 0; i--) { const s = scopes[i].get(n.text); if (s) { nameOf.set(n, s); s.reads.push(n); return; } }
      } else if (isFn(n)) scoped(() => {
        const f = n as ts.ArrowFunction;
        f.parameters.forEach((p) => declare(p.name, p, n, "input")); f.parameters.forEach((p) => walk(p, n));
        if (ts.isBlock(f.body)) { hoist(f.body.statements, n); f.body.statements.forEach((s) => walk(s, n)); } else walk(f.body, n);
      });
      else if (ts.isBlock(n)) scoped(() => { hoist(n.statements, fn); n.statements.forEach((s) => walk(s, fn)); });
      else if (ts.isForStatement(n) || ts.isForOfStatement(n)) scoped(() => {
        if (n.initializer && ts.isVariableDeclarationList(n.initializer)) n.initializer.declarations.forEach((d) => declare(d.name, d, fn, "loop"));
        ts.forEachChild(n, (c) => walk(c, fn));
      });
      else ts.forEachChild(n, (c) => walk(c, fn));
    };
    scoped(() => walk(top, null));
  }
  // (The kit's record and batch, and the design's own inputs, belong to whoever drew the building: changes to their fields are made by calls.)
  const isKits = (s?: Name) => !s || s.name === "K" || s.name === "s" || (s.fn === top && s.how === "input");

  // ---- what changes ----
  const fnOf = (n: ts.Node) => { let p: ts.Node | undefined = n.parent; while (p && !isFn(p)) p = p.parent; return p ?? null; };
  const loopsRound = (n: ts.Node) => { const o: ts.Node[] = []; for (let p: ts.Node | undefined = n.parent; p; p = p.parent) if (isLoop(p) || isFn(p)) o.push(p); return o; };
  const headOf = (n: ts.Node) => { while (isComma(n.parent)) n = n.parent; const p = n.parent; return ts.isForStatement(p) && p.incrementor === n ? p : null; };
  const uncounted = new Set<ts.Node>(), headsOf = new Map<Name, ts.ForStatement[]>();   // loops whose count is not a plain one; and the loops that step a name in their head
  const noteChanges = (n: ts.Node): void => {
    const t = targetOf(n);
    if (t && ts.isArrayLiteralExpression(t)) {
      for (const e of t.elements) { const s = nameOf.get(e); if (!s || !ts.isIdentifier(e)) open("sets several things at once", n); s.changes.push({ node: n, fn: fnOf(n), push: false }); }
    } else if (t) {
      const s = nameOf.get(baseOf(t)), plain = ts.isIdentifier(t);
      if (plain && !s) open("changes a name outside the design", n);
      if (s && (plain || !isKits(s))) {
        const head = plain ? headOf(n) : null;
        if (head && within(s.node, head)) headsOf.set(s, [...(headsOf.get(s) ?? []), head]);
        else { if (head) uncounted.add(head); s.changes.push({ node: n, fn: fnOf(n), push: false }); }
      }
    }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && CHANGES_LIST.has(n.expression.name.text)) {
      const list = n.expression.expression, s = nameOf.get(baseOf(list));
      if (s && !isKits(s)) s.changes.push({ node: n, fn: fnOf(n), push: n.expression.name.text === "push" && ts.isIdentifier(list) });
    }
    ts.forEachChild(n, noteChanges);
  };
  noteChanges(top);
  // (A list only pushed to, and read only once it is whole.)
  for (const s of names) {
    if (!s.changes.length || !s.changes.every((c) => c.push && ts.isExpressionStatement(c.node.parent) && c.fn === s.fn)) continue;
    if (!ts.isVariableDeclaration(s.node) || !s.node.initializer || !ts.isArrayLiteralExpression(s.node.initializer)) continue;
    const last = Math.max(...s.changes.map((c) => c.node.end)), pushed = new Set(s.changes.map((c) => baseOf((c.node as ts.CallExpression).expression)));
    const whole = (r: ts.Node) => r.pos >= last && !loopsRound(r).some((l) => s.changes.some((c) => within(c.node, l)) && !within(s.node, l));
    if (s.reads.filter((r) => !pushed.has(r)).every(whole)) s.changes = [];
  }
  const changing = new Set(names.filter((s) => s.changes.length));
  for (const [s, heads] of headsOf) if (changing.has(s)) heads.forEach((h) => uncounted.add(h));   // (stepped in its body too)

  // ---- the parts, and what each takes and gives ----
  const parts = new Map<Name, Part>();
  for (const s of names) if (s.how === "part") {
    if (changing.has(s)) open("a part that is replaced", s.node);
    const fn = (ts.isFunctionDeclaration(s.node) ? s.node : (s.node as ts.VariableDeclaration).initializer) as Part["fn"];
    parts.set(s, { fn, takes: new Set(), gives: new Set(), asValue: s.reads.some((r) => !(ts.isCallExpression(r.parent) && r.parent.expression === r)), lifted: false });
  }
  for (let more = true; more;) {
    more = false;
    for (const [s, P] of parts) {
      const put = (set: Set<Name>, v: Name) => { if (!set.has(v) && !within(v.node, P.fn)) { set.add(v); more = true; } };
      for (const v of changing) { const gives = v.changes.some((c) => within(c.node, P.fn)); if (gives || v.reads.some((r) => within(r, P.fn))) put(P.takes, v); if (gives) put(P.gives, v); }
      for (const [t, Q] of parts) if (t.reads.some((r) => within(r, P.fn))) { if (t === s) open("a part that calls itself", s.node); Q.takes.forEach((v) => put(P.takes, v)); Q.gives.forEach((v) => put(P.gives, v)); }
    }
  }
  for (const P of parts.values()) { if (P.asValue && P.gives.size) open("hands the kit a part that changes names outside it", P.fn); P.lifted = P.takes.size > 0 && !P.asValue; }
  // The names outside n that running it changes.
  const changedBy = (n: ts.Node) => {
    const out = new Set<Name>();
    for (const v of changing) if (!within(v.node, n) && v.changes.some((c) => within(c.node, n))) out.add(v);
    for (const [t, P] of parts) if (P.gives.size && t.reads.some((r) => within(r, n))) for (const v of P.gives) if (!within(v.node, n)) out.add(v);
    return out;
  };
  const lifted = (n?: ts.Node) => { const s = n && ts.isCallExpression(n) && ts.isIdentifier(n.expression) ? nameOf.get(n.expression) : undefined, P = s && parts.get(s); return P?.lifted ? P : null; };
  const givesBack = (n?: ts.Node): n is ts.CallExpression => !!lifted(n)?.gives.size;

  // ---- writing it out ----
  let made = 0;
  const fresh = (s: Name | string, kind = "") => `${typeof s === "string" ? s : s.name}$${kind}${++made}`;
  const now = (env: Env, s: Name, n?: ts.Node) => env.get(s) ?? open("a part made before a name it reads", n);
  const between = (a: number, b: number) => text.slice(a, b);
  const changeable = (p: ts.BindingName, f: (s: Name, id: string) => void): void => { if (ts.isIdentifier(p)) f(nameOf.get(p)!, p.text); else for (const e of p.elements) if (!ts.isOmittedExpression(e)) changeable(e.name, f); };

  // An expression, with each changing name written as it is called here.
  function value(n: ts.Node, env: Env): string {
    if (ts.isIdentifier(n)) { const s = nameOf.get(n); if (!s || !changing.has(s)) return n.text; const v = now(env, s, n); return ts.isShorthandPropertyAssignment(n.parent) ? `${n.text}: ${v}` : v; }
    if (isFn(n)) { if (changedBy(n).size) open("hands the kit a formula or group that changes names outside it", n); return part(n as ts.ArrowFunction, env, null); }
    const t = targetOf(n);
    if (t) return field(n, t, env);
    if (ts.isRegularExpressionLiteral(n)) open("a pattern", n.parent);
    if (ts.isNewExpression(n)) open("new", n);
    if (ts.isCallExpression(n)) {
      if (ts.isPropertyAccessExpression(n.expression)) { const own = listCall(n, n.expression, env); if (own !== null) return own; }
      const P = lifted(n);
      if (P) { if (P.gives.size) open("a part that changes names outside it, called inside a formula", n); return `${n.expression.getText()}(${[...[...P.takes].map((v) => now(env, v, n)), ...n.arguments.map((a) => value(a, env))].join(", ")})`; }
    }
    let out = "", at = n.getStart();
    ts.forEachChild(n, (c) => { out += between(at, c.getStart()) + value(c, env); at = c.end; });
    return out + between(at, n.end);
  }
  // A field of the kit's record changed.
  function field(n: ts.Node, t: ts.Node, env: Env): string {
    if (!isAccess(t) || !isKits(nameOf.get(baseOf(t)))) return open("a name changed inside a formula", n);
    const key = ts.isPropertyAccessExpression(t) ? JSON.stringify(t.name.text) : value(t.argumentExpression, env), o = value(t.expression, env);
    if (isStep(n)) return ts.isPostfixUnaryExpression(n) || ts.isExpressionStatement(n.parent) ? `rowBump(${o}, ${key}, ${n.operator === K.PlusPlusToken ? 1 : -1})` : open("a field changed first and then read", n);
    const b = n as ts.BinaryExpression, op = b.operatorToken.getText().slice(0, -1);
    return `rowSet(${o}, ${key}, ${op ? `${value(t, env)} ${op} (${value(b.right, env)})` : value(b.right, env)})`;
  }
  // The list and text calls that need another form; null for any other.
  function listCall(n: ts.CallExpression, c: ts.PropertyAccessExpression, env: Env): string | null {
    const how = c.name.text, list = c.expression, [a, b] = n.arguments, args = () => n.arguments.map((x) => value(x, env)).join(", ");
    if (how === "replace" && a && b && ts.isRegularExpressionLiteral(a) && ts.isStringLiteralLike(b)) {   // (every one of a few characters replaced)
      const m = /^\/(\[([\w.]+)\]|(\w|\\\.))\/g$/.exec(a.text);
      if (m) return `rowSwap(${value(list, env)}, ${JSON.stringify((m[2] ?? m[3]).replace("\\", ""))}, ${b.getText()})`;
    }
    if (!CHANGES_LIST.has(how) || !ts.isIdentifier(baseOf(list))) return null;
    const s = nameOf.get(baseOf(list));
    if (s && changing.has(s)) {
      const lastRead = s.reads.every((r) => r.pos <= n.end) && !loopsRound(n).some((l) => !within(s.node, l));
      if (ts.isIdentifier(list) && (how === "reverse" || how === "sort") && lastRead) return `[...${value(list, env)}].${how}(${args()})`;
      return open("a list changed inside a formula", n);
    }
    if (!isKits(s)) return null;
    return how === "push" ? `rowAdd(${value(list, env)}, ${args()})` : open("a list of the kit's changed other than by adding", n);
  }
  function part(f: ts.FunctionDeclaration | ts.ArrowFunction, env: Env, P: Part | null): string {
    const e: Env = new Map(env), taken = P?.lifted ? [...P.takes].map((v) => { const q = fresh(v); e.set(v, q); return q; }) : [], gives = P?.lifted ? [...P.gives] : [];
    f.parameters.forEach((p) => changeable(p.name, (s, id) => e.set(s, id)));
    const inputs = [...taken, ...f.parameters.map((p) => pattern(p, e))].join(", ");
    if (!ts.isBlock(f.body!)) return gives.length ? `(${inputs}) => { ${giveBack(f.body as ts.Expression, e, { gives })} }` : `(${inputs}) => ${value(f.body!, e)}`;
    return `(${inputs}) => {\n${rows(f.body.statements, e, { gives }, gives.length ? (v) => `return [undefined, ${gives.map((s) => v.get(s)).join(", ")}];\n` : null)}}`;
  }
  // A pattern or an input, whose values left out may read changing names.
  function pattern(p: ts.Node, env: Env): string {
    let out = "", at = p.getStart();
    const w = (n: any): void => {
      if (ts.isIdentifier(n)) return;
      if (n.elements) { n.elements.forEach((e: ts.Node) => ts.isBindingElement(e) && w(e)); return; }
      w(n.name); if (n.initializer) { out += between(at, n.initializer.getStart()) + value(n.initializer, env); at = n.initializer.end; }
    };
    w(p); return out + between(at, p.end);
  }
  function giveBack(v: ts.Expression | undefined, env: Env, { gives }: Where): string {
    let before = "", got: string | null = null;
    if (givesBack(v)) { got = fresh("r"); before = callPart(v, env, got); }
    const given = got ?? (v ? value(v, env) : "undefined");
    return before + (gives.length ? `return [${given}, ${gives.map((s) => env.get(s)).join(", ")}];\n` : v ? `return ${given};\n` : "");
  }

  // ---- rows. Each leaves env as it stands after them. ----
  // (Whether rows leave the run they are in, by a return or by their loop's break or continue.)
  const leaves = (s: ts.Node) => { let y = false; const w = (c: ts.Node, inner: boolean): void => { if (y || isFn(c)) return; if (ts.isReturnStatement(c) || (!inner && (ts.isBreakStatement(c) || ts.isContinueStatement(c)))) { y = true; return; } ts.forEachChild(c, (d) => w(d, inner || isLoop(c))); }; w(s, false); return y; };
  const alwaysLeaves = (a: readonly ts.Statement[]): boolean => { const l = a[a.length - 1]; return !!l && (ts.isReturnStatement(l) || ts.isBreakStatement(l) || ts.isContinueStatement(l) || (ts.isBlock(l) && alwaysLeaves(l.statements)) || (ts.isIfStatement(l) && !!l.elseStatement && alwaysLeaves([l.thenStatement]) && alwaysLeaves([l.elseStatement]))); };
  function rows(list: readonly ts.Statement[], env: Env, at: Where, end: End): string {
    const a = [...list]; let out = "";
    for (const s of a) if (ts.isFunctionDeclaration(s)) out += partRow(nameOf.get(s.name!)!, env);
    for (let i = 0; i < a.length; i++) {
      const s = a[i];
      if (ts.isReturnStatement(s)) { if (at.loop) open("returns from inside a loop", s); return out + giveBack(s.expression, env, at); }
      if (ts.isContinueStatement(s)) return out + (end ? end(env) : "");
      if (ts.isBreakStatement(s)) return out + (end ? end(env) : "") + `${at.stop} = true;\n`;
      if (ts.isFunctionDeclaration(s) || ts.isEmptyStatement(s)) continue;
      if (ts.isIfStatement(s) && leaves(s)) {   // (what comes after goes into each branch that comes to its end)
        const rest = a.slice(i + 1), then = flat(s.thenStatement), or = flat(s.elseStatement), q = value(s.expression, env);
        if (!alwaysLeaves(then) && !alwaysLeaves(or) && rest.reduce((n, r) => n + r.end - r.pos, 0) > 1500) open("a jump out from deep inside a condition", s);
        const branch = (b: ts.Statement[]) => rows(alwaysLeaves(b) ? b : [...b, ...rest], new Map(env), at, end);
        return out + `if (${q}) {\n${branch(then)}} else {\n${branch(or)}}\n`;
      }
      if (ts.isBlock(s) && leaves(s)) { a.splice(i, 1, ...s.statements); i--; continue; }
      out += row(s, env, at);
    }
    return out + (end ? end(env) : "");
  }
  function row(s: ts.Statement, env: Env, at: Where): string {
    if (ts.isExpressionStatement(s)) return change(s.expression, env);
    if (ts.isVariableStatement(s)) return s.declarationList.declarations.map((d) => nameRow(d, env)).join("");
    if (ts.isIfStatement(s)) return choice(value(s.expression, env), flat(s.thenStatement), flat(s.elseStatement), env, changedBy(s), at);
    if (isLoop(s)) return loop(s, env);
    if (!ts.isBlock(s)) return open("a statement of another kind", s);
    const inner: Env = new Map(env), body = rows(s.statements, inner, at, null); let before = "", after = "";
    for (const v of changedBy(s)) if (env.has(v)) { const q = fresh(v, "p"); before += `let ${q};\n`; after += `${q} = ${inner.get(v)};\n`; env.set(v, q); }
    return `${before}{\n${body}${after}}\n`;
  }
  const partRow = (s: Name, env: Env) => { const P = parts.get(s)!; return `const ${s.name} = ${part(P.fn, env, P)};\n`; };
  const rename = (s: Name, env: Env, v: string) => { const q = fresh(s); env.set(s, q); return `const ${q} = ${v};\n`; };
  function nameRow(d: ts.VariableDeclaration, env: Env): string {
    const s = ts.isIdentifier(d.name) ? nameOf.get(d.name)! : null, v = d.initializer;
    if (s && parts.has(s)) return partRow(s, env);
    if (s && changing.has(s)) {
      if (givesBack(v)) { const r = fresh("r"), o = callPart(v, env, r); return o + rename(s, env, r); }
      if (v && isAssign(v)) { const o = change(v, env); return o + rename(s, env, value(v.left, env)); }
      return rename(s, env, v ? value(v, env) : "undefined");
    }
    if (givesBack(v)) return callPart(v, env, d.name.getText());
    if (!v) return open("a name with no value", d);
    const t = value(v, env); changeable(d.name, (q, id) => { if (changing.has(q)) env.set(q, id); });
    return `const ${pattern(d.name, env)} = ${t};\n`;
  }
  // A part called that changes names outside it: they come back beside its result.
  function callPart(n: ts.CallExpression, env: Env, result = ""): string {
    const P = lifted(n)!, args = [...[...P.takes].map((v) => now(env, v, n)), ...n.arguments.map((x) => value(x, env))];
    const back = [...P.gives].map((v) => { const q = fresh(v); env.set(v, q); return q; });
    return `const [${[result, ...back].join(", ")}] = ${n.expression.getText()}(${args.join(", ")});\n`;
  }
  // A list or record made again with one place different.
  const remake = (t: ts.Node, env: Env, v: string): string => (isAccess(t) ? remake(t.expression, env, `rowWith(${value(t.expression, env)}, ${ts.isPropertyAccessExpression(t) ? JSON.stringify(t.name.text) : value(t.argumentExpression, env)}, ${v})`) : v);
  // An expression run for what it changes.
  function change(n: ts.Expression, env: Env): string {
    if (ts.isParenthesizedExpression(n)) return change(n.expression, env);
    if (isComma(n)) return change(n.left, env) + change(n.right, env);
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === K.AmpersandAmpersandToken && changedBy(n.right).size) return choice(value(n.left, env), [n.right], [], env, changedBy(n.right), { gives: [] });
    const t = targetOf(n), s = t && nameOf.get(baseOf(t));
    if (t && ts.isArrayLiteralExpression(t)) {
      const v = value((n as ts.BinaryExpression).right, env), to = t.elements.map((e) => fresh(nameOf.get(e)!));
      t.elements.forEach((e, i) => env.set(nameOf.get(e)!, to[i]));
      return `const [${to.join(", ")}] = ${v};\n`;
    }
    if (t && s && changing.has(s)) {
      if (isStep(n)) return rename(s, env, remake(t, env, `${value(t, env)} ${n.operator === K.PlusPlusToken ? "+" : "-"} 1`));
      const b = n as ts.BinaryExpression, op = b.operatorToken.getText().slice(0, -1); let right = b.right, before = "";
      while (ts.isParenthesizedExpression(right)) right = right.expression;
      if (isAssign(right)) { before = change(right, env); right = right.left; }   // (a = b = c)
      if (givesBack(right)) { if (op) open("a part that changes names outside it, called inside a formula", n); const r = fresh("r"); before = callPart(right, env, r); return before + rename(s, env, remake(t, env, r)); }
      const v = value(right, env);
      return before + rename(s, env, remake(t, env, op ? `${value(t, env)} ${op} (${v})` : v));
    }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && CHANGES_LIST.has(n.expression.name.text)) {
      const list = n.expression.expression, q = nameOf.get(baseOf(list));
      if (q && changing.has(q)) {
        const L = value(list, env), a = n.arguments.map((x) => value(x, env)).join(", ");
        const v = ({ push: `[...${L}, ${a}]`, unshift: `[${a}, ...${L}]`, pop: `${L}.slice(0, -1)`, shift: `${L}.slice(1)`, sort: `[...${L}].sort(${a})`, reverse: `[...${L}].reverse()`, splice: `${L}.toSpliced(${a})` } as Record<string, string>)[n.expression.name.text];
        return rename(q, env, remake(list, env, v ?? open("a list filled", n)));
      }
    }
    return givesBack(n) ? callPart(n, env) : `${value(n, env)};\n`;
  }
  // Two branches, and each name they change as a choice between its two values.
  function choice(q: string, then: readonly ts.Node[], or: readonly ts.Node[], env: Env, changed: Set<Name>, at: Where): string {
    const L = [...changed].filter((v) => env.has(v)), to = L.map((v) => fresh(v, "p")), end: End = L.length ? (e) => L.map((v, i) => `${to[i]} = ${e.get(v)};\n`).join("") : null;
    const branch = (b: readonly ts.Node[]) => { const e: Env = new Map(env); if (b.length && !ts.isStatement(b[0])) return change(b[0] as ts.Expression, e) + (end ? end(e) : ""); return rows(b as ts.Statement[], e, at, end); };
    const a = branch(then), b = branch(or);
    L.forEach((v, i) => env.set(v, to[i]));
    return `${to.length ? `let ${to.join(", ")};\n` : ""}if (${q}) {\n${a}}${b ? ` else {\n${b}}` : ""}\n`;
  }
  function loop(s: ts.IterationStatement, env: Env): string {
    if (!ts.isForStatement(s) && !ts.isForOfStatement(s) && !ts.isWhileStatement(s)) return open("a loop of another kind", s);
    const body = flat(s.statement), carried = changedBy(s.statement), e: Env = new Map(env); let before = "", head = "", test: ts.Expression | undefined, step: ts.Expression | undefined, counted = false;
    if (ts.isForOfStatement(s)) {
      const d = (s.initializer as ts.VariableDeclarationList).declarations[0], list = value(s.expression, env);
      changeable(d.name, (q, id) => e.set(q, id)); for (const v of [...carried]) if (within(v.node, s)) carried.delete(v);
      head = `for (const ${pattern(d.name, e)} of ${list})`; counted = true;
    } else if (ts.isForStatement(s) && !uncounted.has(s)) {   // (a plain count: `i < n`, or `i < n && more`, whose second half can only end it)
      const D = s.initializer && ts.isVariableDeclarationList(s.initializer) ? s.initializer.declarations : []; let c = s.condition, more: ts.Expression | undefined;
      if (c && ts.isBinaryExpression(c) && c.operatorToken.kind === K.AmpersandAmpersandToken) { more = c.right; c = c.left; }
      const limit = c;
      if (limit && ts.isBinaryExpression(limit) && ["<", "<=", ">", ">="].includes(limit.operatorToken.getText()) && s.incrementor && !D.some((d) => changing.has(nameOf.get(d.name)!)) && ![...carried].some((v) => v.reads.some((r) => within(r, limit)))) {
        D.forEach((d) => e.set(nameOf.get(d.name)!, d.name.getText()));
        head = `for (let ${D.map((d) => `${d.name.getText()} = ${value(d.initializer!, env)}`).join(", ")}; ${value(limit, e)}; ${s.incrementor.getText()})`; test = more; counted = true;
      }
    }
    if (!counted) {   // (any other: a fixed number of turns, and `stop` for when it is over)
      if (ts.isForStatement(s)) {
        for (const d of s.initializer && ts.isVariableDeclarationList(s.initializer) ? s.initializer.declarations : []) { const v = nameOf.get(d.name)!; changing.add(v); before += rename(v, e, value(d.initializer!, e)); carried.add(v); }
        step = s.incrementor; test = s.condition;
        if (step) for (const v of changedBy(step)) if (!within(v.node, s)) carried.add(v);
      } else test = (s as ts.WhileStatement).expression;
    }
    const breaks = body.some((b) => some(b, ts.isBreakStatement, (c) => !isFn(c) && !isLoop(c)));
    const L = [...carried].filter((v) => e.has(v)), stop = breaks || test ? fresh("stop", "c") : null, held = L.map((v) => fresh(v, "c")), turn = L.map((v) => fresh(v));
    if (L.length || stop) before += `let ${[...L.map((v, i) => `${held[i]} = ${e.get(v)}`), ...(stop ? [`${stop} = false`] : [])].join(", ")};\n`;
    L.forEach((v, i) => e.set(v, turn[i]));
    if (!counted) { const t = fresh("turn"); head = `for (let ${t} = 0; ${t} < ${WHILE_TURNS}; ${t}++)`; }
    const stepped = (n: ts.Expression, v: Env): string => (isComma(n) ? stepped(n.left, v) + stepped(n.right, v) : change(n, v));
    const end: End = L.length || step ? (v) => (step ? stepped(step, v) : "") + L.map((x, i) => `${held[i]} = ${v.get(x)};\n`).join("") : null;
    const q = test ? value(test, e) : null, inner = rows(body, new Map(e), { loop: true, stop, gives: [] }, end);
    const all = L.map((_, i) => `const ${turn[i]} = ${held[i]};\n`).join("") + (q ? `if (${q}) {\n${inner}} else {\n${stop} = true;\n}\n` : inner);
    L.forEach((v, i) => { if (env.has(v)) env.set(v, held[i]); });
    return `${before}${head} {\n${stop ? `if (!${stop}) {\n${all}}\n` : all}}\n`;
  }
  return `const ${topName} = ${part(top, new Map(), null)}`;
}
