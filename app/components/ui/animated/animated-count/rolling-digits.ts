export type RollingCountPart = {
  text: string;
  /** Old to new glyphs in the count's direction, including both endpoints. */
  digits?: string[];
};

type CountParts = {
  prefix: string;
  integer: string;
  fraction?: string;
  suffix: string;
};

function parseCount(value: string): CountParts | undefined {
  const match = /^([^0-9]*)([0-9][0-9,]*)(?:\.([0-9]+))?([^0-9]*)$/.exec(value);
  if (!match) return undefined;

  return {
    prefix: match[1],
    integer: match[2],
    fraction: match[3],
    suffix: match[4],
  };
}

function staticParts(value: string): RollingCountPart[] {
  return Array.from(value, (text) => ({ text }));
}

function getDigitPart(
  previous: string | undefined,
  next: string,
  direction: 1 | -1,
): RollingCountPart {
  const start = Number(previous ?? '0');
  const end = Number(next);
  if (start === end) return { text: next };

  // A digit makes at most one revolution, even for a large count update.
  const steps = ((end - start) * direction + 10) % 10;
  const digits = Array.from({ length: steps + 1 }, (_, index) =>
    String((start + index * direction + 10) % 10),
  );
  return { text: next, digits };
}

/**
 * Plans glyphs only: no timers, DOM measurements, or work per animation frame.
 * Integer places match from the right; decimal places match from the left.
 */
export function getRollingCountParts(
  previous: string,
  next: string,
  direction: 1 | -1,
): RollingCountPart[] {
  if (previous === next) return staticParts(next);

  const oldParts = parseCount(previous);
  const newParts = parseCount(next);
  // Changing compact units is a new scale, not a continuation of old digits.
  if (
    !oldParts ||
    !newParts ||
    oldParts.prefix !== newParts.prefix ||
    oldParts.suffix !== newParts.suffix
  ) {
    return staticParts(next);
  }

  const previousInteger = oldParts.integer.replaceAll(',', '');
  const nextInteger = newParts.integer.replaceAll(',', '');
  const result = staticParts(newParts.prefix);
  let place = nextInteger.length;

  for (const character of newParts.integer) {
    if (character === ',') {
      result.push({ text: character });
      continue;
    }
    place -= 1;
    result.push(
      getDigitPart(
        previousInteger[previousInteger.length - place - 1],
        character,
        direction,
      ),
    );
  }

  if (newParts.fraction !== undefined) {
    result.push({ text: '.' });
    for (let index = 0; index < newParts.fraction.length; index += 1) {
      result.push(
        getDigitPart(oldParts.fraction?.[index], newParts.fraction[index], direction),
      );
    }
  }

  result.push(...staticParts(newParts.suffix));
  return result;
}
