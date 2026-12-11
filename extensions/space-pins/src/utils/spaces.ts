import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { environment } from "@raycast/api";

const execFileAsync = promisify(execFile);

export interface SpaceEntry {
  uuid: string;
  index: number;
  display: string;
  active: boolean;
}

export interface SpaceInfo {
  activeSpaceUUID: string;
  activeSpaceIndex: number;
  spaces: SpaceEntry[];
}

export async function getCurrentSpaceInfo(): Promise<SpaceInfo> {
  const helperPath = path.join(environment.assetsPath, "current-space-info");
  const { stdout } = await execFileAsync(helperPath);
  return JSON.parse(stdout) as SpaceInfo;
}

export function formatSpaceTitle(name: string | undefined, index: number | undefined): string {
  const trimmed = name?.trim();
  if (trimmed && index !== undefined) {
    return `${trimmed} · Desktop ${index}`;
  }
  if (trimmed) {
    return `${trimmed} · Closed Space`;
  }
  if (index !== undefined) {
    return `Desktop ${index}`;
  }
  return "Closed Space";
}
