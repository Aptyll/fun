import { BARNABY } from '../folk/barnaby';
import { Folk, type FolkLook } from '../folk/folk';

// Stand-ins until the real models land.
const like = (name: string): FolkLook => ({ ...BARNABY, name });
export const ANSEL = like('Ansel'), HESTER = like('Hester'), TAMSIN = like('Tamsin'), UMBER = like('Umber');

/** A moment of joy, for those who have one. */
export const cheer = (f: Folk) => (f as Folk & { cheer?(): void }).cheer?.();
