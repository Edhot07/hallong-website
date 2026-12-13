/**
 * Wix Media Helper
 * Normalizes wix:image://v1/<id>/... URLs, wix:video:// poster frames, or raw
 * media IDs into Wix CDN URLs that are safe to hand to next/image.
 * `getWixVideoSources` resolves wix:video:// URIs to playable CDN renditions.
 *
 * Bare upload IDs (no extension, no "~mv2.") resolve to 403 on the Wix CDN and
 * are not valid image srcs — next/image throws `Invalid URL` on them, so they
 * fall back to the local placeholder instead of being passed through.
 */

export const IMAGE_PLACEHOLDER = "/placeholder-product.svg";

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|bmp)$/i;

function buildWixMediaUrl(id: string, width: number, height: number, quality: number): string {
  return `https://static.wixstatic.com/media/${id}/v1/fill/w_${width},h_${height},q_${quality}/${id}`;
}

function extractVideoPosterId(videoUrl: string): string | undefined {
  const hashIndex = videoUrl.indexOf("#");
  if (hashIndex === -1) return undefined;
  const match = videoUrl.slice(hashIndex + 1).match(/(?:^|&)posterUri=([^&]+)/);
  if (!match) return undefined;
  const poster = decodeURIComponent(match[1]);
  return poster || undefined;
}

export function isRenderableImageSrc(src?: string | null): boolean {
  if (!src) return false;
  return (
    src.startsWith("/") ||
    src.startsWith("https://") ||
    src.startsWith("http://") ||
    src.startsWith("data:") ||
    src.startsWith("blob:")
  );
}

export function isWixVideoSrc(src?: string | null): src is string {
  return !!src && src.startsWith("wix:video://");
}

const VIDEO_QUALITIES = ["1080p", "720p", "480p", "360p"] as const;

/**
 * Resolve a `wix:video://v1/<id>/<file>.mp4#...` URI to playable Wix CDN
 * progressive sources. The browser walks the <source> list in order and
 * falls through when a rendition is missing.
 */
export function getWixVideoSources(src?: string | null): string[] {
  if (!isWixVideoSrc(src)) return [];
  const match = src!.match(/^wix:video:\/\/v1\/([^/?#]+)\//);
  if (!match) return [];
  return VIDEO_QUALITIES.map(
    (quality) => `https://video.wixstatic.com/video/${match[1]}/${quality}/mp4/file.mp4`
  );
}

export function getWixImageUrl(
  urlOrId?: string | null,
  width: number = 800,
  height: number = 800,
  quality: number = 85
): string {
  if (!urlOrId) {
    return IMAGE_PLACEHOLDER;
  }

  if (isRenderableImageSrc(urlOrId)) {
    return urlOrId;
  }

  // wix:video://v1/<id>/<file>.mp4#posterUri=<posterId>.jpg&posterWidth=...
  if (urlOrId.startsWith("wix:video://")) {
    const posterId = extractVideoPosterId(urlOrId);
    return posterId ? buildWixMediaUrl(posterId, width, height, quality) : IMAGE_PLACEHOLDER;
  }

  // Handle wix:image://v1/<id>/<filename>#originWidth=...
  if (urlOrId.startsWith("wix:image://v1/")) {
    const afterPrefix = urlOrId.replace("wix:image://v1/", "");
    const id = afterPrefix.split("/")[0].split("#")[0];
    if (id) {
      return buildWixMediaUrl(id, width, height, quality);
    }
    return IMAGE_PLACEHOLDER;
  }

  const noFragment = urlOrId.split("#")[0];

  // Handle pure Wix media file ID (e.g., "bb06e8_abe17e91d0e7402a8cd0c4e481ecccac~mv2.jpg")
  if (noFragment.includes("~mv2.") || noFragment.includes("~mv1.")) {
    return buildWixMediaUrl(noFragment.split("/")[0], width, height, quality);
  }

  // Bare image filename (poster frames, uploadIds that carry an extension)
  if (!noFragment.includes("/") && IMAGE_EXT_RE.test(noFragment)) {
    return buildWixMediaUrl(noFragment, width, height, quality);
  }

  return IMAGE_PLACEHOLDER;
}

export function extractWixMediaId(urlOrId?: string | null): string {
  if (!urlOrId) return "";
  if (urlOrId.startsWith("wix:image://v1/")) {
    const after = urlOrId.replace("wix:image://v1/", "");
    return after.split("/")[0].split("#")[0];
  }
  if (urlOrId.startsWith("wix:video://")) {
    return extractVideoPosterId(urlOrId) || "";
  }
  return urlOrId.split("/")[0].split("#")[0];
}
