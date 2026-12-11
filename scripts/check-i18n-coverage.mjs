#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function loadTypeScript() {
  const candidates = [
    path.resolve("apps/web/node_modules/typescript"),
    path.resolve("apps/desktop/node_modules/typescript"),
    path.resolve("apps/image/node_modules/typescript"),
    path.resolve("apps/studio/node_modules/typescript"),
    path.resolve("node_modules/typescript"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return require(candidate);
    }
  }
  return require("typescript");
}

const ts = loadTypeScript();
const strict = process.argv.includes("--strict");

const DEFAULT_ROOTS = [
  "apps/web/src",
  "apps/desktop/src",
  "apps/image/src",
  "apps/studio/src",
  "packages/ui/src",
  "packages/i18n/src",
];

const roots = (process.env.I18N_ROOT ? [process.env.I18N_ROOT] : DEFAULT_ROOTS).map((dir) =>
  path.resolve(dir),
);
const displayBase = process.env.I18N_ROOT ? roots[0] : process.cwd();
const localePath = path.resolve(process.env.I18N_LOCALE ?? "packages/i18n/src/locales/zh-CN.json");
const rawLocale = fs.readFileSync(localePath, "utf8");

function findDuplicateJsonKeys(filePath, rawText) {
  const jsonSourceFile = ts.parseJsonText(filePath, rawText);
  const seen = new Set();
  const duplicates = [];
  const topExpression = jsonSourceFile.statements[0]?.expression;
  if (topExpression && ts.isObjectLiteralExpression(topExpression)) {
    for (const prop of topExpression.properties) {
      if (ts.isPropertyAssignment(prop) && ts.isStringLiteral(prop.name)) {
        const key = prop.name.text;
        if (seen.has(key)) {
          duplicates.push(key);
        } else {
          seen.add(key);
        }
      }
    }
  }
  return duplicates;
}

const duplicateKeys = findDuplicateJsonKeys(localePath, rawLocale);
const zh = JSON.parse(rawLocale);

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  const files = [];
  for (const name of fs.readdirSync(directory)) {
    const full = path.join(directory, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) files.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(name) && !/\.d\.ts$/.test(name)) files.push(full);
  }
  return files;
}

function isExcluded(file) {
  return (
    /\.(test|spec)\.(ts|tsx)$/.test(file) ||
    file.includes(`${path.sep}__tests__${path.sep}`) ||
    file.includes(`${path.sep}test${path.sep}`) ||
    file.includes(`${path.sep}src${path.sep}i18n${path.sep}`)
  );
}

const usedKeys = new Map();
const dynamicCalls = [];
const jsxAttrWarnings = [];

const TRANSLATION_IDENTIFIERS = new Set(["t", "tr", "ti", "i18nT", "translateNode"]);
const UI_ATTRS = new Set(["aria-label", "title", "placeholder", "label"]);

function isTranslationCallee(expression) {
  if (ts.isIdentifier(expression)) {
    return TRANSLATION_IDENTIFIERS.has(expression.text);
  }
  if (
    ts.isPropertyAccessExpression(expression) &&
    ts.isIdentifier(expression.expression) &&
    expression.expression.text === "i18n" &&
    expression.name.text === "t"
  ) {
    return true;
  }
  return false;
}

function relPath(file) {
  return path.relative(displayBase, file).split(path.sep).join("/");
}

function recordDynamic(file, sourceFile, node) {
  dynamicCalls.push({
    file: relPath(file),
    line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
    text: node.getText(sourceFile).slice(0, 160),
  });
}

function hasEnglishWords(text) {
  const trimmed = text.trim();
  if (!trimmed || /^(https?:\/\/|\/|\.\/|\.\.\/)/.test(trimmed)) return false;
  return /[A-Za-z]{2,}/.test(trimmed);
}

function inspectUiAttr(file, sourceFile, node) {
  if (!ts.isJsxAttribute(node) || !ts.isIdentifier(node.name) || !node.initializer) return;
  const attrName = node.name.text;
  if (!UI_ATTRS.has(attrName)) return;

  let warningText = null;
  if (ts.isStringLiteral(node.initializer)) {
    if (hasEnglishWords(node.initializer.text)) {
      warningText = node.initializer.text;
    }
  } else if (ts.isJsxExpression(node.initializer) && node.initializer.expression) {
    const expr = node.initializer.expression;
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
      if (hasEnglishWords(expr.text)) {
        warningText = expr.text;
      }
    } else if (ts.isTemplateExpression(expr)) {
      const staticChunks = [
        expr.head.text,
        ...expr.templateSpans.map((span) => span.literal.text),
      ];
      if (staticChunks.some((chunk) => hasEnglishWords(chunk))) {
        warningText = expr.getText(sourceFile).slice(0, 160);
      }
    }
  }

  if (warningText !== null) {
    jsxAttrWarnings.push({
      file: relPath(file),
      line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
      attr: attrName,
      text: warningText,
    });
  }
}

function visit(file, sourceFile, node) {
  if (ts.isCallExpression(node) && isTranslationCallee(node.expression) && node.arguments.length > 0) {
    const argument = node.arguments[0];
    if (ts.isStringLiteral(argument) || ts.isNoSubstitutionTemplateLiteral(argument)) {
      const relative = relPath(file);
      const current = usedKeys.get(argument.text) ?? { count: 0, files: new Set() };
      current.count += 1;
      current.files.add(relative);
      usedKeys.set(argument.text, current);
    } else {
      recordDynamic(file, sourceFile, node);
    }
  }
  inspectUiAttr(file, sourceFile, node);
  ts.forEachChild(node, (child) => visit(file, sourceFile, child));
}

