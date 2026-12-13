import React from 'react';
import marhabaImg from '../assets/images/kheimtna_smiley_marhaba_1796986048539.jpg';
import coffeeImg from '../assets/images/kheimtna_smiley_coffee_1796986051612.jpg';
import laughImg from '../assets/images/kheimtna_smiley_laugh_1796986052278.jpg';
import loveImg from '../assets/images/kheimtna_smiley_love_1796986051619.jpg';
import kafuImg from '../assets/images/kheimtna_smiley_kafu_1796986051798.jpg';
import kingImg from '../assets/images/kheimtna_smiley_king_1796986054467.jpg';

export type KheimtnaStickerCategoryId =
  | 'ai'
  | 'classic'
  | 'emotions'
  | 'love'
  | 'majlis'
  | 'luxury'
  | 'reactions';

export interface KheimtnaStickerCategoryMeta {
  id: KheimtnaStickerCategoryId;
  label: string;
  accent: string;
}

export const KHEIMTNA_STICKER_CATEGORIES: KheimtnaStickerCategoryMeta[] = [
  { id: 'ai', label: 'الذكية 3D', accent: '#D4AF37' },
  { id: 'emotions', label: 'مشاعر وتعابير', accent: '#FBBF24' },
  { id: 'love', label: 'محبة وترحيب', accent: '#FB7185' },
  { id: 'majlis', label: 'الخيمة والتراث', accent: '#F59E0B' },
  { id: 'luxury', label: 'فخامة وملوكية', accent: '#60A5FA' },
  { id: 'reactions', label: 'ردود وتفاعل', accent: '#34D399' },
  { id: 'classic', label: 'الأساسية', accent: '#C084FC' },
];

type FaceSpec = {
  kind: 'face';
  bg1: string;
  bg2: string;
  face1: string;
  face2: string;
  eyes: 'normal' | 'happy' | 'wink' | 'wide' | 'sad' | 'angry' | 'sleep' | 'shades' | 'hearts' | 'stars' | 'dizzy' | 'side' | 'calm' | 'smirk';
  mouth: 'smile' | 'big' | 'laugh' | 'open' | 'sad' | 'angry' | 'sleep' | 'kiss' | 'flat' | 'smirk' | 'shy' | 'yawn' | 'whistle' | 'grin';
  accessory?: 'none' | 'agal' | 'crown' | 'halo' | 'party' | 'tears' | 'sweat' | 'zzz' | 'sparkles' | 'blush' | 'hearts' | 'steam' | 'question' | 'flame';
};

type MotifSpec = {
  kind: 'motif';
  bg1: string;
  bg2: string;
  fg1: string;
  fg2: string;
  motif: string;
};

type StampSpec = {
  kind: 'stamp';
  bg1: string;
  bg2: string;
  ring: string;
  text: string;
  sub?: string;
  ornament: 'star' | 'crown' | 'flame' | 'heart' | 'check' | 'bolt' | 'moon' | 'spark';
};

export interface KheimtnaStickerDef {
  id: string;
  token: string;
  label: string;
  category: KheimtnaStickerCategoryId;
  kind: 'ai' | 'svg' | 'face' | 'motif' | 'stamp';
  src?: string;
  accent: string;
  spec?: FaceSpec | MotifSpec | StampSpec;
}

export const KHEIMTNA_AI_STICKERS: KheimtnaStickerDef[] = [
  { id: 'marhaba', token: '[[ksticker:marhaba]]', label: 'يا هلا ومرحبا', category: 'ai', kind: 'ai', src: marhabaImg, accent: '#D4AF37' },
  { id: 'coffee', token: '[[ksticker:coffee]]', label: 'حيّاكم عالقهوة', category: 'ai', kind: 'ai', src: coffeeImg, accent: '#F59E0B' },
  { id: 'laugh', token: '[[ksticker:laugh]]', label: 'هههههه', category: 'ai', kind: 'ai', src: laughImg, accent: '#38BDF8' },
  { id: 'love', token: '[[ksticker:love]]', label: 'يا زينكم', category: 'ai', kind: 'ai', src: loveImg, accent: '#F43F5E' },
  { id: 'kafu', token: '[[ksticker:kafu]]', label: 'كفو والله', category: 'ai', kind: 'ai', src: kafuImg, accent: '#EAB308' },
  { id: 'king', token: '[[ksticker:king]]', label: 'فخامة ملكية', category: 'ai', kind: 'ai', src: kingImg, accent: '#60A5FA' },
];

export const KHEIMTNA_SVG_STICKERS: KheimtnaStickerDef[] = [
  { id: 'tent', token: '[[ksticker:tent]]', label: 'منوّرين الخيمة', category: 'classic', kind: 'svg', accent: '#D4AF37' },
  { id: 'fire', token: '[[ksticker:fire]]', label: 'شبة النار', category: 'classic', kind: 'svg', accent: '#F97316' },
  { id: 'moon', token: '[[ksticker:moon]]', label: 'مسّاكم خير', category: 'classic', kind: 'svg', accent: '#A78BFA' },
  { id: 'rose', token: '[[ksticker:rose]]', label: 'باقة ورد', category: 'classic', kind: 'svg', accent: '#FB7185' },
  { id: 'gem', token: '[[ksticker:gem]]', label: 'حضور ياقوتي', category: 'classic', kind: 'svg', accent: '#3B82F6' },
  { id: 'star', token: '[[ksticker:star]]', label: 'نجم المجلس', category: 'classic', kind: 'svg', accent: '#FACC15' },
];

const mkFace = (id: string, label: string, accent: string, s: Omit<FaceSpec, 'kind'>): KheimtnaStickerDef => ({
  id,
  token: `[[ksticker:${id}]]`,
  label,
  category: 'emotions',
  kind: 'face',
  accent,
  spec: { kind: 'face', ...s },
});

const mkMotif = (
  id: string,
  label: string,
  category: 'love' | 'majlis' | 'luxury',
  accent: string,
  bg1: string,
  bg2: string,
  fg1: string,
  fg2: string,
  motif: string
): KheimtnaStickerDef => ({
  id,
  token: `[[ksticker:${id}]]`,
  label,
  category,
  kind: 'motif',
  accent,
  spec: { kind: 'motif', bg1, bg2, fg1, fg2, motif },
});

const mkStamp = (
  id: string,
  label: string,
  accent: string,
  bg1: string,
  bg2: string,
  text: string,
  ornament: StampSpec['ornament'],
  sub?: string
): KheimtnaStickerDef => ({
  id,
  token: `[[ksticker:${id}]]`,
  label,
  category: 'reactions',
  kind: 'stamp',
  accent,
  spec: { kind: 'stamp', bg1, bg2, ring: accent, text, sub, ornament },
});

