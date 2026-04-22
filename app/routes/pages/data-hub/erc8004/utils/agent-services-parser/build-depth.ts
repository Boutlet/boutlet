/* eslint-disable no-useless-escape */
import type { DepthNode } from './parser.types';

const slug = (s: string) =>
  String(s)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\-]/g, '');

const splitDepth = (s: string) =>
  String(s)
    .split(/\s*•\s*/g)
    .map((x) => x.trim())
    .filter(Boolean);

/**
 * ✅ UI 전용: 항상 "1뎁스(그룹) -> 2뎁스(배지들)" 로만 만든다.
 * - "A" => group A (single=true)
 * - "A • B" => group A, badge=B
 * - "A • B • C" => group A, badge=C (중간 뎁스 무시)
 */
export function buildDepthTree(rows: string[]): DepthNode[] {
  const groups: DepthNode[] = [];
  const byKey = new Map<string, DepthNode>();

  const upsertGroup = (label: string) => {
    const key = slug(label) || label;
    const existing = byKey.get(key);
    if (existing) return existing;

    const node: DepthNode = { label, value: key, badges: [], count: 0, single: false };
    byKey.set(key, node);
    groups.push(node);
    return node;
  };

  const pushBadge = (group: DepthNode, badge: string) => {
    group.badges ??= [];
    if (!group.badges.includes(badge)) group.badges.push(badge);
  };

  for (const raw of rows) {
    const parts = splitDepth(raw);
    if (parts.length === 0) continue;

    const groupLabel = parts[0]!;
    const group = upsertGroup(groupLabel);

    if (parts.length === 1) {
      group.single = true;
      continue;
    }

    const badge = parts.at(-1)!;
    if (badge !== groupLabel) pushBadge(group, badge);
  }

  // finalize: badges uniq/sort + count
  for (const n of groups) {
    if (n.badges?.length) {
      n.badges = Array.from(new Set(n.badges)).sort((a, b) => a.localeCompare(b));
    } else {
      n.badges = undefined;
    }
    n.count = n.badges?.length ?? 0;
  }

  groups.sort((a, b) => a.label.localeCompare(b.label));
  return groups;
}
