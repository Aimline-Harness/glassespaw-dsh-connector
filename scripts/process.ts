import { spawnSync } from 'node:child_process'

/** Options for one shell-free child process. */
export interface CommandOptions {
  readonly cwd?: string
  readonly env?: NodeJS.ProcessEnv
}

/**
 * Run a command and return stdout, failing with both captured streams.
 * @param command - Executable name.
 * @param args - Exact argument array.
 * @param options - Working directory and environment.
 * @returns Trimmed standard output.
 */
export function capture(command: string, args: readonly string[], options: CommandOptions = {}): string {
  const result = spawnSync(command, [...args], {
    cwd: options.cwd, env: options.env, encoding: 'utf8', stdio: ['inherit', 'pipe', 'pipe'],
  })
  if (result.error !== undefined) throw result.error
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${String(result.status)}:\n${result.stdout}\n${result.stderr}`)
  }
  return result.stdout.trim()
}

/**
 * Invoke the pnpm running the current script, including through its JavaScript entry on Windows.
 * @param args - pnpm arguments.
 * @param options - Working directory and environment.
 * @returns Captured standard output.
 */
export function pnpm(args: readonly string[], options: CommandOptions = {}): string {
  const entrypoint = options.env?.npm_execpath ?? process.env.npm_execpath
  if (entrypoint === undefined || entrypoint === '') throw new Error('Run this command through pnpm so npm_execpath is available')
  if (/\.[cm]?js$/u.test(entrypoint)) return capture(process.execPath, [entrypoint, ...args], options)
  return capture(entrypoint, args, options)
}
