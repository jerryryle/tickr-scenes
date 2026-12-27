// Writes a design, its types stripped, or a constant the designs read, as table rows (src/rowcodes.ts). Each piece
// of the code is written as the row that does the same, so a design does from its table what it does as code. A
// field is set by a call (rows.ts rowSet, rowBump), and a `while` is a counted loop without a count of its own.
// Anything the rows have no code for throws Open.
import ts from "typescript";
import { ROW, ROW_BARRED, ROW_MATH, ROW_PAIR } from "../../src/rowcodes.ts";

export class Open extends Error { at = 0; }   // (at: where in the text)
export function open(why: string, n?: ts.Node): never { const e = new Open(n ? `${why}: ${n.getText().replace(/\s+/g, " ").slice(0, 100)}` : why); e.at = n?.getStart() ?? 0; throw e; }
export const parseJs = (text: string) => ts.createSourceFile("design.js", text, ts.ScriptTarget.ESNext, true, ts.ScriptKind.JS);

const K = ts.SyntaxKind, PAIRS = ROW_PAIR as readonly string[], MATHS = ROW_MATH as readonly string[];
// (The marks are never there: they only tell the type checker that an expression that is not one may still be any other of its kind.)
type Assign = ts.BinaryExpression & { readonly isAssign: true };
type Step = (ts.PrefixUnaryExpression | ts.PostfixUnaryExpression) & { readonly isStep: true };
const isAssign = (n: ts.Node): n is Assign => ts.isBinaryExpression(n) && n.operatorToken.kind >= K.FirstAssignment && n.operatorToken.kind <= K.LastAssignment;
const isStep = (n: ts.Node): n is Step => (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === K.PlusPlusToken || n.operator === K.MinusMinusToken);
const isAccess = (n: ts.Node): n is ts.PropertyAccessExpression | ts.ElementAccessExpression => ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n);
const bare = (e: ts.Expression): ts.Expression => (ts.isParenthesizedExpression(e) ? bare(e.expression) : e);
// What a byte or two of a table is: a code or a number itself, or a place in one of its lists, whose order is
// settled once every design is written (build.ts), the most used first.
export type ListName = "num" | "text" | "kit" | "field" | "method";
export type Mark = { n: number } | { list: ListName; of: string | number };

interface FrameOf { up: FrameOf | null; size: number }
interface Scope { frame: FrameOf; names: Map<string, number>; up: Scope | null }

