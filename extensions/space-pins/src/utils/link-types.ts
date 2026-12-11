import { Color, Icon, Image } from "@raycast/api";

export interface LinkTypeMatch {
  id: string;
  label: string;
  icon: Image.ImageLike;
  tagColor: Color;
  defaultTitle: (url: URL) => string;
}

interface LinkPattern {
  id: string;
  label: string;
  icon: Image.ImageLike;
  tagColor: Color;
  matches: (url: URL) => boolean;
  defaultTitle: (url: URL) => string;
}

/**
 * Ordered list of link patterns. Add new services here to customize icons and default titles.
 */
const LINK_PATTERNS: LinkPattern[] = [
  {
    id: "slack",
    label: "Slack",
    icon: "slack.png",
    tagColor: Color.Purple,
    matches: (url) =>
      url.protocol === "slack:" ||
      url.hostname.toLowerCase().endsWith(".slack.com") ||
      url.hostname.toLowerCase() === "slack.com",
    defaultTitle: (url) => {
      if (url.searchParams.has("thread_ts") || /\/p\d{10,}/.test(url.pathname)) {
        return "Slack Thread";
      }
      if (url.pathname.includes("/archives/") || url.pathname.includes("/client/")) {
        return "Slack Channel";
      }
      return "Slack";
    },
  },
  {
    id: "jira",
    label: "Jira",
    icon: "jira.png",
    tagColor: Color.Blue,
    matches: (url) => {
      const host = url.hostname.toLowerCase();
      const path = url.pathname;
      if (host.endsWith(".atlassian.net") && (path.startsWith("/browse/") || path.startsWith("/jira/"))) {
        return true;
      }
      if (host.includes("jira") || /\/browse\/[A-Z][A-Z0-9]+-\d+/i.test(path)) {
        return true;
      }
      return false;
    },
    defaultTitle: (url) => {
      const keyMatch =
        url.pathname.match(/\/browse\/([A-Z][A-Z0-9]+-\d+)/i) ||
        url.searchParams.get("selectedIssue")?.match(/^([A-Z][A-Z0-9]+-\d+)$/i);
      if (keyMatch) {
        return keyMatch[1].toUpperCase();
      }
      return "Jira";
    },
  },
  {
    id: "gcp",
    label: "GCP",
    icon: "gcp.png",
    tagColor: Color.Green,
    matches: (url) => {
      const host = url.hostname.toLowerCase();
      return host === "console.cloud.google.com" || host.endsWith(".cloud.google.com");
    },
    defaultTitle: (url) => {
      const project = url.searchParams.get("project");
      const firstSegment = url.pathname.split("/").filter(Boolean)[0];
      if (firstSegment && project) {
        return `GCP · ${firstSegment} (${project})`;
      }
      if (project) {
        return `GCP · ${project}`;
      }
      return "Google Cloud";
    },
  },
];

const DEFAULT_WEB_LINK: LinkTypeMatch = {
  id: "web",
  label: "Link",
  icon: "chrome.png",
  tagColor: Color.SecondaryText,
  defaultTitle: (url) => {
    const host = url.hostname.replace(/^www\./, "");
    const cleanPath = url.pathname.replace(/\/+$/, "");
    if (!cleanPath || cleanPath === "/") {
      return host || url.toString();
    }
    const shortPath = cleanPath.length > 36 ? `${cleanPath.slice(0, 36)}…` : cleanPath;
    return `${host}${shortPath}`;
  },
};

export function looksLikeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  return /^(https?:\/\/|slack:\/\/)/i.test(trimmed);
}

export function detectLinkType(rawUrl: string): LinkTypeMatch {
  try {
    const parsed = new URL(rawUrl.trim());
    for (const pattern of LINK_PATTERNS) {
      if (pattern.matches(parsed)) {
        return pattern;
      }
    }
  } catch {
    // Fall back to generic web icon
  }
  return DEFAULT_WEB_LINK;
}

export function getDefaultLinkTitle(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    return detectLinkType(rawUrl).defaultTitle(parsed);
  } catch {
    return rawUrl.trim();
  }
}

export const NOTE_ICON: Image.ImageLike = {
  source: Icon.Document,
  tintColor: Color.Orange,
};
