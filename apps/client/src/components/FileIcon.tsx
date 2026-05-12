import { tokens } from '../lib/tokens';

type FileType =
  | 'folder'
  | 'pdf'
  | 'image'
  | 'video'
  | 'doc'
  | 'archive'
  | 'other';

interface FileIconProps {
  type: FileType;
  size?: number;
  'aria-label'?: string;
}

const iconColors: Record<FileType, string> = {
  pdf: '#B85A4A',
  image: '#5A7A9E',
  video: '#7A6A9E',
  doc: '#5A8A7E',
  archive: '#9E8A5A',
  folder: tokens.accent,
  other: tokens.muted,
};

export function FileIcon({
  type,
  size = 36,
  'aria-label': ariaLabel,
}: FileIconProps) {
  const c = iconColors[type] ?? iconColors.other;
  const ariaProps = ariaLabel
    ? { 'aria-label': ariaLabel, role: 'img' as const }
    : { 'aria-hidden': true as const };

  if (type === 'folder') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        {...ariaProps}
      >
        <path
          d="M2 8C2 6.9 2.9 6 4 6H10L12 8H20C21.1 8 22 8.9 22 10V18C22 19.1 21.1 20 20 20H4C2.9 20 2 19.1 2 18V8Z"
          fill={c}
          fillOpacity="0.2"
          stroke={c}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (type === 'pdf') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        {...ariaProps}
      >
        <path
          d="M14 2L20 8V20C20 21.1 19.1 22 18 22H6C4.9 22 4 21.1 4 20V4C4 2.9 4.9 2 6 2H14Z"
          fill={c}
          fillOpacity="0.12"
          stroke={c}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M14 2V8H20"
          stroke={c}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <text
          x="8"
          y="17"
          fontSize="5"
          fill={c}
          fontWeight="700"
          fontFamily="sans-serif"
        >
          PDF
        </text>
      </svg>
    );
  }

  if (type === 'image') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        {...ariaProps}
      >
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="3"
          fill={c}
          fillOpacity="0.12"
          stroke={c}
          strokeWidth="1.5"
        />
        <circle cx="8.5" cy="8.5" r="2" fill={c} fillOpacity="0.6" />
        <path
          d="M3 15L8 10L12 14L15 11L21 17"
          stroke={c}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (type === 'video') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        {...ariaProps}
      >
        <rect
          x="2"
          y="5"
          width="14"
          height="14"
          rx="2"
          fill={c}
          fillOpacity="0.12"
          stroke={c}
          strokeWidth="1.5"
        />
        <path
          d="M16 9L22 6V18L16 15V9Z"
          fill={c}
          fillOpacity="0.2"
          stroke={c}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (type === 'archive') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        {...ariaProps}
      >
        <rect
          x="3"
          y="5"
          width="18"
          height="16"
          rx="2"
          fill={c}
          fillOpacity="0.12"
          stroke={c}
          strokeWidth="1.5"
        />
        <rect
          x="3"
          y="3"
          width="18"
          height="4"
          rx="1"
          fill={c}
          fillOpacity="0.25"
          stroke={c}
          strokeWidth="1.5"
        />
        <line
          x1="12"
          y1="11"
          x2="12"
          y2="17"
          stroke={c}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="2 2"
        />
      </svg>
    );
  }

  // doc / other
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      {...ariaProps}
    >
      <path
        d="M14 2L20 8V20C20 21.1 19.1 22 18 22H6C4.9 22 4 21.1 4 20V4C4 2.9 4.9 2 6 2H14Z"
        fill={c}
        fillOpacity="0.12"
        stroke={c}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M14 2V8H20"
        stroke={c}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <line
        x1="8"
        y1="13"
        x2="16"
        y2="13"
        stroke={c}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <line
        x1="8"
        y1="17"
        x2="13"
        y2="17"
        stroke={c}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function mimeToIconType(mimeType: string | null): FileType {
  if (!mimeType) return 'other';
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType === 'application/pdf') return 'pdf';
  if (
    mimeType.includes('zip') ||
    mimeType.includes('gzip') ||
    mimeType.includes('tar') ||
    mimeType.includes('rar') ||
    mimeType.includes('7z')
  )
    return 'archive';
  if (
    mimeType.includes('word') ||
    mimeType.includes('presentation') ||
    mimeType.includes('spreadsheet') ||
    mimeType.startsWith('text/')
  )
    return 'doc';
  return 'other';
}