// 1) مشاعر وتعابير (20 سمايل)
const EMOTION_STICKERS: KheimtnaStickerDef[] = [
  mkFace('em_smile', 'مبتسم', '#FBBF24', { bg1: '#3B280E', bg2: '#120D08', face1: '#FDE68A', face2: '#D97706', eyes: 'normal', mouth: 'smile', accessory: 'blush' }),
  mkFace('em_joy', 'ضاحك جداً', '#38BDF8', { bg1: '#0C2D48', bg2: '#0B0F17', face1: '#FEF08A', face2: '#EAB308', eyes: 'happy', mouth: 'laugh', accessory: 'tears' }),
  mkFace('em_wink', 'غمزة', '#F59E0B', { bg1: '#3A230D', bg2: '#120C08', face1: '#FDE68A', face2: '#EA580C', eyes: 'wink', mouth: 'grin', accessory: 'sparkles' }),
  mkFace('em_shy', 'خجلان', '#FB7185', { bg1: '#421222', bg2: '#14090D', face1: '#FDE68A', face2: '#F59E0B', eyes: 'calm', mouth: 'shy', accessory: 'blush' }),
  mkFace('em_wow', 'متفاجئ', '#A78BFA', { bg1: '#281548', bg2: '#0F0A18', face1: '#FEF08A', face2: '#D97706', eyes: 'wide', mouth: 'open', accessory: 'sparkles' }),
  mkFace('em_sad', 'حزين', '#60A5FA', { bg1: '#122645', bg2: '#090F1A', face1: '#FDE68A', face2: '#CA8A04', eyes: 'sad', mouth: 'sad', accessory: 'tears' }),
  mkFace('em_angry', 'غاضب', '#EF4444', { bg1: '#4A0F12', bg2: '#160808', face1: '#FCA5A5', face2: '#DC2626', eyes: 'angry', mouth: 'angry', accessory: 'steam' }),
  mkFace('em_sleepy', 'نعسان', '#818CF8', { bg1: '#1B1E47', bg2: '#0B0C1A', face1: '#FDE68A', face2: '#B45309', eyes: 'sleep', mouth: 'sleep', accessory: 'zzz' }),
  mkFace('em_cool', 'رائق', '#D4AF37', { bg1: '#352910', bg2: '#110E08', face1: '#FEF08A', face2: '#CA8A04', eyes: 'shades', mouth: 'smirk', accessory: 'sparkles' }),
  mkFace('em_think', 'مفكّر', '#2DD4BF', { bg1: '#0D3331', bg2: '#081414', face1: '#FDE68A', face2: '#D97706', eyes: 'side', mouth: 'flat', accessory: 'question' }),
  mkFace('em_party', 'محتفل', '#F472B6', { bg1: '#431434', bg2: '#150812', face1: '#FEF08A', face2: '#F59E0B', eyes: 'happy', mouth: 'big', accessory: 'party' }),
  mkFace('em_angel', 'بريء', '#93C5FD', { bg1: '#14294A', bg2: '#0A101B', face1: '#FEF9C3', face2: '#EAB308', eyes: 'calm', mouth: 'smile', accessory: 'halo' }),
  mkFace('em_starry', 'متشوّق', '#FACC15', { bg1: '#3B2F0B', bg2: '#120F07', face1: '#FEF08A', face2: '#D97706', eyes: 'stars', mouth: 'big', accessory: 'sparkles' }),
  mkFace('em_love_eyes', 'معجب', '#F43F5E', { bg1: '#470D1D', bg2: '#16070B', face1: '#FDE68A', face2: '#EA580C', eyes: 'hearts', mouth: 'big', accessory: 'hearts' }),
  mkFace('em_dizzy', 'دايخ', '#C084FC', { bg1: '#2F154A', bg2: '#11081A', face1: '#FDE68A', face2: '#B45309', eyes: 'dizzy', mouth: 'open', accessory: 'sweat' }),
  mkFace('em_proud', 'فخور', '#EAB308', { bg1: '#3B2A0C', bg2: '#120E07', face1: '#FEF08A', face2: '#B45309', eyes: 'smirk', mouth: 'smirk', accessory: 'agal' }),
  mkFace('em_yawn', 'يتثاءب', '#67E8F9', { bg1: '#0E313B', bg2: '#081317', face1: '#FDE68A', face2: '#CA8A04', eyes: 'sleep', mouth: 'yawn', accessory: 'zzz' }),
  mkFace('em_sweat', 'محرج', '#38BDF8', { bg1: '#102C42', bg2: '#091119', face1: '#FDE68A', face2: '#D97706', eyes: 'wide', mouth: 'shy', accessory: 'sweat' }),
  mkFace('em_kiss', 'قبلة ودّ', '#FB7185', { bg1: '#451120', bg2: '#15080C', face1: '#FEF08A', face2: '#F59E0B', eyes: 'wink', mouth: 'kiss', accessory: 'hearts' }),
  mkFace('em_hyped', 'متحمس', '#FB923C', { bg1: '#451C0A', bg2: '#160B06', face1: '#FEF08A', face2: '#EA580C', eyes: 'happy', mouth: 'laugh', accessory: 'flame' }),
];

// 2) محبة وترحيب (20 سمايل)
const LOVE_STICKERS: KheimtnaStickerDef[] = [
  mkMotif('lv_ruby_heart', 'قلب ياقوتي', 'love', '#F43F5E', '#4C0519', '#14070B', '#FB7185', '#BE123C', 'heart'),
  mkMotif('lv_gold_heart', 'قلب ذهبي', 'love', '#FBBF24', '#3F2A09', '#140E07', '#FEF08A', '#B45309', 'heart'),
  mkMotif('lv_blue_heart', 'قلب أزرق', 'love', '#38BDF8', '#0C2D48', '#08111A', '#7DD3FC', '#0284C7', 'heart'),
  mkMotif('lv_green_heart', 'قلب أخضر', 'love', '#34D399', '#063B2C', '#071410', '#6EE7B7', '#059669', 'heart'),
  mkMotif('lv_purple_heart', 'قلب بنفسجي', 'love', '#C084FC', '#2E1065', '#10081C', '#E9D5FF', '#7E22CE', 'heart'),
  mkMotif('lv_double_heart', 'قلوب متطايرة', 'love', '#FB7185', '#4A0E24', '#15080D', '#FDA4AF', '#E11D48', 'double_heart'),
  mkMotif('lv_spark_heart', 'قلب متألق', 'love', '#F472B6', '#4A1032', '#150810', '#FBCFE8', '#DB2777', 'spark_heart'),
  mkMotif('lv_crown_heart', 'حب ملكي', 'love', '#D4AF37', '#3D1520', '#14080B', '#F43F5E', '#FDE047', 'crown_heart'),
  mkMotif('lv_red_rose', 'وردة حمراء', 'love', '#E11D48', '#450A18', '#14070A', '#FB7185', '#9F1239', 'flower'),
  mkMotif('lv_gold_rose', 'وردة ذهبية', 'love', '#F59E0B', '#3D2709', '#140E07', '#FDE68A', '#B45309', 'flower'),
  mkMotif('lv_pink_lotus', 'زهرة اللوتس', 'love', '#F472B6', '#42122F', '#140810', '#F9A8D4', '#BE185D', 'lotus'),
  mkMotif('lv_jasmine', 'باقة ياسمين', 'love', '#E2E8F0', '#1E293B', '#0B0F17', '#F8FAFC', '#94A3B8', 'flower'),
  mkMotif('lv_morning', 'صباح الورد', 'love', '#FBBF24', '#452408', '#150E06', '#FEF08A', '#F97316', 'sunrise'),
  mkMotif('lv_evening', 'مساء العسل', 'love', '#A78BFA', '#26144A', '#0D0819', '#FDE68A', '#7C3AED', 'crescent_star'),
  mkMotif('lv_goodnight', 'تصبحون بخير', 'love', '#818CF8', '#171C47', '#090B1A', '#C7D2FE', '#4F46E5', 'sleep_moon'),
  mkMotif('lv_letter', 'رسالة محبة', 'love', '#FB7185', '#421022', '#14080C', '#FFE4E6', '#E11D48', 'love_letter'),
  mkMotif('lv_gift', 'هدية غالية', 'love', '#D4AF37', '#3B280A', '#130D06', '#FDE047', '#DC2626', 'gift_box'),
  mkMotif('lv_ribbon', 'شكراً جزيلاً', 'love', '#34D399', '#093829', '#07130F', '#6EE7B7', '#10B981', 'ribbon_heart'),
  mkMotif('lv_infinity', 'دامت محبتنا', 'love', '#F59E0B', '#3B220B', '#140C07', '#FDE68A', '#EA580C', 'infinity'),
  mkMotif('lv_wreath', 'أهلاً بالغالي', 'love', '#D4AF37', '#293314', '#0E1208', '#FDE047', '#65A30D', 'wreath'),
];

