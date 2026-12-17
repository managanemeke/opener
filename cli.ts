#!/usr/bin/env -S deno run --allow-read --allow-run
/**
 * CLI for the `opener` package.
 *
 * Usage:
 *   opener <target> [options]
 *
 * Registered with:
 *   deno install -g -n opener --allow-read --allow-run cli.ts
 */

import { open } from "./index.ts";
import type { OpenOptions } from "./index.ts";

const VERSION = "1.1.0";
const PROG = "opener";

const HELP = `Usage: ${PROG} [options] <target>

Opens a URL, file or executable with the default application.

Arguments:
  <target>                The URL, file or executable to open.

Options:
  -a, --app <app>         Open the target with the given app.
  --app-arg <arg>         Argument passed to the app (repeatable).
  -b, --background        Do not bring the app to the foreground (macOS only).
  -u, --url               Encode the target as a URL (only for URLs).
  -w, --wait              Wait for the app to exit before returning.
  -h, --help              Show this help message.
  -V, --version           Print the version.

Examples:
  ${PROG} https://google.com
  ${PROG} image.png --wait
  ${PROG} https://google.com -a firefox
  ${PROG} https://google.com -a chrome --app-arg --incognito
`;

interface CliOptions {
  target: string;
  options: OpenOptions;
  help: boolean;
  version: boolean;
}

function fail(message: string): never {
  console.error(`${PROG}: ${message}`);
  console.error(`Run '${PROG} --help' for usage.`);
  Deno.exit(1);
}

function parseArgs(args: string[]): CliOptions {
  let app: string | undefined;
  const appArgs: string[] = [];
  const positionals: string[] = [];
  let wait = false;
  let background = false;
  let url = false;
  let help = false;
  let version = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case "-h":
      case "--help":
        help = true;
        break;
      case "-V":
      case "--version":
        version = true;
        break;
      case "-w":
      case "--wait":
        wait = true;
        break;
      case "-b":
      case "--background":
        background = true;
        break;
      case "-u":
      case "--url":
        url = true;
        break;
      case "-a":
      case "--app": {
        const value = args[++i];
        if (value === undefined || value.startsWith("-")) {
          fail(`option '${arg}' requires a value`);
        }
        app = value;
        break;
      }
      case "--app-arg": {
        const value = args[++i];
        if (value === undefined) {
          fail(`option '--app-arg' requires a value`);
        }
        appArgs.push(value);
        break;
      }
      default:
        if (arg.startsWith("--app=")) {
          app = arg.slice("--app=".length);
        } else if (arg.startsWith("-a=")) {
          app = arg.slice("-a=".length);
        } else if (arg.startsWith("-")) {
          fail(`unknown option '${arg}'`);
        } else {
          positionals.push(arg);
        }
    }
  }

  const options: OpenOptions = {
    wait,
    background,
    url,
  };

  // --help / --version don't need a <target>.
  if (help || version) {
    return {
      target: positionals[0] ?? "",
      options,
      help,
      version,
    };
  }

  if (app) {
    options.app = appArgs.length > 0 ? [app, ...appArgs] : app;
  } else if (appArgs.length > 0) {
    fail("'--app-arg' requires '--app' to be set first");
  }

  if (positionals.length !== 1) {
    fail("exactly one <target> is required");
  }

  return {
    target: positionals[0],
    options,
    help,
    version,
  };
}

async function main(): Promise<void> {
  const cli = parseArgs(Deno.args);

  if (cli.help) {
    console.log(HELP);
    return;
  }

  if (cli.version) {
    console.log(`${PROG} ${VERSION}`);
    return;
  }

  let process;
  try {
    process = await open(cli.target, cli.options);
  } catch (err) {
    if (err instanceof Error) {
      fail(err.message);
    }
    throw err;
  }

  // Always wait for the spawned process so we can mirror its exit code.
  try {
    const status = await process.status;
    Deno.exit(status.code);
  } catch (err) {
    if (err instanceof Error) {
      fail(err.message);
    }
    throw err;
  }
}

if (import.meta.main) {
  main();
}
