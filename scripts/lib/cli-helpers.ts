import readline from 'readline';
import { ValidationError } from '@/shared/errors/domain-error';

export const ADMIN_USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,64}$/;

export function parseFlagValue(args: string[], flagName: string): string | undefined {
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === flagName && i + 1 < args.length) {
      return args[i + 1]?.trim();
    }
    if (arg?.startsWith(`${flagName}=`)) {
      return arg.slice(flagName.length + 1).trim();
    }
  }
  return undefined;
}

export function resolveUsername(args: string[], fallbackEnvName = 'ADMIN_USERNAME'): string {
  const username = (
    parseFlagValue(args, '--username') ??
    process.env[fallbackEnvName] ??
    ''
  ).trim();
  if (!ADMIN_USERNAME_REGEX.test(username)) {
    throw new ValidationError(
      'نام کاربری باید بین ۳ تا ۶۴ کاراکتر و شامل حروف انگلیسی، ارقام یا _ . - باشد.',
    );
  }
  return username;
}

export async function readSecretValue(envName: string, promptLabel: string): Promise<string> {
  const fromEnv = process.env[envName];
  if (fromEnv && fromEnv.trim().length > 0) {
    return fromEnv;
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error(
      `Missing ${envName} environment variable in non-interactive mode. Provide ${envName} or run in an interactive terminal.`,
    );
  }

  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    const mutableRl = rl as readline.Interface & {
      stdoutMuted?: boolean;
      _writeToOutput?: (str: string) => void;
    };

    const originalWrite = mutableRl._writeToOutput;
    mutableRl.stdoutMuted = false;
    mutableRl._writeToOutput = function writeMasked(str: string) {
      if (mutableRl.stdoutMuted) {
        return;
      }
      if (originalWrite) {
        originalWrite.call(this, str);
      } else {
        process.stdout.write(str);
      }
    };

    rl.question(`${promptLabel}: `, (answer) => {
      mutableRl.stdoutMuted = false;
      process.stdout.write('\n');
      rl.close();
      if (!answer) {
        reject(new Error(`${promptLabel} cannot be empty.`));
        return;
      }
      resolve(answer);
    });
    mutableRl.stdoutMuted = true;
  });
}
