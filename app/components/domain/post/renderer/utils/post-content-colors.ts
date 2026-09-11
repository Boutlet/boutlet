/** Persisted author colors are content, not UI action tones. Keep their meaning in both themes. */
const contentTextColors: Record<string, string> = {
  gray: 'text-muted-foreground',
  brown: 'text-amber-900 dark:text-amber-300',
  red: 'text-red-700 dark:text-red-300',
  orange: 'text-orange-700 dark:text-orange-300',
  yellow: 'text-yellow-800 dark:text-yellow-200',
  green: 'text-green-700 dark:text-green-300',
  blue: 'text-blue-700 dark:text-blue-300',
  purple: 'text-purple-700 dark:text-purple-300',
  pink: 'text-pink-700 dark:text-pink-300',
};

const contentBackgroundColors: Record<string, string> = {
  gray: 'bg-muted',
  brown: 'bg-amber-100 dark:bg-amber-950/60',
  red: 'bg-red-100 dark:bg-red-950/60',
  orange: 'bg-orange-100 dark:bg-orange-950/60',
  yellow: 'bg-yellow-100 dark:bg-yellow-950/60',
  green: 'bg-green-100 dark:bg-green-950/60',
  blue: 'bg-blue-100 dark:bg-blue-950/60',
  purple: 'bg-purple-100 dark:bg-purple-950/60',
  pink: 'bg-pink-100 dark:bg-pink-950/60',
};

export function getContentTextColor(color?: string) {
  return color ? (contentTextColors[color] ?? '') : '';
}

export function getContentBackgroundColor(color?: string) {
  return color ? (contentBackgroundColors[color] ?? '') : '';
}
