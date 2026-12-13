export interface PresetAvatarItem {
  id: string;
  category: 'girls' | 'boys' | 'animals';
  categoryLabel: string;
  label: string;
  url: string;
}

export const OWNER_EXCLUSIVE_AVATAR = '/images/sheikh-owner.jpg';

export const PRESET_AVATARS: PresetAvatarItem[] = [
  // 10 Girls Avatars
  { id: 'girl-01', category: 'girls', categoryLabel: 'بنات', label: 'أميرة البنفسج', url: '/avatars/girl-01.svg' },
  { id: 'girl-02', category: 'girls', categoryLabel: 'بنات', label: 'وردة الياسمين', url: '/avatars/girl-02.svg' },
  { id: 'girl-03', category: 'girls', categoryLabel: 'بنات', label: 'نجمة الزمرد', url: '/avatars/girl-03.svg' },
  { id: 'girl-04', category: 'girls', categoryLabel: 'بنات', label: 'لؤلؤة السماء', url: '/avatars/girl-04.svg' },
  { id: 'girl-05', category: 'girls', categoryLabel: 'بنات', label: 'قمر البادية', url: '/avatars/girl-05.svg' },
  { id: 'girl-06', category: 'girls', categoryLabel: 'بنات', label: 'فراشة الأوركيد', url: '/avatars/girl-06.svg' },
  { id: 'girl-07', category: 'girls', categoryLabel: 'بنات', label: 'نسيم الفيروز', url: '/avatars/girl-07.svg' },
  { id: 'girl-08', category: 'girls', categoryLabel: 'بنات', label: 'جورية الخليج', url: '/avatars/girl-08.svg' },
  { id: 'girl-09', category: 'girls', categoryLabel: 'بنات', label: 'سحابة الليل', url: '/avatars/girl-09.svg' },
  { id: 'girl-10', category: 'girls', categoryLabel: 'بنات', label: 'تاج الورد', url: '/avatars/girl-10.svg' },

  // 10 Boys Avatars
  { id: 'boy-01', category: 'boys', categoryLabel: 'شباب', label: 'شهم المجلس', url: '/avatars/boy-01.svg' },
  { id: 'boy-02', category: 'boys', categoryLabel: 'شباب', label: 'الهادئ الأنيق', url: '/avatars/boy-02.svg' },
  { id: 'boy-03', category: 'boys', categoryLabel: 'شباب', label: 'أصيل الصحراء', url: '/avatars/boy-03.svg' },
  { id: 'boy-04', category: 'boys', categoryLabel: 'شباب', label: 'فارس المساء', url: '/avatars/boy-04.svg' },
  { id: 'boy-05', category: 'boys', categoryLabel: 'شباب', label: 'نجم السمر', url: '/avatars/boy-05.svg' },
  { id: 'boy-06', category: 'boys', categoryLabel: 'شباب', label: 'نسيم البحر', url: '/avatars/boy-06.svg' },
  { id: 'boy-07', category: 'boys', categoryLabel: 'شباب', label: 'الذوق العصري', url: '/avatars/boy-07.svg' },
  { id: 'boy-08', category: 'boys', categoryLabel: 'شباب', label: 'حكيم الخيمة', url: '/avatars/boy-08.svg' },
  { id: 'boy-09', category: 'boys', categoryLabel: 'شباب', label: 'رفيق الدرب', url: '/avatars/boy-09.svg' },
  { id: 'boy-10', category: 'boys', categoryLabel: 'شباب', label: 'الكلاسيكي', url: '/avatars/boy-10.svg' },

  // 10 Animals Avatars
  { id: 'animal-01', category: 'animals', categoryLabel: 'حيوانات', label: 'الأسد الذهبي', url: '/avatars/animal-01.svg' },
  { id: 'animal-02', category: 'animals', categoryLabel: 'حيوانات', label: 'صقر الصحراء', url: '/avatars/animal-02.svg' },
  { id: 'animal-03', category: 'animals', categoryLabel: 'حيوانات', label: 'ثعلب الرمال', url: '/avatars/animal-03.svg' },
  { id: 'animal-04', category: 'animals', categoryLabel: 'حيوانات', label: 'الذئب الفضي', url: '/avatars/animal-04.svg' },
  { id: 'animal-05', category: 'animals', categoryLabel: 'حيوانات', label: 'سفينة الصحراء', url: '/avatars/animal-05.svg' },
  { id: 'animal-06', category: 'animals', categoryLabel: 'حيوانات', label: 'الجواد العربي', url: '/avatars/animal-06.svg' },
  { id: 'animal-07', category: 'animals', categoryLabel: 'حيوانات', label: 'قطة القمر', url: '/avatars/animal-07.svg' },
  { id: 'animal-08', category: 'animals', categoryLabel: 'حيوانات', label: 'باندا الواحة', url: '/avatars/animal-08.svg' },
  { id: 'animal-09', category: 'animals', categoryLabel: 'حيوانات', label: 'الفراشة الملكية', url: '/avatars/animal-09.svg' },
  { id: 'animal-10', category: 'animals', categoryLabel: 'حيوانات', label: 'بومة الحكمة', url: '/avatars/animal-10.svg' },
];

const ALLOWED_PRESET_SET = new Set(PRESET_AVATARS.map((a) => a.url));

export function isAllowedPresetAvatar(url: string | undefined | null): boolean {
  if (!url) return false;
  return ALLOWED_PRESET_SET.has(url.trim());
}

export function isOwnerExclusiveAvatar(url: string | undefined | null): boolean {
  if (!url) return false;
  const lower = url.trim().toLowerCase();
  return lower.includes('sheikh-owner') || lower.includes('sheikh_owner_avatar') || lower.includes('cartoon_royal_king_sheikh');
}