// 3) الخيمة والتراث (20 سمايل)
const MAJLIS_STICKERS: KheimtnaStickerDef[] = [
  mkMotif('mj_dallah', 'دلة قهوة', 'majlis', '#D4AF37', '#3D2B0D', '#120D07', '#FDE68A', '#B45309', 'dallah'),
  mkMotif('mj_finjan', 'فنجان هيل', 'majlis', '#F59E0B', '#3E230A', '#130B06', '#FEF3C7', '#D97706', 'finjan'),
  mkMotif('mj_karak', 'شاي كرك', 'majlis', '#FB923C', '#421F0B', '#140B06', '#FED7AA', '#C2410C', 'tea_cup'),
  mkMotif('mj_teapot', 'براد شاي', 'majlis', '#EAB308', '#3B2C0A', '#120E06', '#FEF08A', '#A16207', 'teapot'),
  mkMotif('mj_palm', 'نخلة واحة', 'majlis', '#22C55E', '#11381B', '#08140B', '#4ADE80', '#92400E', 'palm'),
  mkMotif('mj_dunes', 'كثبان ذهبية', 'majlis', '#F59E0B', '#45260A', '#150D06', '#FCD34D', '#B45309', 'dunes'),
  mkMotif('mj_lantern', 'فانوس تراثي', 'majlis', '#FBBF24', '#3E2B0A', '#130E06', '#FEF08A', '#D97706', 'lantern'),
  mkMotif('mj_mabkhara', 'مبخرة عود', 'majlis', '#D4AF37', '#332414', '#110C08', '#FDE68A', '#92400E', 'mabkhara'),
  mkMotif('mj_dates', 'تمر خلاص', 'majlis', '#D97706', '#3B1E0B', '#130A06', '#F59E0B', '#78350F', 'dates'),
  mkMotif('mj_swords', 'سيف ودرع', 'majlis', '#E2E8F0', '#242B38', '#0B0E14', '#F8FAFC', '#D4AF37', 'swords'),
  mkMotif('mj_oud', 'عود شرقي', 'majlis', '#EA580C', '#401D0C', '#140A06', '#FDBA74', '#9A3412', 'oud'),
  mkMotif('mj_drum', 'طبلة سمر', 'majlis', '#F59E0B', '#3D210E', '#130B07', '#FDE68A', '#B45309', 'drum'),
  mkMotif('mj_sadu', 'نقشة سدو', 'majlis', '#EF4444', '#421014', '#140708', '#FDE047', '#DC2626', 'sadu'),
  mkMotif('mj_camel', 'جمل الصحراء', 'majlis', '#D97706', '#3E260C', '#130D07', '#FCD34D', '#92400E', 'camel'),
  mkMotif('mj_falcon', 'صقر حر', 'majlis', '#FBBF24', '#332410', '#110C07', '#FDE68A', '#78350F', 'falcon'),
  mkMotif('mj_crescent', 'هلال البادية', 'majlis', '#FDE047', '#1C1D42', '#090A18', '#FEF08A', '#CA8A04', 'crescent_star'),
  mkMotif('mj_suhail', 'نجمة سهيل', 'majlis', '#38BDF8', '#0D2742', '#07101A', '#BAE6FD', '#0284C7', 'compass_star'),
  mkMotif('mj_oasis', 'بئر الواحة', 'majlis', '#06B6D4', '#0A313D', '#071217', '#67E8F9', '#0E7490', 'oasis'),
  mkMotif('mj_mosque', 'ليالي رمضانية', 'majlis', '#10B981', '#08382A', '#061410', '#6EE7B7', '#D4AF37', 'dome'),
  mkMotif('mj_samar', 'جلسة سمر', 'majlis', '#F97316', '#421A0A', '#140A06', '#FDBA74', '#DC2626', 'campfire'),
];

// 4) فخامة وملوكية (20 سمايل)
const LUXURY_STICKERS: KheimtnaStickerDef[] = [
  mkMotif('lx_crown', 'تاج السلطان', 'luxury', '#FDE047', '#3F2E0A', '#130E06', '#FEF08A', '#B45309', 'crown'),
  mkMotif('lx_diamond', 'ألماسة زرقاء', 'luxury', '#60A5FA', '#11264D', '#080F1D', '#BFDBFE', '#2563EB', 'diamond'),
  mkMotif('lx_emerald', 'زمرد أخضر', 'luxury', '#34D399', '#073B2B', '#061410', '#A7F3D0', '#059669', 'emerald'),
  mkMotif('lx_ruby', 'ياقوت أحمر', 'luxury', '#FB7185', '#4A081C', '#15060B', '#FECDD3', '#E11D48', 'ruby'),
  mkMotif('lx_amethyst', 'جمشت ملكي', 'luxury', '#C084FC', '#2E1065', '#0F071E', '#E9D5FF', '#7C3AED', 'emerald'),
  mkMotif('lx_pearl', 'لؤلؤة فاخرة', 'luxury', '#E2E8F0', '#1E293B', '#0B0F17', '#FFFFFF', '#94A3B8', 'pearl'),
  mkMotif('lx_trophy', 'كأس البطولة', 'luxury', '#FBBF24', '#3E2B09', '#130E06', '#FEF08A', '#D97706', 'trophy'),
  mkMotif('lx_medal', 'ميدالية ذهب', 'luxury', '#F59E0B', '#3D2509', '#130C06', '#FDE68A', '#DC2626', 'medal'),
  mkMotif('lx_shield', 'درع الفارس', 'luxury', '#38BDF8', '#0D2947', '#08101A', '#BAE6FD', '#D4AF37', 'shield'),
  mkMotif('lx_scepter', 'صولجان ملكي', 'luxury', '#D4AF37', '#38260B', '#120D06', '#FDE047', '#92400E', 'scepter'),
  mkMotif('lx_key', 'مفتاح ذهبي', 'luxury', '#EAB308', '#3B2B0A', '#120E06', '#FEF08A', '#A16207', 'key'),
  mkMotif('lx_coin', 'عملة ذهبية', 'luxury', '#FBBF24', '#3D2908', '#130D06', '#FEF08A', '#B45309', 'coin'),
  mkMotif('lx_chest', 'صندوق كنز', 'luxury', '#F59E0B', '#3D200B', '#130B06', '#FCD34D', '#78350F', 'chest'),
  mkMotif('lx_quill', 'ريشة ذهبية', 'luxury', '#FDE68A', '#302512', '#100C08', '#FEF9C3', '#B45309', 'quill'),
  mkMotif('lx_compass', 'بوصلة النخبة', 'luxury', '#2DD4BF', '#0A3330', '#061413', '#99F6E4', '#D4AF37', 'compass_star'),
  mkMotif('lx_bolt', 'شرارة ملكية', 'luxury', '#FACC15', '#3D2E07', '#130E05', '#FEF08A', '#EA580C', 'bolt'),
  mkMotif('lx_ring', 'خاتم ألماس', 'luxury', '#93C5FD', '#15284A', '#09101C', '#DBEAFE', '#D4AF37', 'ring'),
  mkMotif('lx_seal', 'ختم الشيوخ', 'luxury', '#D4AF37', '#3F1218', '#140709', '#FDE047', '#B91C1C', 'seal'),
  mkMotif('lx_halo', 'هالة نور', 'luxury', '#FDE047', '#352B10', '#110E07', '#FEF9C3', '#D4AF37', 'halo_ring'),
  mkMotif('lx_wings', 'أجنحة المجد', 'luxury', '#F8FAFC', '#262B38', '#0C0E14', '#FFFFFF', '#D4AF37', 'wings'),
];

// 5) ردود وتفاعل (20 سمايل)
const REACTION_STICKERS: KheimtnaStickerDef[] = [
  mkStamp('rx_kafu', 'كفو عليك', '#D4AF37', '#3D2B0B', '#120D06', 'كفو!', 'crown', 'والله'),
  mkStamp('rx_100', 'ممتاز 100%', '#34D399', '#073B2A', '#06140F', '100%', 'check', 'ممتاز'),
  mkStamp('rx_sah', 'صح لسانك', '#FBBF24', '#3E2809', '#130D06', 'صح', 'star', 'لسانك'),
  mkStamp('rx_bravo', 'أحسنت', '#38BDF8', '#0C2D48', '#07101A', 'برافو', 'spark'),
  mkStamp('rx_fire', 'نار وشرار', '#F97316', '#471908', '#150905', 'نار!', 'flame', 'رهيب'),
  mkStamp('rx_wow', 'واو رهيب', '#C084FC', '#2E1065', '#10071D', 'واو!', 'spark', 'خيال'),
  mkStamp('rx_yalla', 'يلا نبدأ', '#22C55E', '#0D3B1E', '#07140C', 'يلّا', 'bolt', 'نبدأ'),
  mkStamp('rx_wait', 'لحظة شوي', '#F59E0B', '#3D240A', '#130C06', 'لحظة', 'moon', 'شوي'),
  mkStamp('rx_ok', 'تمام التمام', '#10B981', '#073828', '#06140F', 'تمام', 'check', 'أبشر'),
  mkStamp('rx_absher', 'أبشر بعزك', '#D4AF37', '#3A280C', '#120D06', 'أبشر', 'crown', 'بعزك'),
  mkStamp('rx_no', 'لا لا', '#FB7185', '#4A0C1D', '#15070B', 'لا لا', 'bolt'),
  mkStamp('rx_true', 'صدقت والله', '#60A5FA', '#0F274A', '#08101C', 'صدقت', 'check'),
  mkStamp('rx_legend', 'أسطورة', '#FACC15', '#3F2F07', '#130E05', 'أسطورة', 'crown'),
  mkStamp('rx_hero', 'بطل المجلس', '#FB923C', '#451C09', '#150A05', 'بطل', 'star'),
  mkStamp('rx_welcome', 'أرحبوا', '#D4AF37', '#38240E', '#120C07', 'أرحبوا', 'star', 'يا هلا'),
  mkStamp('rx_mnwr', 'منوّرنا', '#FDE047', '#3C2D09', '#120E06', 'منوّر', 'spark', 'المجلس'),
  mkStamp('rx_thanks', 'يعطيك العافية', '#2DD4BF', '#093432', '#061413', 'شكراً', 'heart', 'جزيلاً'),
  mkStamp('rx_masha', 'ما شاء الله', '#34D399', '#083A29', '#06140F', 'ماشاء', 'moon', 'الله'),
  mkStamp('rx_dua', 'الله يوفقك', '#A78BFA', '#27134A', '#0E0819', 'موفّق', 'moon', 'بإذن الله'),
  mkStamp('rx_vip', 'حضور VIP', '#D4AF37', '#1E2538', '#0A0D16', 'VIP', 'crown', 'خيمتنا'),
];

