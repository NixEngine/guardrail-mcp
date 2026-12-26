export function resolveGuardrailBinary(explicitPath?: string): string;

export interface ZeroPxClientOptions {
  binaryPath?: string;
  dataDir?: string;
  licenseKey?: string;
}

export class ZeroPxGuardrailClient {
  readonly binaryPath: string;
  readonly dataDir: string;
  readonly licenseKey: string;
  constructor(options?: ZeroPxClientOptions);
  selfTest(): Record<string, unknown>;
  callToolOnce(toolName: string, toolArgs?: Record<string, unknown>): Promise<Record<string, unknown>>;
}
