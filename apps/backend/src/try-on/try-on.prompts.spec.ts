import { DEFAULT_AVATAR_CONFIG } from '@libas/shared';
import { ImageSourceError, loadImage } from './image-source';
import { describeHairColor, describePerson, describeSkin, modelPhotoPrompt, outfitPrompt } from './try-on.prompts';

describe('try-on prompts', () => {
  it('describes skin and hair colours in words', () => {
    expect(describeSkin('#F7DCC6')).toBe('very fair');
    expect(describeSkin('#5A3825')).toBe('dark brown');
    expect(describeHairColor('#111111')).toBe('black');
    expect(describeHairColor('#A23A1E')).toBe('copper red');
    expect(describeHairColor('#E6C98A')).toBe('blonde');
  });

  it('describes the avatar as a person', () => {
    const text = describePerson(
      { ...DEFAULT_AVATAR_CONFIG, hairStyle: 'afro', hairColor: '#111111', facialHair: 'full-beard', bodyType: 'athletic' },
      'male',
    );
    expect(text).toContain('young adult man');
    expect(text).toContain('black hair (a full rounded afro)');
    expect(text).toContain('a full beard');
    expect(text).toContain('athletic');
  });

  it('describes a bald avatar without a hair colour', () => {
    expect(describePerson({ ...DEFAULT_AVATAR_CONFIG, hairStyle: 'bald' }, null)).toContain('a clean-shaven bald head');
  });

  it('asks for a full-body studio photo', () => {
    expect(modelPhotoPrompt(DEFAULT_AVATAR_CONFIG, 'female')).toMatch(/Full-body.*young adult woman/);
  });

  it('lists every product with its image number and colour', () => {
    const prompt = outfitPrompt([
      { name: 'Sky blue oxford shirt', description: 'Timeless oxford shirt.', type: 'shirt / top', color: 'Bleu' },
      { name: 'Beige handbag', description: 'Faux-leather handbag.', type: 'accessory', color: null },
    ]);
    expect(prompt).toContain('Image 2: "Sky blue oxford shirt" in Bleu (shirt / top)');
    expect(prompt).toContain('Image 3: "Beige handbag" (accessory)');
    expect(prompt).toContain('bags held in a hand');
  });
});

describe('loadImage', () => {
  it('refuses hosts that are not allow-listed', async () => {
    await expect(loadImage('https://169.254.169.254/latest', ['images.unsplash.com'])).rejects.toBeInstanceOf(ImageSourceError);
    await expect(loadImage('http://images.unsplash.com/photo-1', ['images.unsplash.com'])).rejects.toBeInstanceOf(ImageSourceError);
    await expect(loadImage('file:///etc/passwd', ['images.unsplash.com'])).rejects.toBeInstanceOf(ImageSourceError);
  });

  it('only reads image files from the uploads folder', async () => {
    await expect(loadImage('/uploads/../../.env', [])).rejects.toBeInstanceOf(ImageSourceError);
  });
});
