// Writes a design that close.ts has rewritten, or a constant the designs read, as table rows (src/rowcodes.ts).
// Anything the rows have no code for throws Open, and what holds it stays in the scene as code.
import ts from "typescript";
import { ROW, ROW_BARRED, ROW_MATH, ROW_PAIR } from "../../src/rowcodes.ts";
import { isAssign, isStep, open } from "./close.ts";

const K = ts.SyntaxKind, PAIRS = ROW_PAIR as readonly string[], MATHS = ROW_MATH as readonly string[];
// What a byte or two of a table is: a code or a number itself, or a place in one of its lists, whose order is
// settled once every design is written (build.ts), the most used first.
export type ListName = "num" | "text" | "kit" | "field" | "method";
export type Mark = { n: number } | { list: ListName; of: string | number };

interface FrameOf { up: FrameOf | null; size: number }
interface Scope { frame: FrameOf; names: Map<string, number>; up: Scope | null }

export function encode(root: ts.Expression): Mark[] {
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
    if (!p) { if (ROW_BARRED.test(id.text)) open("a barred name", id); code("KIT"); of("kit", id.text); }
    else if (p[0]) { code("OUTER"); n(p[0]); n(p[1]); } else { code("LOCAL"); n(p[1]); }
  }
  const number = (v: number) => { if (v < 0 || Object.is(v, -0)) { code("MINUS"); number(-v); } else if (Number.isInteger(v) && v < 64) { code("INT"); n(v); } else { code("NUM"); of("num", v); } };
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
    if (ts.isPrefixUnaryExpression(e) && !isStep(e)) {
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
        if (e.questionDotToken || f.questionDotToken) { code("METHOD_IF"); n(e.questionDotToken ? 2 : 1); } else code("METHOD");
        named("method", f.name.text, f); link(f.expression); return list(e.arguments);
      }
      if (ts.isElementAccessExpression(f) && chained(f)) open("a chain goes on after ?.", e);
      code(e.questionDotToken ? "CALL_IF" : "CALL"); value(f); return list(e.arguments);
    }
    if (ts.isBinaryExpression(e) && !isAssign(e)) {
      const s = e.operatorToken.getText(), pair = PAIRS.indexOf(s);
      if (s === "&&" || s === "||" || s === "??") code(s === "&&" ? "AND" : s === "||" ? "OR" : "ELSE"); else if (pair >= 0) n(ROW.PAIR + pair); else open(`the operator ${s}`, e);
      value(e.left); return value(e.right);
    }
    open(`no row for ${K[e.kind]}`, e);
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
  function part(f: ts.ArrowFunction | ts.FunctionExpression | ts.MethodDeclaration) {
    if (f.asteriskToken || f.modifiers?.length) open("a part of another kind", f);
    code("PART"); n(f.parameters.length); const size = { n: 0 }, frame: FrameOf = { up: S.frame, size: 1 }; out.push(size);
    scoped(frame, () => {
      const at = f.parameters.map((p) => (ts.isIdentifier(p.name) ? declare(p.name.text) : frame.size++));   // (an input taken apart still has a place)
      f.parameters.forEach((p, i) => {
        if (p.dotDotDotToken) { if (!ts.isIdentifier(p.name)) open("a rest input taken apart", p); return code("REST"); }
        if (ts.isIdentifier(p.name)) { if (!p.initializer) return code("NONE"); code("DEFAULT"); code("NAME"); n(at[i]); return value(p.initializer); }
        if (p.initializer) { code("DEFAULT"); pattern(p.name); value(p.initializer); } else pattern(p.name);
      });
      if (ts.isBlock(f.body!)) group(f.body.statements, false); else { code("RETURN"); value(f.body!); }
    });
    size.n = frame.size;
  }

  // ---- rows ----
  function group(rows: readonly ts.Statement[], loop: boolean) {
    // (Every name of the group first: a part may read one named after it.)
    const declareAll = (p: ts.BindingName): void => { if (ts.isIdentifier(p)) declare(p.text); else for (const e of p.elements) if (!ts.isOmittedExpression(e)) declareAll(e.name); };
    for (const s of rows) if (ts.isVariableStatement(s)) s.declarationList.declarations.forEach((d) => declareAll(d.name));
    code("GROUP"); n(rows.length); rows.forEach((s) => row(s, loop));
  }
  const lets = (l: ts.VariableDeclarationList) => {
    n(l.declarations.length);
    for (const d of l.declarations) {
      if (!ts.isIdentifier(d.name)) { code("TAKE"); value(d.initializer!); pattern(d.name); continue; }
      const s = declare(d.name.text); code("LET"); n(s); if (d.initializer) value(d.initializer); else code("UNDEFINED");
    }
  };
  const alone = (s: ts.Statement, loop: boolean) => scoped(S.frame, () => row(s, loop));
  // (The names close.ts fills: x$p3 and x$c4.)
  const isFilled = (e: ts.Expression): e is ts.BinaryExpression => isAssign(e) && e.operatorToken.kind === K.EqualsToken && ts.isIdentifier(e.left) && /\$[pc]\d+$/.test(e.left.text);
  function row(s: ts.Statement, loop: boolean): void {
    if (ts.isExpressionStatement(s)) { code("DO"); if (!isFilled(s.expression)) return value(s.expression); code("PUT"); place(s.expression.left); return value(s.expression.right); }
    if (ts.isVariableStatement(s)) { code("GROUP"); return lets(s.declarationList); }
    if (ts.isBlock(s)) return scoped(S.frame, () => group(s.statements, loop));
    if (ts.isIfStatement(s)) { code(s.elseStatement ? "IF_ELSE" : "IF"); value(s.expression); alone(s.thenStatement, loop); if (s.elseStatement) alone(s.elseStatement, loop); return; }
    if (ts.isReturnStatement(s)) { if (loop) open("returns from inside a loop", s); if (!s.expression) return code("RETURN_NONE"); code("RETURN"); return value(s.expression); }
    if (ts.isForOfStatement(s)) return each(s);
    if (ts.isForStatement(s)) return counted(s);
    open(`no row for ${K[s.kind]}`, s);
  }
  function each(s: ts.ForOfStatement) {
    code("EACH"); value(s.expression); const name = (s.initializer as ts.VariableDeclarationList).declarations[0].name;
    if (!holdsPart(s.statement)) { code("NONE"); return scoped(S.frame, () => { pattern(name); row(s.statement, true); }); }
    code("SCOPE"); const size = { n: 0 }, frame: FrameOf = { up: S.frame, size: 1 }; out.push(size);
    scoped(frame, () => { pattern(name); row(s.statement, true); }); size.n = frame.size;
  }
  // The step of a loop's count, the only place a name's own value moves on.
  function step(e: ts.Expression): void {
    if (ts.isBinaryExpression(e) && e.operatorToken.kind === K.CommaToken) { n(ROW.PAIR + PAIRS.indexOf(",")); step(e.left); return step(e.right); }
    if (isStep(e)) { code("STEP"); place(e.operand); return n((e.operator === K.PlusPlusToken ? 0 : 1) + (ts.isPostfixUnaryExpression(e) ? 2 : 0)); }
    if (!isAssign(e) || !ts.isIdentifier(e.left)) return open("a count stepped another way", e);
    const how = e.operatorToken.getText().slice(0, -1); code("PUT"); place(e.left);
    if (how) { n(ROW.PAIR + PAIRS.indexOf(how)); value(e.left); }
    value(e.right);
  }
  function counted(s: ts.ForStatement) {
    if (!s.initializer || !ts.isVariableDeclarationList(s.initializer) || !s.condition || !s.incrementor) return open("a loop without a count", s);
    const lead = s.initializer, own = lead.declarations;
    scoped(S.frame, () => {
      code("COUNT"); lets(lead); value(s.condition!); step(s.incrementor!);
      if (!holdsPart(s.statement)) { code("NONE"); return alone(s.statement, true); }
      code("SCOPE"); const size = { n: 0 }, frame: FrameOf = { up: S.frame, size: 1 }, from = own.map((d) => find((d.name as ts.Identifier).text)![1]); out.push(size); n(own.length); from.forEach(n);
      scoped(frame, () => { own.forEach((d) => declare((d.name as ts.Identifier).text)); row(s.statement, true); }); size.n = frame.size;
    });
  }
  value(root);
  return out;
}
