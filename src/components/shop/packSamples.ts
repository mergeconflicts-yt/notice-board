import { Image as RNImage } from 'react-native';
import type { ItemColor, ItemWithAuthor, ListEntry } from '../../types';

/** Sample content shared by the pack detail preview and the mini shop-card
 *  preview, so both show the same four notes and photo. */
export type SampleKind = 'note' | 'list' | 'date' | 'photo';

const SAMPLE_IDS: Record<SampleKind, string> = {
  note: 'sample-note',
  list: 'sample-list',
  date: 'sample-date',
  photo: 'sample-photo',
};

const SAMPLE_COLORS: Record<SampleKind, ItemColor> = {
  note: 'butter',
  list: 'sage',
  date: 'sky',
  photo: 'paper',
};

export function sampleItem(kind: SampleKind): ItemWithAuthor {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 86_400_000);
  tomorrow.setHours(9, 0, 0, 0);
  const base: ItemWithAuthor = {
    id: SAMPLE_IDS[kind],
    boardId: 'sample',
    type: kind,
    color: SAMPLE_COLORS[kind],
    paperStyle: null,
    body: null,
    title: null,
    eventAt: null,
    place: null,
    photoPath: null,
    sharedFromApp: null,
    sharedFromAuthor: null,
    layout: null,
    pinned: false,
    keepUntil: null,
    doneAt: null,
    doneBy: null,
    updatedBy: null,
    deletedAt: null,
    deletedBy: null,
    version: 1,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    author: null,
    createdBy: 'sample-user',
  };
  if (kind === 'note') {
    return { ...base, body: 'Sunflower22\nWi-Fi password' };
  }
  if (kind === 'list') {
    return { ...base, title: 'Groceries' };
  }
  if (kind === 'date') {
    return { ...base, title: 'Dentist', eventAt: tomorrow.toISOString(), place: 'Clinic' };
  }
  return { ...base, body: 'Beach day' };
}

export const SAMPLE_ENTRIES: ListEntry[] = [
  { text: 'Milk', checked: true },
  { text: 'Bread', checked: false },
  { text: 'Coffee', checked: true },
].map((row, index) => {
  const now = new Date().toISOString();
  return {
    id: `sample-entry-${index + 1}`,
    itemId: SAMPLE_IDS.list,
    boardId: 'sample',
    text: row.text,
    position: index,
    checkedAt: row.checked ? now : null,
    checkedBy: null,
    createdBy: null,
    createdAt: now,
    updatedAt: now,
  };
});

/** Original sample snapshot used when there is no real board photo. */
const SAMPLE_PHOTO = require('../../../assets/shop/beach-sample.webp');
export const SAMPLE_PHOTO_URI: string =
  RNImage.resolveAssetSource(SAMPLE_PHOTO)?.uri ?? '';