export const ALL_KHEIMTNA_STICKERS: KheimtnaStickerDef[] = [
  ...KHEIMTNA_AI_STICKERS,
  ...EMOTION_STICKERS,
  ...LOVE_STICKERS,
  ...MAJLIS_STICKERS,
  ...LUXURY_STICKERS,
  ...REACTION_STICKERS,
  ...KHEIMTNA_SVG_STICKERS,
];

export function getStickersByCategory(cat: KheimtnaStickerCategoryId): KheimtnaStickerDef[] {
  return ALL_KHEIMTNA_STICKERS.filter((s) => s.category === cat);
}

const STICKER_BY_ID = new Map<string, KheimtnaStickerDef>(
  ALL_KHEIMTNA_STICKERS.map((s) => [s.id, s])
);

const EXACT_TOKEN_RE = /^\[\[ksticker:([a-z0-9_-]+)\]\]$/i;
const ANY_TOKEN_RE = /\[\[ksticker:([a-z0-9_-]+)\]\]/gi;

export function getKheimtnaSticker(content?: string | null): KheimtnaStickerDef | null {
  if (!content) return null;
  const match = content.trim().match(EXACT_TOKEN_RE);
  if (!match) return null;
  return STICKER_BY_ID.get(match[1].toLowerCase()) || null;
}

export function formatStickerPreview(text: string): string {
  return text.replace(ANY_TOKEN_RE, (_m, id: string) => {
    const found = STICKER_BY_ID.get(id.toLowerCase());
    return found ? `✨ ${found.label}` : '✨ ملصق';
  });
}