export function encode(root: ts.Expression | ts.FunctionDeclaration): Mark[] {
  const out: Mark[] = [];
  const n = (v: number) => { out.push({ n: v }); }, code = (k: keyof typeof ROW) => n(ROW[k]), of = (list: ListName, v: string | number) => { out.push({ list, of: v }); };
  const named = (list: "field" | "method", k: string, at: ts.Node) => { if (ROW_BARRED.test(k)) open("a barred name", at); of(list, k); };

  // ---- names: the frame each is in, and its place there. Place 0 is the frame outside. ----
  let S: Scope = { frame: { up: null, size: 1 }, names: new Map(), up: null };
  const scoped = (frame: FrameOf, go: () => void) => { S = { frame, names: new Map(), up: S }; go(); S = S.up!; };
  const declare = (name: string) => { let s = S.names.get(name); if (s === undefined) S.names.set(name, s = S.frame.size++); return s; };
  const find = (name: string): [number, number] | null => {
    for (let s: Scope | null = S; s; s = s.up) if (s.names.has(name)) { let d = 0; for (let f = S.frame; f !== s.frame; f = f.up!) d++; return [d, s.names.get(name)!]; }
    return null;
  };
  const place = (id: ts.Node) => { const p = ts.isIdentifier(id) ? find(id.text) : null; if (!p) return open("changes something other than a name of its own", id); n(p[0]); n(p[1]); };
  const holdsPart = (s: ts.Node): boolean => ts.isFunctionLike(s) || !!ts.forEachChild(s, holdsPart);

  // ---- values ----
  function identifier(id: ts.Identifier) {
    if (id.text === "undefined") return code("UNDEFINED");
    const p = find(id.text);
    if (!p) { if (ROW_BARRED.test(id.text)) open("a barred name", id); if (/^pp(Lit)?Tile$/.test(id.text)) open("a printed picture, which takes its place in the atlas as the scene loads (popup-print.ts)", id); code("KIT"); of("kit", id.text); }
    else if (p[0]) { code("OUTER"); n(p[0]); n(p[1]); } else { code("LOCAL"); n(p[1]); }
  }
  const number = (v: number) => { if (!Number.isFinite(v)) open("a number past what a table holds"); if (v < 0 || Object.is(v, -0)) { code("MINUS"); number(-v); } else if (Number.isInteger(v) && v < 64) { code("INT"); n(v); } else { code("NUM"); of("num", v); } };
  const list = (a: readonly ts.Expression[]) => { n(a.length); for (const e of a) { if (ts.isSpreadElement(e)) { code("SPREAD"); value(e.expression); } else value(e); } };
  const mathOf = (e: ts.Node) => (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === "Math" && !find("Math") ? e.name.text : null);
  const math = (name: string) => { const i = MATHS.indexOf(name); if (i < 0) open(`Math.${name} is not in ROW_MATH`); n(i); };
  // (`a?.b.c` skips .c as well where a is missing, which the rows do not: only a `?.` at the end of a chain has a code.)
  const chained = (e: ts.Node): boolean => (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isCallExpression(e)) && (!!e.questionDotToken || chained(e.expression));
  const link = (e: ts.Expression) => { if (chained(e)) open("a chain goes on after ?.", e.parent); value(e); };
  function value(e: ts.Expression): void {
    if (ts.isParenthesizedExpression(e)) return value(e.expression);
    if (ts.isNumericLiteral(e)) return number(+e.text);
    if (ts.isIdentifier(e)) return identifier(e);
    if (ts.isStringLiteralLike(e)) { code("TEXT"); return of("text", e.text); }
    if (e.kind === K.TrueKeyword) return code("TRUE");
    if (e.kind === K.FalseKeyword) return code("FALSE");
    if (e.kind === K.NullKeyword) return code("NULL");
    if (ts.isVoidExpression(e)) { n(ROW.PAIR + PAIRS.indexOf(",")); value(e.expression); return code("UNDEFINED"); }
    if (ts.isArrayLiteralExpression(e)) { code("LIST"); return list(e.elements); }
    if (ts.isConditionalExpression(e)) { code("CHOICE"); value(e.condition); value(e.whenTrue); return value(e.whenFalse); }
    if (ts.isTypeOfExpression(e)) { code("TYPE_OF"); return value(e.expression); }
    if (ts.isTemplateExpression(e)) { code("WORDS"); n(e.templateSpans.length); of("text", e.head.text); for (const s of e.templateSpans) { value(s.expression); of("text", s.literal.text); } return; }
    if (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) return part(e);
    if (ts.isObjectLiteralExpression(e)) return record(e);
    if (isAssign(e)) return assign(e);
    if (isStep(e)) return step(e);
    if (ts.isPrefixUnaryExpression(e)) {
      if (e.operator === K.MinusToken && ts.isNumericLiteral(e.operand)) return number(-e.operand.text);
      code(e.operator === K.MinusToken ? "MINUS" : e.operator === K.ExclamationToken ? "NOT" : e.operator === K.PlusToken ? "PLUS" : "FLIP"); return value(e.operand);
    }
    if (ts.isPropertyAccessExpression(e)) {
      const m = mathOf(e); if (m) { code("MATH_FN"); return math(m); }
      code(e.questionDotToken ? "FIELD_IF" : "FIELD"); named("field", e.name.text, e); return link(e.expression);
    }
    if (ts.isElementAccessExpression(e)) { code(e.questionDotToken ? "ITEM_IF" : "ITEM"); link(e.expression); return value(e.argumentExpression); }
    if (ts.isCallExpression(e)) {
      const f = e.expression, m = mathOf(f);
      if (m) { code("MATH"); math(m); return list(e.arguments); }
      if (ts.isPropertyAccessExpression(f)) {
        const [a, b] = e.arguments, few = f.name.text === "replace" && a && b && ts.isRegularExpressionLiteral(a) && ts.isStringLiteralLike(b) ? /^\/(?:\[([\w.]+)\]|(\w|\\\.))\/g$/.exec(a.text) : null;
        if (few) { call("rowSwap", 3); value(f.expression); code("TEXT"); of("text", (few[1] ?? few[2]).replace("\\", "")); return value(b); }   // (every one of a few characters replaced)
        if (e.questionDotToken || f.questionDotToken) { code("METHOD_IF"); n(e.questionDotToken ? 2 : 1); } else code("METHOD");
        named("method", f.name.text, f); link(f.expression); return list(e.arguments);
      }
      if (ts.isElementAccessExpression(f) && chained(f)) open("a chain goes on after ?.", e);
      code(e.questionDotToken ? "CALL_IF" : "CALL"); value(f); return list(e.arguments);
    }
    if (ts.isBinaryExpression(e)) {
      pair(e.operatorToken.getText(), e); value(e.left); return value(e.right);
    }
    open(`no row for ${K[e.kind]}`, e);
  }
  // ---- what changes ----
  const call = (name: string, inputs: number) => { code("CALL"); code("KIT"); of("kit", name); n(inputs); };
  const key = (t: ts.PropertyAccessExpression | ts.ElementAccessExpression) => { if (ts.isElementAccessExpression(t)) return value(t.argumentExpression); if (ROW_BARRED.test(t.name.text)) open("a barred name", t); code("TEXT"); of("text", t.name.text); };
  const acts = (e: ts.Node): boolean => ts.isCallExpression(e) || isAssign(e) || isStep(e) || !!ts.forEachChild(e, acts);
  const unread = (e: ts.Node): boolean => { const p = e.parent; return ts.isExpressionStatement(p) || (ts.isForStatement(p) && p.incrementor === e) || ((ts.isParenthesizedExpression(p) || (ts.isBinaryExpression(p) && p.operatorToken.kind === K.CommaToken)) && unread(p)); };
  const pair = (s: string, at: ts.Node) => { const i = PAIRS.indexOf(s); if (s === "&&" || s === "||" || s === "??") code(s === "&&" ? "AND" : s === "||" ? "OR" : "ELSE"); else if (i >= 0) n(ROW.PAIR + i); else open(`the operator ${s}`, at); };
  function assign(e: Assign): void {
    const how = e.operatorToken.getText().slice(0, -1), t = bare(e.left);
    if (ts.isIdentifier(t)) { code("PUT"); place(t); if (how) { pair(how, e); identifier(t); } return value(e.right); }
    if (!isAccess(t)) return open("sets several things at once inside a formula", e);
    if (how && acts(t)) { if (how !== "+" || !unread(e) || acts(e.right)) open("a field found by a call, changed and read", e); call("rowBump", 3); value(t.expression); key(t); return value(e.right); }
    call("rowSet", 3); value(t.expression); key(t); if (how) { pair(how, e); value(t); } value(e.right);
  }
  function step(e: Step): void {
    const t = bare(e.operand), down = e.operator === K.MinusMinusToken, before = ts.isPostfixUnaryExpression(e);
    if (ts.isIdentifier(t)) { code("STEP"); place(t); return n((down ? 1 : 0) + (before ? 2 : 0)); }
    if (!isAccess(t)) return open("steps something other than a name or a field", e);
    if (before || unread(e)) { call("rowBump", 3); value(t.expression); key(t); return number(down ? -1 : 1); }
    if (acts(t)) open("a field found by a call, changed and read", e);
    call("rowSet", 3); value(t.expression); key(t); n(ROW.PAIR + PAIRS.indexOf(down ? "-" : "+")); value(t); number(1);
  }

  function record(e: ts.ObjectLiteralExpression) {
    code("RECORD"); n(e.properties.length);
    for (const p of e.properties) {
      if (ts.isSpreadAssignment(p)) { code("SPREAD"); value(p.expression); continue; }
      if (ts.isPropertyAssignment(p) && ts.isComputedPropertyName(p.name)) { code("KEY_OF"); value(p.name.expression); value(p.initializer); continue; }
      code("KEY");
      if (ts.isShorthandPropertyAssignment(p)) { named("field", p.name.text, p); identifier(p.name); }
      else if (ts.isPropertyAssignment(p)) { named("field", (p.name as ts.Identifier).text, p); value(p.initializer); }
      else if (ts.isMethodDeclaration(p)) { named("field", (p.name as ts.Identifier).text, p); part(p); }
      else open("a record's entry of another kind", p);
    }
  }
  function pattern(p: ts.BindingName): void {
    if (ts.isIdentifier(p)) { code("NAME"); return n(declare(p.text)); }
    const items = ts.isArrayBindingPattern(p); code(items ? "ITEMS" : "FIELDS"); n(p.elements.length);
    for (const e of p.elements) {
      if (ts.isOmittedExpression(e)) { code("HOLE"); continue; }
      if (!items) { if (e.dotDotDotToken) open("the rest of a record", e); named("field", ((e.propertyName ?? e.name) as ts.Identifier).text, e); } else if (e.dotDotDotToken) code("REST");
      if (e.initializer) { code("DEFAULT"); pattern(e.name); value(e.initializer); } else pattern(e.name);
    }
  }
  function part(f: ts.ArrowFunction | ts.FunctionExpression | ts.FunctionDeclaration | ts.MethodDeclaration) {
    if (f.asteriskToken || (f.modifiers?.length && f !== root)) open("a part of another kind", f);
    code("PART"); n(f.parameters.length); const size = { n: 0 }, frame: FrameOf = { up: S.frame, size: 1 }; out.push(size);
    scoped(frame, () => {
      const at = f.parameters.map((p) => (ts.isIdentifier(p.name) ? declare(p.name.text) : frame.size++));   // (an input taken apart still has a place)
      f.parameters.forEach((p, i) => {
        if (p.dotDotDotToken) { if (!ts.isIdentifier(p.name)) open("a rest input taken apart", p); return code("REST"); }
        if (ts.isIdentifier(p.name)) { if (!p.initializer) return code("NONE"); code("DEFAULT"); code("NAME"); n(at[i]); return value(p.initializer); }
        if (p.initializer) { code("DEFAULT"); pattern(p.name); value(p.initializer); } else pattern(p.name);
      });
      if (ts.isBlock(f.body!)) group(f.body.statements); else { code("RETURN"); value(f.body!); }
    });
    size.n = frame.size;
  }

  // ---- rows ----
  function group(rows: readonly ts.Statement[]) {
    // (Every name of the group first: a part may read one named after it. The named parts are made first, since a row before one may call it.)
    const declareAll = (p: ts.BindingName): void => { if (ts.isIdentifier(p)) declare(p.text); else for (const e of p.elements) if (!ts.isOmittedExpression(e)) declareAll(e.name); };
    const parts = rows.filter(ts.isFunctionDeclaration), rest = rows.filter((s) => !ts.isFunctionDeclaration(s) && !ts.isEmptyStatement(s));
    parts.forEach((s) => declare(s.name!.text));
    for (const s of rest) if (ts.isVariableStatement(s)) s.declarationList.declarations.forEach((d) => declareAll(d.name));
    code("GROUP"); n(parts.length + rest.length);
    for (const s of parts) { code("LET"); n(declare(s.name!.text)); part(s); }
    rest.forEach(row);
  }
  const lets = (l: ts.VariableDeclarationList) => {
    if (!(l.flags & ts.NodeFlags.BlockScoped)) open("a `var`: write const or let", l);
    n(l.declarations.length);
    for (const d of l.declarations) {
      if (!ts.isIdentifier(d.name)) { code("TAKE"); value(d.initializer!); pattern(d.name); continue; }
      const s = declare(d.name.text); code("LET"); n(s); if (d.initializer) value(d.initializer); else code("UNDEFINED");
    }
  };
  const alone = (s: ts.Statement) => scoped(S.frame, () => row(s));
  function row(s: ts.Statement): void {
    if (ts.isExpressionStatement(s)) {
      const e = bare(s.expression);
      if (isAssign(e) && ts.isArrayLiteralExpression(e.left)) return takes(e, e.left);
      code("DO"); return value(e);
    }
    if (ts.isVariableStatement(s)) { code("GROUP"); return lets(s.declarationList); }
    if (ts.isBlock(s)) return scoped(S.frame, () => group(s.statements));
    if (ts.isIfStatement(s)) { code(s.elseStatement ? "IF_ELSE" : "IF"); value(s.expression); alone(s.thenStatement); if (s.elseStatement) alone(s.elseStatement); return; }
    if (ts.isReturnStatement(s)) { if (!s.expression) return code("RETURN_NONE"); code("RETURN"); return value(s.expression); }
    if (ts.isForOfStatement(s)) return each(s);
    if (ts.isForStatement(s)) return counted(s);
    if (ts.isWhileStatement(s)) { code("COUNT"); n(0); value(s.expression); code("UNDEFINED"); return turn(s.statement, []); }
    if (ts.isBreakStatement(s) && !s.label) return code("BREAK");
    if (ts.isContinueStatement(s) && !s.label) return code("CONTINUE");
    open(`no row for ${K[s.kind]}`, s);
  }
  // [a, b] = …, of names of this part.
  function takes(e: Assign, to: ts.ArrayLiteralExpression) {
    code("TAKE"); value(e.right); code("ITEMS"); n(to.elements.length);
    for (const t of to.elements) { const p = ts.isIdentifier(t) ? find(t.text) : null; if (!p || p[0]) return open("sets several things at once, some of them outside it", e); code("NAME"); n(p[1]); }
  }
  function each(s: ts.ForOfStatement) {
    code("EACH"); value(s.expression); const name = (s.initializer as ts.VariableDeclarationList).declarations[0].name;
    if (!holdsPart(s.statement) && !holdsPart(name)) { code("NONE"); return scoped(S.frame, () => { pattern(name); row(s.statement); }); }
    code("SCOPE"); const size = { n: 0 }, frame: FrameOf = { up: S.frame, size: 1 }; out.push(size);
    scoped(frame, () => { pattern(name); row(s.statement); }); size.n = frame.size;
  }
  function counted(s: ts.ForStatement) {
    const lead = s.initializer; if (lead && !ts.isVariableDeclarationList(lead)) return open("a loop whose count is named before it", s);
    const own = lead ? lead.declarations.map((d) => d.name) : []; if (!own.every(ts.isIdentifier)) return open("a loop whose count is taken apart", s);
    // (A part in the loop's head would see the count as it is when the part is called, and not as it was in the part's own turn.)
    const names = new Set(own.map((d) => d.text)), sees = (e: ts.Node): boolean => (ts.isIdentifier(e) && names.has(e.text)) || !!ts.forEachChild(e, sees), late = (e: ts.Node): boolean => (ts.isFunctionLike(e) ? sees(e) : !!ts.forEachChild(e, late));
    for (const e of [lead, s.condition, s.incrementor]) if (e && late(e)) open("a part in a loop's head that uses the loop's count", e);
    scoped(S.frame, () => {
      code("COUNT"); if (lead) lets(lead); else n(0);
      if (s.condition) value(s.condition); else code("TRUE");
      if (s.incrementor) value(s.incrementor); else code("UNDEFINED");
      turn(s.statement, own.map((d) => d.text));
    });
  }
  // A counted loop's body, a frame of its own to each turn where it makes parts, which may outlive the turn.
  function turn(body: ts.Statement, own: string[]) {
    if (!holdsPart(body)) { code("NONE"); return alone(body); }
    code("SCOPE"); const size = { n: 0 }, frame: FrameOf = { up: S.frame, size: 1 }, from = own.map((d) => find(d)![1]); out.push(size); n(own.length); from.forEach(n);
    scoped(frame, () => { own.forEach(declare); row(body); }); size.n = frame.size;
  }
  if (ts.isFunctionDeclaration(root)) part(root); else value(root);
  return out;
}