for (const root of roots) {
  for (const file of walk(root).filter((file) => !isExcluded(file))) {
    const sourceFile = ts.createSourceFile(
      file,
      fs.readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    visit(file, sourceFile, sourceFile);
  }
}

function checkIndexHtmlFiles() {
  const htmlFiles = [
    "apps/web/index.html",
    "apps/image/index.html",
    "apps/studio/index.html",
  ];
  const warnings = [];
  for (const rel of htmlFiles) {
    const full = path.resolve(rel);
    if (!fs.existsSync(full)) continue;
    const html = fs.readFileSync(full, "utf8");
    const langMatch = html.match(/<html\b[^>]*\blang=["']([^"']+)["']/i);
    const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
    const lang = langMatch?.[1] ?? "(missing)";
    const title = titleMatch?.[1]?.trim() ?? "(missing)";
    if (lang.toLowerCase() === "en" || hasEnglishWords(title)) {
      warnings.push({ file: rel, lang, title });
    }
  }
  return warnings;
}

const indexHtmlWarnings = process.env.I18N_ROOT ? [] : checkIndexHtmlFiles();

const emptyEntries = Object.entries(zh).filter(
  ([, value]) => typeof value !== "string" || value.trim().length === 0,
);
const placeholderIssues = [];
const whitespaceIssues = [];
const terminologyIssues = [];

function placeholders(value) {
  return [...value.matchAll(/\{\{[^}]+\}\}/g)].map((match) => match[0]).sort();
}

for (const [key, value] of Object.entries(zh)) {
  if (typeof value !== "string") continue;
  if (placeholders(key).join("|") !== placeholders(value).join("|")) {
    placeholderIssues.push(key);
  }
  if (/^\s|\s$/.test(key) && key.trim().length > 0) {
    const keyLeading = /^\s/.test(key);
    const keyTrailing = /\s$/.test(key);
    if (keyLeading !== /^\s/.test(value) || keyTrailing !== /\s$/.test(value)) {
      whitespaceIssues.push(key);
    }
  }
  if (value.includes("时间线")) terminologyIssues.push(key);
}

const missing = [...usedKeys.keys()].filter((key) => !(key in zh));
const stale = Object.keys(zh).filter((key) => !usedKeys.has(key));

console.log(`scanned roots: ${roots.map((r) => path.relative(process.cwd(), r).split(path.sep).join("/") || ".").join(", ")}`);
console.log(`literal translation keys: ${usedKeys.size}`);
console.log(`zh-CN entries: ${Object.keys(zh).length}`);
console.log(`duplicate JSON keys: ${duplicateKeys.length}`);
console.log(`dynamic t() calls requiring review: ${dynamicCalls.length}`);
console.log(`missing translations: ${missing.length}`);
console.log(`empty or non-string entries: ${emptyEntries.length}`);
console.log(`placeholder mismatches: ${placeholderIssues.length}`);
console.log(`leading/trailing whitespace mismatches: ${whitespaceIssues.length}`);
console.log(`terminology candidates containing 时间线: ${terminologyIssues.length}`);
console.log(`unwrapped JSX UI attribute warnings: ${jsxAttrWarnings.length}`);
console.log(`index.html informational diagnostics: ${indexHtmlWarnings.length}`);
console.log(`possibly stale entries (dynamic calls included): ${stale.length}`);

function printKeys(title, keys) {
  if (keys.length === 0) return;
  console.log(`\n${title}:`);
  for (const key of keys) console.log(`  ${JSON.stringify(key)}`);
}

printKeys("Duplicate JSON keys", duplicateKeys);
printKeys("Missing", missing);
printKeys("Empty", emptyEntries.map(([key]) => key));
printKeys("Placeholders", placeholderIssues);
printKeys("Whitespace", whitespaceIssues);
printKeys("Terminology", terminologyIssues);

if (indexHtmlWarnings.length > 0) {
  console.log("\n[Info] index.html static lang/title (synced dynamically at runtime):");
  for (const item of indexHtmlWarnings) {
    console.log(`  ${item.file}: lang=${JSON.stringify(item.lang)}, title=${JSON.stringify(item.title)}`);
  }
}

if (jsxAttrWarnings.length > 0) {
  console.log(`\n[Info] Unwrapped JSX UI attributes (${jsxAttrWarnings.length}):`);
  for (const item of jsxAttrWarnings.slice(0, 60)) {
    console.log(`  ${item.file}:${item.line} [${item.attr}] ${JSON.stringify(item.text)}`);
  }
  if (jsxAttrWarnings.length > 60) {
    console.log(`  ...and ${jsxAttrWarnings.length - 60} more`);
  }
}

if (dynamicCalls.length > 0) {
  console.log("\nDynamic calls:");
  for (const call of dynamicCalls) {
    console.log(`  ${call.file}:${call.line} ${call.text}`);
  }
}

if (
  strict &&
  (missing.length ||
    emptyEntries.length ||
    placeholderIssues.length ||
    whitespaceIssues.length ||
    duplicateKeys.length)
) {
  process.exitCode = 1;
}