function FaceStickerSvg({ id, spec }: { id: string; spec: FaceSpec }) {
  const bgId = `fbg-${id}`;
  const fgId = `ffg-${id}`;
  return (
    <svg viewBox="0 0 80 80" className="w-full h-full">
      <defs>
        <radialGradient id={bgId} cx="50%" cy="38%" r="68%">
          <stop offset="0%" stopColor={spec.bg1} />
          <stop offset="100%" stopColor={spec.bg2} />
        </radialGradient>
        <radialGradient id={fgId} cx="38%" cy="30%" r="68%">
          <stop offset="0%" stopColor={spec.face1} />
          <stop offset="100%" stopColor={spec.face2} />
        </radialGradient>
      </defs>
      <rect width="80" height="80" rx="18" fill={`url(#${bgId})`} />

      {/* Top accessories behind/above face */}
      {spec.accessory === 'halo' && (
        <ellipse cx="40" cy="14" rx="18" ry="4.5" fill="none" stroke="#FEF08A" strokeWidth="3" />
      )}
      {spec.accessory === 'party' && (
        <g>
          <polygon points="40,6 27,26 53,26" fill="#EC4899" stroke="#FDE047" strokeWidth="1.5" />
          <circle cx="40" cy="6" r="2.8" fill="#FDE047" />
          <path d="M32 18 L48 18" stroke="#38BDF8" strokeWidth="2.2" />
        </g>
      )}
      {spec.accessory === 'flame' && (
        <path d="M18 52 C14 34 24 22 30 16 C28 24 35 20 40 10 C45 20 52 24 50 16 C56 22 66 34 62 52 Z" fill="#F97316" opacity="0.55" />
      )}

      {/* Glossy 3D orb face */}
      <circle cx="40" cy="43" r="25" fill={`url(#${fgId})`} stroke="#FEF3C7" strokeOpacity="0.45" strokeWidth="1.5" />
      <ellipse cx="32" cy="30" rx="9" ry="4.5" fill="#FFFFFF" opacity="0.32" transform="rotate(-18 32 30)" />

      {/* Agal */}
      {spec.accessory === 'agal' && (
        <g>
          <rect x="17" y="21" width="46" height="5.5" rx="2.8" fill="#18181B" stroke="#D4AF37" strokeWidth="1.2" />
          <rect x="18" y="26" width="44" height="4.8" rx="2.4" fill="#09090B" stroke="#D4AF37" strokeWidth="1.1" />
          <rect x="36" y="20" width="8" height="11" rx="2" fill="#D4AF37" />
        </g>
      )}

      {/* Blush */}
      {(spec.accessory === 'blush' || spec.eyes === 'happy' || spec.eyes === 'hearts' || spec.mouth === 'kiss') && (
        <>
          <ellipse cx="24.5" cy="47" rx="4.6" ry="2.7" fill="#FB7185" opacity="0.62" />
          <ellipse cx="55.5" cy="47" rx="4.6" ry="2.7" fill="#FB7185" opacity="0.62" />
        </>
      )}

      {/* Eyes */}
      {spec.eyes === 'normal' && (
        <>
          <circle cx="31" cy="39" r="3.4" fill="#3B1D0A" />
          <circle cx="49" cy="39" r="3.4" fill="#3B1D0A" />
          <circle cx="32" cy="37.8" r="1.1" fill="#FFF" />
          <circle cx="50" cy="37.8" r="1.1" fill="#FFF" />
        </>
      )}
      {spec.eyes === 'happy' && (
        <>
          <path d="M26 40 Q31 33 36 40" fill="none" stroke="#3B1D0A" strokeWidth="3" strokeLinecap="round" />
          <path d="M44 40 Q49 33 54 40" fill="none" stroke="#3B1D0A" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {spec.eyes === 'wink' && (
        <>
          <path d="M26 40 Q31 35 36 40" fill="none" stroke="#3B1D0A" strokeWidth="3" strokeLinecap="round" />
          <circle cx="49" cy="39" r="3.5" fill="#3B1D0A" />
          <circle cx="50.1" cy="37.7" r="1.2" fill="#FFF" />
        </>
      )}
      {spec.eyes === 'wide' && (
        <>
          <circle cx="31" cy="39" r="5" fill="#FFF" />
          <circle cx="49" cy="39" r="5" fill="#FFF" />
          <circle cx="31" cy="39" r="2.7" fill="#1E1B4B" />
          <circle cx="49" cy="39" r="2.7" fill="#1E1B4B" />
        </>
      )}
      {spec.eyes === 'sad' && (
        <>
          <path d="M26 33 L35 36" stroke="#3B1D0A" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M54 33 L45 36" stroke="#3B1D0A" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="31" cy="40.5" r="3.2" fill="#3B1D0A" />
          <circle cx="49" cy="40.5" r="3.2" fill="#3B1D0A" />
        </>
      )}
      {spec.eyes === 'angry' && (
        <>
          <path d="M25 34 L36 38" stroke="#450A0A" strokeWidth="3" strokeLinecap="round" />
          <path d="M55 34 L44 38" stroke="#450A0A" strokeWidth="3" strokeLinecap="round" />
          <circle cx="31" cy="41.5" r="3" fill="#450A0A" />
          <circle cx="49" cy="41.5" r="3" fill="#450A0A" />
        </>
      )}
      {(spec.eyes === 'sleep' || spec.eyes === 'calm') && (
        <>
          <path d="M26 39 Q31 44 36 39" fill="none" stroke="#3B1D0A" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M44 39 Q49 44 54 39" fill="none" stroke="#3B1D0A" strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
      {spec.eyes === 'shades' && (
        <g>
          <rect x="20" y="34" width="17" height="10" rx="3.5" fill="#0F172A" stroke="#D4AF37" strokeWidth="1.6" />
          <rect x="43" y="34" width="17" height="10" rx="3.5" fill="#0F172A" stroke="#D4AF37" strokeWidth="1.6" />
          <line x1="37" y1="38" x2="43" y2="38" stroke="#D4AF37" strokeWidth="2" />
          <line x1="23" y1="37" x2="29" y2="41" stroke="#FFF" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="46" y1="37" x2="52" y2="41" stroke="#FFF" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      {spec.eyes === 'hearts' && (
        <>
          <path d="M31 44 C26 40 24 36.5 26.5 34.5 C28.5 33 30.3 34.5 31 36 C31.7 34.5 33.5 33 35.5 34.5 C38 36.5 36 40 31 44 Z" fill="#E11D48" />
          <path d="M49 44 C44 40 42 36.5 44.5 34.5 C46.5 33 48.3 34.5 49 36 C49.7 34.5 51.5 33 53.5 34.5 C56 36.5 54 40 49 44 Z" fill="#E11D48" />
        </>
      )}
      {spec.eyes === 'stars' && (
        <>
          <polygon points="31,32 32.8,36.5 37.5,37 33.8,40.2 35,44.8 31,42.3 27,44.8 28.2,40.2 24.5,37 29.2,36.5" fill="#7C2D12" />
          <polygon points="49,32 50.8,36.5 55.5,37 51.8,40.2 53,44.8 49,42.3 45,44.8 46.2,40.2 42.5,37 47.2,36.5" fill="#7C2D12" />
        </>
      )}
      {spec.eyes === 'dizzy' && (
        <>
          <path d="M27 35 L35 43 M35 35 L27 43" stroke="#3B1D0A" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M45 35 L53 43 M53 35 L45 43" stroke="#3B1D0A" strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
      {spec.eyes === 'side' && (
        <>
          <circle cx="31" cy="39" r="4.3" fill="#FFF" />
          <circle cx="49" cy="39" r="4.3" fill="#FFF" />
          <circle cx="29.3" cy="38.2" r="2.2" fill="#3B1D0A" />
          <circle cx="47.3" cy="38.2" r="2.2" fill="#3B1D0A" />
        </>
      )}
      {spec.eyes === 'smirk' && (
        <>
          <path d="M26 35 L35 37" stroke="#3B1D0A" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M45 36 Q49 33 54 35" fill="none" stroke="#3B1D0A" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="31" cy="40.5" r="3" fill="#3B1D0A" />
          <circle cx="49" cy="40.5" r="3" fill="#3B1D0A" />
        </>
      )}

      {/* Mouths */}
      {spec.mouth === 'smile' && <path d="M30 50 Q40 59 50 50" fill="none" stroke="#3B1D0A" strokeWidth="3" strokeLinecap="round" />}
      {spec.mouth === 'shy' && <path d="M34 52 Q40 56 46 52" fill="none" stroke="#3B1D0A" strokeWidth="2.6" strokeLinecap="round" />}
      {spec.mouth === 'grin' && <path d="M29 49 Q40 60 51 49 Z" fill="#FFF" stroke="#3B1D0A" strokeWidth="2" />}
      {spec.mouth === 'big' && (
        <g>
          <path d="M28 48 Q40 62 52 48 Z" fill="#5C1D0C" />
          <path d="M31 48 H49 V51 H31 Z" fill="#FFF" />
        </g>
      )}
      {spec.mouth === 'laugh' && (
        <g>
          <path d="M26 47 Q40 64 54 47 Z" fill="#5C1D0C" />
          <path d="M29 47 H51 V51 H29 Z" fill="#FFF" />
          <ellipse cx="40" cy="56.5" rx="6" ry="2.8" fill="#FB7185" />
        </g>
      )}
      {spec.mouth === 'open' && <ellipse cx="40" cy="53.5" rx="5.5" ry="6.5" fill="#5C1D0C" />}
      {spec.mouth === 'yawn' && <ellipse cx="40" cy="54" rx="6.5" ry="7.5" fill="#5C1D0C" />}
      {spec.mouth === 'sad' && <path d="M30 56 Q40 48 50 56" fill="none" stroke="#3B1D0A" strokeWidth="3" strokeLinecap="round" />}
      {spec.mouth === 'angry' && <path d="M29 56 Q40 49 51 56" fill="none" stroke="#450A0A" strokeWidth="3.2" strokeLinecap="round" />}
      {spec.mouth === 'sleep' && <circle cx="40" cy="53" r="3.4" fill="#5C1D0C" />}
      {spec.mouth === 'flat' && <line x1="33" y1="53" x2="47" y2="53" stroke="#3B1D0A" strokeWidth="2.8" strokeLinecap="round" />}
      {spec.mouth === 'smirk' && <path d="M32 53 Q42 56 50 49" fill="none" stroke="#3B1D0A" strokeWidth="3" strokeLinecap="round" />}
      {spec.mouth === 'kiss' && <path d="M37 50 Q42 52 37 54 Q42 56 37 58" fill="none" stroke="#BE123C" strokeWidth="2.8" strokeLinecap="round" />}

      {/* Side overlays */}
      {spec.accessory === 'tears' && (
        <>
          <path d="M21 46 C17 48 17 53 21 53 C24 53 24 49 21 46 Z" fill="#38BDF8" />
          <path d="M59 46 C63 48 63 53 59 53 C56 53 56 49 59 46 Z" fill="#38BDF8" />
        </>
      )}
      {spec.accessory === 'sweat' && (
        <path d="M61 23 C57 29 57 34 61 34 C65 34 65 29 61 23 Z" fill="#38BDF8" />
      )}
      {spec.accessory === 'zzz' && (
        <text x="54" y="23" fill="#C7D2FE" fontSize="11" fontWeight="900">Zz</text>
      )}
      {spec.accessory === 'question' && (
        <text x="58" y="25" fill="#5EEAD4" fontSize="15" fontWeight="900">؟</text>
      )}
      {spec.accessory === 'steam' && (
        <>
          <circle cx="19" cy="55" r="4" fill="#F8FAFC" opacity="0.7" />
          <circle cx="61" cy="55" r="4" fill="#F8FAFC" opacity="0.7" />
        </>
      )}
      {spec.accessory === 'sparkles' && (
        <>
          <circle cx="16" cy="20" r="2.2" fill="#FEF08A" />
          <circle cx="65" cy="22" r="2.5" fill="#FEF08A" />
          <circle cx="66" cy="60" r="1.8" fill="#FDE68A" />
        </>
      )}
      {spec.accessory === 'hearts' && (
        <path d="M62 24 C58 20.5 56.5 18 58.5 16.5 C60 15.3 61.4 16.5 62 17.8 C62.6 16.5 64 15.3 65.5 16.5 C67.5 18 66 20.5 62 24 Z" fill="#FB7185" />
      )}
    </svg>
  );
}

function MotifStickerSvg({ id, spec }: { id: string; spec: MotifSpec }) {
  const bgId = `mbg-${id}`;
  const fgId = `mfg-${id}`;
  return (
    <svg viewBox="0 0 80 80" className="w-full h-full">
      <defs>
        <radialGradient id={bgId} cx="50%" cy="35%" r="68%">
          <stop offset="0%" stopColor={spec.bg1} />
          <stop offset="100%" stopColor={spec.bg2} />
        </radialGradient>
        <linearGradient id={fgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={spec.fg1} />
          <stop offset="100%" stopColor={spec.fg2} />
        </linearGradient>
      </defs>
      <rect width="80" height="80" rx="18" fill={`url(#${bgId})`} />
      <circle cx="16" cy="16" r="1.6" fill="#FEF08A" opacity="0.65" />
      <circle cx="65" cy="18" r="2" fill="#FEF08A" opacity="0.55" />

      {spec.motif === 'heart' && (
        <path d="M40 62 C22 49 15 38 19 28 C23 19 34 19 40 28 C46 19 57 19 61 28 C65 38 58 49 40 62 Z" fill={`url(#${fgId})`} stroke="#FFF" strokeOpacity="0.35" strokeWidth="1.5" />
      )}
      {spec.motif === 'double_heart' && (
        <g>
          <path d="M32 54 C19 45 14 37 17 30 C20 24 28 24 32 30 C36 24 44 24 47 30 C50 37 45 45 32 54 Z" fill={spec.fg2} />
          <path d="M49 60 C37 51 32 43 35 36 C38 30 45 30 49 36 C53 30 60 30 63 36 C66 43 61 51 49 60 Z" fill={`url(#${fgId})`} stroke="#FFF" strokeOpacity="0.4" strokeWidth="1.2" />
        </g>
      )}
      {spec.motif === 'spark_heart' && (
        <g>
          <path d="M40 61 C23 49 17 39 20 30 C24 22 34 22 40 30 C46 22 56 22 60 30 C63 39 57 49 40 61 Z" fill={`url(#${fgId})`} />
          <polygon points="58,15 60,21 66,23 60,25 58,31 56,25 50,23 56,21" fill="#FEF08A" />
        </g>
      )}
      {spec.motif === 'crown_heart' && (
        <g>
          <path d="M40 64 C24 53 18 44 21 36 C25 28 34 28 40 36 C46 28 55 28 59 36 C62 44 56 53 40 64 Z" fill={spec.fg1} />
          <polygon points="27,28 25,17 34,23 40,14 46,23 55,17 53,28" fill={spec.fg2} />
        </g>
      )}
      {spec.motif === 'flower' && (
        <g>
          <path d="M40 44 V65" stroke="#22C55E" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="40" cy="24" r="9" fill={`url(#${fgId})`} />
          <circle cx="51" cy="32" r="9" fill={`url(#${fgId})`} />
          <circle cx="29" cy="32" r="9" fill={`url(#${fgId})`} />
          <circle cx="46" cy="42" r="9" fill={`url(#${fgId})`} />
          <circle cx="34" cy="42" r="9" fill={`url(#${fgId})`} />
          <circle cx="40" cy="34" r="6" fill="#FEF08A" />
        </g>
      )}
      {spec.motif === 'lotus' && (
        <g>
          <path d="M40 18 Q52 38 40 58 Q28 38 40 18 Z" fill={`url(#${fgId})`} />
          <path d="M40 56 Q22 46 18 28 Q34 36 40 56 Z" fill={spec.fg1} opacity="0.85" />
          <path d="M40 56 Q58 46 62 28 Q46 36 40 56 Z" fill={spec.fg1} opacity="0.85" />
          <path d="M18 58 Q40 65 62 58" fill="none" stroke="#22C55E" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {spec.motif === 'sunrise' && (
        <g>
          <circle cx="40" cy="48" r="16" fill={`url(#${fgId})`} />
          <path d="M14 54 H66" stroke="#FDE68A" strokeWidth="3" strokeLinecap="round" />
          <path d="M40 18 V26 M20 28 L25 33 M60 28 L55 33" stroke="#FEF08A" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      )}
      {spec.motif === 'crescent_star' && (
        <g>
          <path d="M46 17 C30 19 20 33 23 48 C26 62 41 69 54 63 C43 62 34 52 34 40 C34 30 39 22 46 17 Z" fill={`url(#${fgId})`} />
          <polygon points="54,23 56,29 62,30 57.5,34 58.5,40 54,37 49.5,40 50.5,34 46,30 52,29" fill="#FEF08A" />
        </g>
      )}
      {spec.motif === 'sleep_moon' && (
        <g>
          <path d="M44 19 C29 21 20 34 23 48 C26 61 40 67 52 61 C42 60 34 51 34 40 C34 31 38 24 44 19 Z" fill={`url(#${fgId})`} />
          <text x="48" y="34" fill="#E0E7FF" fontSize="13" fontWeight="900">Zzz</text>
        </g>
      )}
      {spec.motif === 'love_letter' && (
        <g>
          <rect x="16" y="25" width="48" height="33" rx="6" fill={spec.fg1} />
          <path d="M17 27 L40 44 L63 27" fill="none" stroke={spec.fg2} strokeWidth="2.6" />
          <circle cx="40" cy="43" r="6" fill={spec.fg2} />
        </g>
      )}
      {spec.motif === 'gift_box' && (
        <g>
          <rect x="20" y="34" width="40" height="30" rx="5" fill={spec.fg2} />
          <rect x="17" y="26" width="46" height="10" rx="3" fill={spec.fg1} />
          <rect x="36" y="26" width="8" height="38" fill="#FEF08A" />
          <circle cx="34" cy="22" r="5" fill="none" stroke="#FEF08A" strokeWidth="3" />
          <circle cx="46" cy="22" r="5" fill="none" stroke="#FEF08A" strokeWidth="3" />
        </g>
      )}
      {spec.motif === 'ribbon_heart' && (
        <g>
          <circle cx="40" cy="36" r="18" fill={`url(#${fgId})`} />
          <polygon points="29,51 24,67 36,61" fill={spec.fg2} />
          <polygon points="51,51 56,67 44,61" fill={spec.fg2} />
          <path d="M33 36 L38 41 L48 30" fill="none" stroke="#06281E" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {spec.motif === 'infinity' && (
        <path d="M26 40 C26 32 35 32 40 40 C45 48 54 48 54 40 C54 32 45 32 40 40 C35 48 26 48 26 40 Z" fill="none" stroke={`url(#${fgId})`} strokeWidth="5.5" strokeLinecap="round" />
      )}
      {spec.motif === 'wreath' && (
        <g>
          <circle cx="40" cy="40" r="21" fill="none" stroke={spec.fg2} strokeWidth="5" strokeDasharray="7 5" strokeLinecap="round" />
          <polygon points="40,26 44,35 54,36 46.5,42.5 48.5,52 40,47 31.5,52 33.5,42.5 26,36 36,35" fill={spec.fg1} />
        </g>
      )}
      {spec.motif === 'dallah' && (
        <g>
          <path d="M32 62 H49 L52 45 C52 39 46 37 46 31 H35 C35 37 29 39 29 45 Z" fill={`url(#${fgId})`} />
          <path d="M40 16 L47 30 H34 Z" fill={spec.fg1} />
          <path d="M29 44 Q16 38 19 25 Q24 33 31 37" fill="none" stroke={spec.fg1} strokeWidth="3" strokeLinecap="round" />
          <path d="M51 35 Q61 36 60 47 Q59 55 50 55" fill="none" stroke={spec.fg1} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {spec.motif === 'finjan' && (
        <g>
          <path d="M24 36 H56 L50 60 H30 Z" fill={`url(#${fgId})`} stroke="#FEF3C7" strokeWidth="1.5" />
          <ellipse cx="40" cy="36" rx="16" ry="4" fill="#451A03" />
          <path d="M34 28 Q32 22 36 18 M44 28 Q42 21 46 16" fill="none" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {spec.motif === 'tea_cup' && (
        <g>
          <path d="M25 31 H51 L48 61 H28 Z" fill={`url(#${fgId})`} />
          <path d="M51 37 Q61 37 60 47 Q59 54 49 54" fill="none" stroke={spec.fg1} strokeWidth="3" />
          <path d="M35 24 Q37 18 34 14 M42 24 Q44 18 41 14" fill="none" stroke="#FED7AA" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {spec.motif === 'teapot' && (
        <g>
          <circle cx="40" cy="46" r="16" fill={`url(#${fgId})`} />
          <rect x="33" y="26" width="14" height="6" rx="3" fill={spec.fg1} />
          <path d="M24 44 L14 35" stroke={spec.fg1} strokeWidth="4" strokeLinecap="round" />
          <path d="M56 38 Q65 40 64 49 Q63 55 55 54" fill="none" stroke={spec.fg1} strokeWidth="3" />
        </g>
      )}
      {spec.motif === 'palm' && (
        <g>
          <path d="M40 65 Q37 48 41 32" stroke={spec.fg2} strokeWidth="6" strokeLinecap="round" />
          <path d="M41 32 Q25 22 18 31 M41 32 Q24 31 20 42 M41 32 Q56 22 63 31 M41 32 Q57 31 60 42 M41 32 Q40 16 48 16" fill="none" stroke={spec.fg1} strokeWidth="4.2" strokeLinecap="round" />
        </g>
      )}
      {spec.motif === 'dunes' && (
        <g>
          <circle cx="55" cy="24" r="9" fill="#FEF08A" />
          <path d="M8 58 Q28 34 48 54 T76 52 V72 H8 Z" fill={spec.fg1} />
          <path d="M8 65 Q36 46 72 64 V72 H8 Z" fill={spec.fg2} />
        </g>
      )}
      {spec.motif === 'lantern' && (
        <g>
          <path d="M40 12 V20" stroke={spec.fg1} strokeWidth="2.5" />
          <polygon points="31,26 40,18 49,26" fill={spec.fg1} />
          <rect x="29" y="26" width="22" height="29" rx="5" fill={`url(#${fgId})`} stroke="#FEF9C3" strokeWidth="1.5" />
          <circle cx="40" cy="40" r="6" fill="#FFFFFF" opacity="0.85" />
          <rect x="26" y="55" width="28" height="6" rx="2" fill={spec.fg2} />
        </g>
      )}
      {spec.motif === 'mabkhara' && (
        <g>
          <polygon points="24,33 56,33 47,48 33,48" fill={`url(#${fgId})`} />
          <polygon points="33,48 47,48 54,63 26,63" fill={spec.fg2} />
          <path d="M35 28 Q31 20 38 14 M45 28 Q49 20 42 13" fill="none" stroke="#E2E8F0" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
        </g>
      )}
      {spec.motif === 'dates' && (
        <g>
          <ellipse cx="32" cy="44" rx="10" ry="14" fill={spec.fg2} transform="rotate(-18 32 44)" />
          <ellipse cx="48" cy="44" rx="10" ry="14" fill={spec.fg1} transform="rotate(18 48 44)" />
          <ellipse cx="40" cy="48" rx="9" ry="13" fill="#92400E" />
        </g>
      )}
      {spec.motif === 'swords' && (
        <g>
          <line x1="20" y1="60" x2="58" y2="20" stroke={spec.fg1} strokeWidth="4.2" strokeLinecap="round" />
          <line x1="60" y1="60" x2="22" y2="20" stroke={spec.fg1} strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="40" cy="40" r="11" fill={spec.fg2} stroke="#FEF08A" strokeWidth="2" />
        </g>
      )}
      {spec.motif === 'oud' && (
        <g>
          <ellipse cx="34" cy="48" rx="15" ry="17" fill={`url(#${fgId})`} transform="rotate(35 34 48)" />
          <line x1="44" y1="36" x2="61" y2="17" stroke="#FDE68A" strokeWidth="5" strokeLinecap="round" />
          <circle cx="34" cy="48" r="5" fill="#431407" />
        </g>
      )}
      {spec.motif === 'drum' && (
        <g>
          <ellipse cx="40" cy="27" rx="20" ry="8" fill="#FEF3C7" />
          <path d="M20 27 L27 56 H53 L60 27 Z" fill={`url(#${fgId})`} />
          <path d="M24 32 L34 55 L46 32 L54 55" fill="none" stroke="#FEF08A" strokeWidth="2" />
        </g>
      )}
      {spec.motif === 'sadu' && (
        <g>
          <polygon points="40,14 66,40 40,66 14,40" fill={spec.fg2} stroke={spec.fg1} strokeWidth="3" />
          <polygon points="40,26 54,40 40,54 26,40" fill="#18181B" stroke="#FFF" strokeWidth="2" />
          <circle cx="40" cy="40" r="5" fill={spec.fg1} />
        </g>
      )}
      {spec.motif === 'camel' && (
        <path d="M18 58 V46 C18 40 24 37 29 37 C32 30 39 29 43 37 H49 L54 24 H61 V30 H57 L53 46 V58 H47 V49 H33 V58 H27 V49 H23 V58 Z" fill={`url(#${fgId})`} />
      )}
      {spec.motif === 'falcon' && (
        <g>
          <path d="M14 35 Q28 22 40 34 Q52 22 66 35 Q54 46 40 58 Q26 46 14 35 Z" fill={`url(#${fgId})`} />
          <circle cx="40" cy="30" r="8" fill={spec.fg1} />
          <polygon points="38,32 42,32 40,37" fill="#78350F" />
        </g>
      )}
      {spec.motif === 'compass_star' && (
        <g>
          <polygon points="40,12 46,34 68,40 46,46 40,68 34,46 12,40 34,34" fill={`url(#${fgId})`} />
          <circle cx="40" cy="40" r="5.5" fill="#FEF08A" />
        </g>
      )}
      {spec.motif === 'oasis' && (
        <g>
          <ellipse cx="40" cy="54" rx="24" ry="10" fill={`url(#${fgId})`} />
          <path d="M40 18 Q54 34 40 46 Q26 34 40 18 Z" fill="#BAE6FD" />
        </g>
      )}
      {spec.motif === 'dome' && (
        <g>
          <path d="M40 14 V22" stroke="#FDE047" strokeWidth="2.5" />
          <path d="M22 45 C22 29 30 22 40 22 C50 22 58 29 58 45 Z" fill={`url(#${fgId})`} />
          <rect x="18" y="45" width="44" height="17" rx="3" fill={spec.fg2} />
          <path d="M34 62 V52 Q40 46 46 52 V62 Z" fill="#061410" />
        </g>
      )}
      {spec.motif === 'campfire' && (
        <g>
          <path d="M20 62 L60 56 M20 56 L60 62" stroke="#92400E" strokeWidth="5" strokeLinecap="round" />
          <path d="M40 16 C53 29 56 42 52 53 C49 58 31 58 28 53 C24 42 27 29 40 16 Z" fill={`url(#${fgId})`} />
          <path d="M40 34 C46 42 46 50 40 54 C34 50 34 42 40 34 Z" fill="#FEF08A" />
        </g>
      )}
      {spec.motif === 'crown' && (
        <g>
          <polygon points="16,56 13,28 29,40 40,20 51,40 67,28 64,56" fill={`url(#${fgId})`} stroke="#FEF9C3" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="40" cy="44" r="4.5" fill="#2563EB" />
          <rect x="16" y="55" width="48" height="6" rx="3" fill="#B45309" />
        </g>
      )}
      {spec.motif === 'diamond' && (
        <g>
          <polygon points="24,22 56,22 67,36 40,64 13,36" fill={`url(#${fgId})`} stroke="#E0F2FE" strokeWidth="2" />
          <polygon points="24,22 40,36 56,22" fill="#FFFFFF" opacity="0.55" />
        </g>
      )}
      {spec.motif === 'emerald' && (
        <g>
          <polygon points="28,16 52,16 62,28 62,52 52,64 28,64 18,52 18,28" fill={`url(#${fgId})`} stroke="#FFF" strokeOpacity="0.45" strokeWidth="2" />
          <rect x="28" y="26" width="24" height="28" rx="3" fill="#FFF" opacity="0.22" />
        </g>
      )}
      {spec.motif === 'ruby' && (
        <path d="M40 14 C56 32 61 46 55 56 C49 65 31 65 25 56 C19 46 24 32 40 14 Z" fill={`url(#${fgId})`} stroke="#FFE4E6" strokeWidth="1.8" />
      )}
      {spec.motif === 'pearl' && (
        <g>
          <circle cx="40" cy="40" r="22" fill={`url(#${fgId})`} />
          <ellipse cx="32" cy="30" rx="7" ry="4" fill="#FFF" opacity="0.85" transform="rotate(-25 32 30)" />
        </g>
      )}
      {spec.motif === 'trophy' && (
        <g>
          <path d="M24 20 H56 V35 C56 46 48 52 40 52 C32 52 24 46 24 35 Z" fill={`url(#${fgId})`} />
          <rect x="36" y="52" width="8" height="9" fill={spec.fg2} />
          <rect x="26" y="60" width="28" height="6" rx="3" fill={spec.fg1} />
        </g>
      )}
      {spec.motif === 'medal' && (
        <g>
          <polygon points="26,14 36,36 44,36 54,14" fill={spec.fg2} />
          <circle cx="40" cy="48" r="16" fill={spec.fg1} stroke="#FEF9C3" strokeWidth="2" />
          <polygon points="40,38 43,45 50,46 45,51 46,58 40,54 34,58 35,51 30,46 37,45" fill="#92400E" />
        </g>
      )}
      {spec.motif === 'shield' && (
        <g>
          <path d="M40 14 L62 22 V41 C62 55 51 63 40 67 C29 63 18 55 18 41 V22 Z" fill={`url(#${fgId})`} stroke="#FEF08A" strokeWidth="2.2" />
          <polygon points="40,27 43,35 51,36 45,41 46.5,49 40,45 33.5,49 35,41 29,36 37,35" fill="#0B192C" />
        </g>
      )}
      {spec.motif === 'scepter' && (
        <g>
          <line x1="20" y1="62" x2="54" y2="28" stroke={spec.fg1} strokeWidth="5.5" strokeLinecap="round" />
          <circle cx="56" cy="25" r="10" fill={`url(#${fgId})`} stroke="#FEF9C3" strokeWidth="2" />
        </g>
      )}
      {spec.motif === 'key' && (
        <g>
          <circle cx="29" cy="40" r="12" fill="none" stroke={`url(#${fgId})`} strokeWidth="5.5" />
          <path d="M41 40 H64 M56 40 V49 M63 40 V47" stroke={spec.fg1} strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {spec.motif === 'coin' && (
        <g>
          <circle cx="40" cy="40" r="22" fill={`url(#${fgId})`} stroke="#FEF9C3" strokeWidth="2.5" />
          <circle cx="40" cy="40" r="16" fill="none" stroke="#92400E" strokeWidth="1.8" strokeDasharray="4 3" />
          <polygon points="40,29 43,36 51,37 45,42 46.5,50 40,46 33.5,50 35,42 29,37 37,36" fill="#92400E" />
        </g>
      )}
      {spec.motif === 'chest' && (
        <g>
          <rect x="16" y="34" width="48" height="28" rx="5" fill={spec.fg2} stroke={spec.fg1} strokeWidth="2.5" />
          <path d="M16 36 C16 22 64 22 64 36 Z" fill={spec.fg1} />
          <rect x="35" y="36" width="10" height="12" rx="2" fill="#FEF08A" />
        </g>
      )}
      {spec.motif === 'quill' && (
        <path d="M18 62 Q28 28 62 16 Q56 44 26 56 L18 62 Z" fill={`url(#${fgId})`} stroke="#FEF9C3" strokeWidth="1.5" />
      )}
      {spec.motif === 'bolt' && (
        <polygon points="45,12 22,44 39,44 34,68 58,34 41,34" fill={`url(#${fgId})`} />
      )}
      {spec.motif === 'ring' && (
        <g>
          <circle cx="40" cy="47" r="16" fill="none" stroke={spec.fg2} strokeWidth="5.5" />
          <polygon points="31,26 40,16 49,26 40,34" fill={spec.fg1} />
        </g>
      )}
      {spec.motif === 'seal' && (
        <g>
          <circle cx="40" cy="40" r="22" fill={spec.fg2} stroke={spec.fg1} strokeWidth="3.5" strokeDasharray="6 3" />
          <circle cx="40" cy="40" r="14" fill="none" stroke={spec.fg1} strokeWidth="2" />
          <polygon points="40,30 42.5,36 49,37 44,41 45.5,47.5 40,44 34.5,47.5 36,41 31,37 37.5,36" fill={spec.fg1} />
        </g>
      )}
      {spec.motif === 'halo_ring' && (
        <g>
          <circle cx="40" cy="40" r="22" fill="none" stroke={`url(#${fgId})`} strokeWidth="5" />
          <circle cx="40" cy="40" r="11" fill="#FEF9C3" opacity="0.85" />
        </g>
      )}
      {spec.motif === 'wings' && (
        <g>
          <path d="M38 48 Q16 42 12 22 Q28 26 38 40 Z" fill={`url(#${fgId})`} />
          <path d="M42 48 Q64 42 68 22 Q52 26 42 40 Z" fill={`url(#${fgId})`} />
          <circle cx="40" cy="44" r="6" fill={spec.fg2} />
        </g>
      )}
    </svg>
  );
}

function StampStickerSvg({ id, spec }: { id: string; spec: StampSpec }) {
  const bgId = `sbg-${id}`;
  return (
    <svg viewBox="0 0 80 80" className="w-full h-full">
      <defs>
        <radialGradient id={bgId} cx="50%" cy="35%" r="68%">
          <stop offset="0%" stopColor={spec.bg1} />
          <stop offset="100%" stopColor={spec.bg2} />
        </radialGradient>
      </defs>
      <rect width="80" height="80" rx="18" fill={`url(#${bgId})`} />
      <rect x="6" y="6" width="68" height="68" rx="14" fill="none" stroke={spec.ring} strokeWidth="2.2" strokeOpacity="0.7" />
      <circle cx="40" cy="18" r="4" fill={spec.ring} opacity="0.9" />
      <text
        x="40"
        y={spec.sub ? '45' : '48'}
        textAnchor="middle"
        fill="#F8FAFC"
        fontSize={spec.text.length > 5 ? '15' : '19'}
        fontWeight="900"
        fontFamily="Cairo, system-ui, sans-serif"
      >
        {spec.text}
      </text>
      {spec.sub && (
        <text
          x="40"
          y="62"
          textAnchor="middle"
          fill={spec.ring}
          fontSize="11.5"
          fontWeight="800"
          fontFamily="Cairo, system-ui, sans-serif"
        >
          {spec.sub}
        </text>
      )}
    </svg>
  );
}

function CustomSvgStickerArt({ id }: { id: string }) {
  switch (id) {
    case 'tent':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <defs>
            <radialGradient id="ks-tent-bg" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#3B2A14" />
              <stop offset="100%" stopColor="#120E0A" />
            </radialGradient>
            <linearGradient id="ks-tent-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <rect width="80" height="80" rx="18" fill="url(#ks-tent-bg)" />
          <circle cx="62" cy="18" r="3" fill="#FDE047" opacity="0.9" />
          <path d="M40 16 L12 60 H68 Z" fill="url(#ks-tent-gold)" fillOpacity="0.3" stroke="url(#ks-tent-gold)" strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M40 16 V60" stroke="#FDE047" strokeWidth="2.5" />
          <path d="M29 60 Q40 37 51 60 Z" fill="#0B0907" stroke="#F59E0B" strokeWidth="2" />
          <circle cx="40" cy="49" r="4" fill="#FDE047" />
        </svg>
      );
    case 'fire':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <rect width="80" height="80" rx="18" fill="#2A0F07" />
          <path d="M20 62 L60 55 M20 55 L60 62" stroke="#92400E" strokeWidth="5" strokeLinecap="round" />
          <path d="M40 15 C52 28 57 38 55 48 C53 56 47 60 40 60 C32 60 26 55 25 47 C24 39 29 33 32 29 C32 34 35 36 36 33 C36 26 37 20 40 15 Z" fill="#F97316" />
          <path d="M40 34 C45 41 47 46 46 51 C45 55 43 57 40 57 C37 57 34 54 34 50 C34 45 37 40 40 34 Z" fill="#FEF9C3" />
        </svg>
      );
    case 'moon':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <rect width="80" height="80" rx="18" fill="#1F0D42" />
          <path d="M47 17 C31 19 20 33 23 48 C26 62 41 70 55 64 C44 63 35 53 35 41 C35 30 40 22 47 17 Z" fill="#FDE047" />
          <path d="M54 24 L56 29 L61 30 L57 34 L58 39 L54 36 L49 39 L50 34 L46 30 L51 29 Z" fill="#E9D5FF" />
        </svg>
      );
    case 'rose':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <rect width="80" height="80" rx="18" fill="#350814" />
          <path d="M40 42 V64" stroke="#22C55E" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="40" cy="30" r="14" fill="#E11D48" />
          <circle cx="35" cy="27" r="9" fill="#FB7185" opacity="0.85" />
          <circle cx="45" cy="28" r="8" fill="#F43F5E" opacity="0.9" />
        </svg>
      );
    case 'gem':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <rect width="80" height="80" rx="18" fill="#111E42" />
          <polygon points="25,22 55,22 66,35 40,63 14,35" fill="#2563EB" stroke="#BFDBFE" strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="25,22 40,35 55,22" fill="#DBEAFE" opacity="0.65" />
        </svg>
      );
    case 'star':
    default:
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <rect width="80" height="80" rx="18" fill="#301A06" />
          <path d="M40 14 L47.5 30 L65 32 L52 44 L55.5 61.5 L40 53 L24.5 61.5 L28 44 L15 32 L32.5 30 Z" fill="#FACC15" stroke="#FEF08A" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="34" cy="39" r="2.2" fill="#422006" />
          <circle cx="46" cy="39" r="2.2" fill="#422006" />
          <path d="M34 45 Q40 50 46 45" fill="none" stroke="#422006" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );
  }
}

export function KheimtnaStickerArt({
  sticker,
  size = 'chat',
}: {
  sticker: KheimtnaStickerDef;
  size?: 'picker' | 'chat';
}) {
  const dim = size === 'chat' ? 'w-20 h-20 sm:w-24 sm:h-24 rounded-2xl' : 'w-11 h-11 sm:w-13 sm:h-13 rounded-xl';
  if (sticker.kind === 'ai' && sticker.src) {
    return (
      <img
        src={sticker.src}
        alt={sticker.label}
        referrerPolicy="no-referrer"
        loading="lazy"
        className={`${dim} object-cover border border-[#D4AF37]/35 bg-[#14100C] shadow-[0_4px_14px_rgba(0,0,0,0.45)]`}
      />
    );
  }
  return (
    <div className={`${dim} overflow-hidden border border-[#D4AF37]/25 bg-[#14100C] shadow-[0_3px_10px_rgba(0,0,0,0.35)]`}>
      {sticker.spec?.kind === 'face' ? (
        <FaceStickerSvg id={sticker.id} spec={sticker.spec} />
      ) : sticker.spec?.kind === 'motif' ? (
        <MotifStickerSvg id={sticker.id} spec={sticker.spec} />
      ) : sticker.spec?.kind === 'stamp' ? (
        <StampStickerSvg id={sticker.id} spec={sticker.spec} />
      ) : (
        <CustomSvgStickerArt id={sticker.id} />
      )}
    </div>
  );
}
