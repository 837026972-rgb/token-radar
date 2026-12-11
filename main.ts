// Token Radar — the entrypoint.
//
// A sealed snapshot of the protocol universe goes in; a ranked board, a
// dashboard dataset, and a dossier for the judge come out. The ranking
// itself lives in lib/model.ts (radar-2); this file only wires the pieces
// together: read the snapshot, score it, lay out the output directory, and
// prove the board is one the gate will take before anything is written.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

/** The dossier's text cap in UTF-8 bytes: the gate's own number. */
const TEXT_CAP_BYTES = 65_536;
/** Where the snapshot lives when no --input is given. */
const DEFAULT_INPUT = 'input/snapshot.json';
/** The sealed snapshot's fixed location in the grading sandbox. */
const GRADER_INPUT = '/input/snapshot.json';
/** Where the outputs go when MAKEFUN_OUTPUT_DIR is not set. */
const DEFAULT_OUTPUT = 'output';
/** The outputs' fixed location in the grading sandbox. */
const GRADER_OUTPUT = '/output';

/** The value of a `--flag value` or `--flag=value` argument, or null. */
function flagValue(argv: string[], flag: string): string | null {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === flag) return argv[i + 1] ?? null;
    if (arg.startsWith(`${flag}=`)) return arg.slice(flag.length + 1);
  }
  return null;
}

/** The directory this file lives in: the repository's root, wherever it is run from. */
function repositoryRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

/**
 * Where to read the snapshot from: the --input flag wins; otherwise the
 * grading sandbox's fixed /input/snapshot.json, then one shipped next to
 * this file, then the legacy current-directory path. Throws naming every
 * path tried when none of them exists.
 */
function resolveInputPath(argv: string[], root: string): string {
  const flag = flagValue(argv, '--input');
  if (flag !== null) return flag;
  const candidates = [GRADER_INPUT, join(root, 'input', 'snapshot.json'), DEFAULT_INPUT];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`no snapshot found; tried ${candidates.map((c) => `'${c}'`).join(', ')}`);
}

/**
 * Where to write the outputs: MAKEFUN_OUTPUT_DIR wins, then the --output
 * flag, then the grading sandbox's fixed /output when it can be made, then
 * the legacy current-directory 'output'.
 */
function resolveOutputDir(argv: string[]): string {
  const env = process.env.MAKEFUN_OUTPUT_DIR;
  if (env !== undefined) return env;
  const flag = flagValue(argv, '--output');
  if (flag !== null) return flag;
  try {
    mkdirSync(GRADER_OUTPUT, { recursive: true });
    return GRADER_OUTPUT;
  } catch {
    return DEFAULT_OUTPUT;
  }
}

/** Empty a directory if it is there, then make it (parents included). */
function freshDirectory(path: string): void {
  rmSync(path, { recursive: true, force: true });
  mkdirSync(path, { recursive: true });
}

/** Copy one directory tree, files and all, into a directory that already exists. */
function copyTree(from: string, to: string): void {
  cpSync(from, to, { recursive: true });
}

/** Write text to a file, making its parent directories first. */
function writeText(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text, 'utf8');
}

/** Write raw bytes to a file, making its parent directories first. */
function writeBytes(path: string, bytes: Uint8Array): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
}

/**
 * Run the entry: read the snapshot, rank it, and lay out the output
 * directory the judge reads — board, dashboard data, the dashboard and
 * screenshots themselves, and the dossier built from them.
 */
function run(): void {
  const argv = process.argv.slice(2);
  const root = repositoryRoot();
  const inputPath = resolveInputPath(argv, root);
  const outputDir = resolveOutputDir(argv);

  const snapshot = parseSnapshot(readFileSync(inputPath, 'utf8'));
  const { board, radar } = buildRadar(snapshot);
  const issue = boardIssue(board, snapshot);
  if (issue !== null) throw new Error(`the board is not one the gate will take: ${issue}`);

  freshDirectory(outputDir);
  copyTree(join(root, 'dashboard'), join(outputDir, 'dashboard'));
  copyTree(join(root, 'screenshots'), join(outputDir, 'screenshots'));

  writeText(join(outputDir, 'data.js'), dataScript(radar));
  writeText(join(outputDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);

  const dossier = buildDossier(outputDir, { text_max_bytes: TEXT_CAP_BYTES });
  writeBytes(join(outputDir, 'dossier.json'), dossier);

  const top = board[0]!;
  const bottom = board[board.length - 1]!;
  console.log(
    `token radar: ${board.length} rows, top $${top.implied_value_usd}, bottom $${bottom.implied_value_usd}, dossier ${dossier.length} bytes, in ${outputDir}`,
  );
}

try {
  run();
} catch (err) {
  console.error(`token radar: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
