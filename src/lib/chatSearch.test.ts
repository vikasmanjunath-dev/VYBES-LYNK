import { describe, expect, it } from 'vitest';
import { PHOTO_PLACEHOLDER, searchMessages } from './chatSearch';

const list = [{ body: 'Meet at the Café today' }, { body: 'library at 4?' }, { body: 'ಕ್ಯಾಂಟೀನ್ ನಲ್ಲಿ ಸಿಗೋಣ' }];
const hits = (q: string) => searchMessages(list, q).map((m) => m.body);

describe('searchMessages', () => {
  it('returns everything for a blank search', () => expect(hits('   ')).toHaveLength(3));
  it('ignores case and accents and needs every word', () => {
    expect(hits('CAFE meet')).toEqual(['Meet at the Café today']);
    expect(hits('cafe library')).toEqual([]);
  });
  it('never matches the hidden text of a photo without a caption, but does match a caption', () => {
    const photos = [{ body: PHOTO_PLACEHOLDER, image_path: 'a.jpg' }, { body: 'photo of the lab', image_path: 'b.jpg' }, { body: PHOTO_PLACEHOLDER, image_path: null }];
    expect(searchMessages(photos, 'photo')).toEqual([photos[1], photos[2]]);
  });
  it('finds Kannada text', () => expect(hits('ಕ್ಯಾಂಟೀನ್')).toEqual(['ಕ್ಯಾಂಟೀನ್ ನಲ್ಲಿ ಸಿಗೋಣ']));
});
