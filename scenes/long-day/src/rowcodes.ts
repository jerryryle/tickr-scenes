// The codes of the row tables: what tools/rows/encode.ts writes for each design and rows.ts reads. Each code is
// a byte, followed by what the comment beside it names, in that order. A row's own numbers and list places take
// one byte below 224 and two above. (Imports nothing, so Node runs it as it is.)
//
// The set is kept small on purpose: it covers what many designs do, and a design that needs something rarer is
// written another way or gets it from the kit. There is no code for a class, a text pattern or an assignment to a
// field (rows.ts rowSet sets one, and checks its name), and rows.ts limits the turns of every counted loop.
export const ROW = {
  // Values.
  NUM: 0,       // place in the table's numbers
  INT: 1,       // the whole number itself, under 64
  TEXT: 2,      // place in the table's texts
  TRUE: 3, FALSE: 4, NULL: 5, UNDEFINED: 6,
  LOCAL: 7,     // place in this frame
  OUTER: 8,     // how many frames out, place in that frame
  KIT: 9,       // place in the table's outside names: something of the kit, or another design
  FIELD: 10,    // field name, value
  ITEM: 11,     // value, index
  CHOICE: 12,   // condition, value if so, value if not
  AND: 13, OR: 14, ELSE: 15,   // two values (ELSE is `??`)
  CALL: 16,     // function, list
  METHOD: 17,   // method name, value, list
  MATH: 18,     // place in ROW_MATH, list
  MATH_FN: 19,  // place in ROW_MATH: the function itself, or the constant
  RECORD: 20,   // count, then for each KEY, KEY_OF or SPREAD
  LIST: 21,     // list
  SPREAD: 22,   // value (within a list or a record)
  WORDS: 23,    // count, text, then count times: value, text
  PART: 24,     // inputs, frame size, a pattern for each input (NONE for a plain one), then RETURN or a row
  PUT: 25,      // frames out, place, value: a name given a new value
  STEP: 26,     // frames out, place, how (1 down, 2 the value before): a name moved on by one
  TYPE_OF: 27,  // value
  FIELD_IF: 28, ITEM_IF: 29,   // as FIELD and ITEM, undefined where the value is missing (`?.`)
  METHOD_IF: 30,   // 1 where the value may be missing or 2 where the method may be, then as METHOD
  CALL_IF: 31,  // as CALL, undefined where there is no function
  MINUS: 32, NOT: 33, PLUS: 34, FLIP: 35,   // value
  KEY: 36,      // field name, value
  KEY_OF: 37,   // value, value
  // Rows.
  DO: 40,       // value, for what drawing it does
  LET: 41,      // place, value
  TAKE: 42,     // value, pattern
  GROUP: 43,    // count, rows
  IF: 44,       // condition, row
  IF_ELSE: 45,  // condition, row, row
  COUNT: 46,    // the count's LETs (count, rows), condition, step, body
  EACH: 47,     // list, frame (SCOPE and its size, or NONE), pattern, row
  RETURN: 48,   // value
  RETURN_NONE: 49,
  BREAK: 50, CONTINUE: 51,   // of the loop they are in
  // Patterns, which take a value apart into names.
  NAME: 60,     // place
  ITEMS: 61,    // count, patterns (HOLE for one passed over)
  FIELDS: 62,   // count, then for each: field name, pattern
  DEFAULT: 63,  // pattern, value
  REST: 64,     // (before a pattern or an input) what is left
  HOLE: 65,
  SCOPE: 66,    // a loop's body with parts in it, which gets a frame a turn
  NONE: 67,
  PAIR: 80,     // and up: ROW_PAIR's operators, each of two values
} as const;
export const ROW_PAIR = ["+", "-", "*", "/", "%", "**", "<", ">", "<=", ">=", "===", "!==", "==", "!=", "&", "|", "^", "<<", ">>", ">>>", ","] as const;
export const ROW_MATH = ["PI", "SQRT2", "abs", "acos", "asin", "atan", "atan2", "cbrt", "ceil", "cos", "exp", "floor", "hypot", "log", "log2", "max", "min", "pow", "round", "sign", "sin", "sqrt", "tan", "tanh", "trunc"] as const;
// Names through which a value reaches the engine's own workings, and from there the compiler. No table may name
// one as a field, a method or a text key (tools/rows/build.ts, rows.ts).
export const ROW_BARRED = /^(constructor|prototype|caller|callee|arguments|call|apply|bind|eval|Function|Reflect|Proxy|globalThis|window|process|require|defineProperty|defineProperties|setPrototypeOf|getPrototypeOf|getOwnPropertyDescriptors?|__\w+__)$/;
