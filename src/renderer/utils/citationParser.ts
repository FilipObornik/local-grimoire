import { Citation } from '../../shared/types';

// Citation patterns from PRD
// Note: [^\[\]] excludes both [ and ] to prevent capturing nested brackets
const CITATION_PATTERNS = [
  // [filename.ext:123] or [filename.ext:123-456] - bracket format
  /\[([^\[\]]+\.(md|mdx|txt|json|js|ts|tsx|jsx|py|rb|go|rs|java|c|cpp|h|hpp|css|scss|html|xml|yaml|yml|toml|sh|bash|zsh)):(\d+)(?:-(\d+))?\]/g,
  // `filename.ext:123` or `filename.ext:123-456`
  /`([^`]+\.(md|mdx|txt|json|js|ts|tsx|jsx|py|rb|go|rs|java|c|cpp|h|hpp|css|scss|html|xml|yaml|yml|toml|sh|bash|zsh)[^`]*):(\d+)(?:-(\d+))?`/g,
  // "in filename.md on line(s) 123" or "in filename.md lines 123-456"
  /in\s+[`"]?([^\s`"]+\.(md|mdx))[`"]?\s+(?:on\s+)?lines?\s+(\d+)(?:-(\d+))?/gi,
  // filename.md#L123 or filename.md#L123-L456
  /([^\s\[\]]+\.(md|mdx|txt|json|js|ts|tsx|jsx|py))#L(\d+)(?:-L?(\d+))?/g,
  // `./path/to/file.md` or `../path/to/file.md` (file reference without line)
  /`((?:\.\/|\.\.\/)?[^\s`]+\.(md|mdx))`/g,
  // [filename.ext] - bracket format without line number
  /\[([^\[\]]+\.(md|mdx))\]/g,
];

export interface ParsedCitation extends Citation {
  type: 'line-reference' | 'file-reference';
}

export function parseCitations(text: string): ParsedCitation[] {
  const citations: ParsedCitation[] = [];
  const seenRanges = new Set<string>();

  for (const pattern of CITATION_PATTERNS) {
    // Reset lastIndex for global patterns
    pattern.lastIndex = 0;

    let match;
    while ((match = pattern.exec(text)) !== null) {
      const rangeKey = `${match.index}-${match.index + match[0].length}`;

      // Avoid duplicate citations at same position
      if (seenRanges.has(rangeKey)) continue;
      seenRanges.add(rangeKey);

      // Clean up file path - remove any stray brackets that might have been captured
      const filePath = match[1].replace(/^[\[\]]+|[\[\]]+$/g, '');
      const lineStart = match[3] ? parseInt(match[3], 10) : undefined;
      const lineEnd = match[4] ? parseInt(match[4], 10) : undefined;

      citations.push({
        filePath,
        lineStart: lineStart || 1,
        lineEnd,
        rawText: match[0],
        startIndex: match.index,
        endIndex: match.index + match[0].length,
        type: lineStart ? 'line-reference' : 'file-reference',
      });
    }
  }

  // Sort by position in text
  return citations.sort((a, b) => a.startIndex - b.startIndex);
}

export function resolveFilePath(
  citation: string,
  projectRoot: string,
  isWorkspaceMode = false
): string {
  // Handle relative paths
  if (citation.startsWith('./') || citation.startsWith('../')) {
    return `${projectRoot}/${citation}`;
  }

  // Handle absolute paths
  if (citation.startsWith('/')) {
    return citation;
  }

  // In workspace mode, citations are like [project-a/src/file.ts:42]
  // projectRoot is the foldersPath, so we just append the citation path
  if (isWorkspaceMode) {
    return `${projectRoot}/${citation}`;
  }

  // Assume relative to project root
  return `${projectRoot}/${citation}`;
}

export function formatCitationDisplay(citation: ParsedCitation): string {
  const fileName = citation.filePath.split('/').pop() || citation.filePath;
  if (citation.lineEnd && citation.lineEnd !== citation.lineStart) {
    return `${fileName}:${citation.lineStart}-${citation.lineEnd}`;
  }
  if (citation.lineStart && citation.type === 'line-reference') {
    return `${fileName}:${citation.lineStart}`;
  }
  return fileName;
}
