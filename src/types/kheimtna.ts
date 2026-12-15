export type PageId =
  | 'hero'
  | 'login'
  | 'register'
  | 'rooms'
  | 'chat'
  | 'radio'
  | 'store'
  | 'gifts'
  | 'tasks'
  | 'badges'
  | 'levels'
  | 'leaderboards'
  | 'competitions'
  | 'friends'
  | 'profile'
  | 'notifications'
  | 'pm'
  | 'contact-admin'
  | 'settings'
  | 'admin-overview'
  | 'admin-moderators'
  | 'admin-rooms'
  | 'admin-users'
  | 'admin-radio'
  | 'admin-gifts'
  | 'admin-badges'
  | 'admin-levels'
  | 'admin-effects'
  | 'admin-competitions'
  | 'admin-ads'
  | 'admin-home-content'
  | 'admin-themes'
  | 'admin-support'
  | 'admin-broadcast'
  | 'admin-logs'
  | 'legal-privacy'
  | 'legal-terms'
  | 'legal-refund'
  | 'legal-disclaimer';

export interface RoleSummary {
  id: number;
  name: string;
  color: string;
  icon: string;
  sort_order: number;
  max_kick_minutes?: number;
  max_ban_minutes?: number;
  max_mute_minutes?: number;
  badge_label?: string;
  distinct_style?: string;
}

export interface ModeratorDurationLimits {
  unlimited: boolean;
  maxKickMinutes: number;
  maxBanMinutes: number;
  maxMuteMinutes: number;
}

export interface UserProfile {
  user_id: number;
  display_name: string;
  avatar_url: string;
  cover_url: string;
  bio: string;
  status_text: string;
  allow_pm: 'everyone' | 'friends' | 'none';
  privacy_show_online: number;
  privacy_show_gifts: number;
  reduce_motion: number;
  theme_key?: string;
  font_family?: string;
  font_size?: 'sm' | 'md' | 'lg';
  font_color?: string;
  has_diamond_frame?: number;
  profile_tier?: 'none' | 'royal' | 'legendary' | 'kheimtna' | string;
  owned_profile_tiers_json?: string;
  free_cover_changes?: number;
  active_profile_frame?: string;
  active_entry_pack_key?: string;
  custom_welcome_message?: string;
  can_upload_custom_avatar?: number;
  active_flag_code?: string | null;
}

export interface HomeHeroSlide {
  id: number;
  title: string;
  phrase: string;
  image?: string;
  artType?:
    | 'camp-lanterns'
    | 'caravan-twilight'
    | 'dallah-hearth'
    | 'oud-stargaze'
    | 'falcon-ridge'
    | 'rain'
    | 'golden-dunes'
    | 'luxury-coffee'
    | 'moon-mountains';
}

export interface HomeContentConfig {
  site_name: string;
  site_slogan: string;
  hero_description: string;
  primary_cta: string;
  login_cta: string;
  register_cta: string;
  rooms_cta: string;
  sections_heading: string;
  footer_text: string;
  slides: HomeHeroSlide[];
}

export interface UserEffect {
  id: number;
  effect_key: string;
  name: string;
  css_class: string;
  preview_color: string;
  is_default: number;
  expires_at: number | null;
}

export interface AuthUserPayload {
  id: number;
  public_id?: number;
  username: string;
  email: string;
  email_verified: number;
  status: string;
  is_site_owner: number;
  is_muted: number;
  total_stay_seconds: number;
  permissions: string[];
  radioPermissions?: string[];
  ownedChatFrames?: string[];
  ownedProfileFrames?: string[];
  ownedEntryPacks?: string[];
  ownedLuxuryAvatars?: string[];
  ownedCountryFlags?: string[];
  ownedChatPerks?: string[];
  modLimits?: ModeratorDurationLimits;
  canUploadCustomPhoto?: boolean;
  canBroadcastVoice?: boolean;
  isModerator?: boolean;
  manageableRoleIds?: number[];
  roles: RoleSummary[];
  profile: UserProfile;
  wallet: { balance: number; total_earned: number; total_spent: number };
  experience: {
    xp: number;
    current_level_id: number;
    level_name: string;
    stage_name: string;
    stage_index: number;
    sub_level: number;
    level_color: string;
    level_glow: string;
    level_frame: string;
  };
  nextLevel: { id: number; name: string; min_xp: number; min_stay_minutes: number; min_messages: number } | null;
  subscription: { tier_name: string; tier_key: string; color: string; ends_at: number } | null;
  effects: UserEffect[];
  badgesCount: number;
  unreadNotifications: number;
  unreadPmCount?: number;
  login_email_verify?: number;
}

export interface RoomItem {
  id: number;
  name: string;
  description: string;
  category: string;
  color: string;
  image_url: string;
  flag?: string;
  background_preset?: string;
  background_enabled?: number;
  is_private: number;
  owner_id: number | null;
  owner_name: string | null;
  announcement: string;
  is_locked?: number;
  slow_mode_seconds?: number;
  online_count: number;
  moderators_count?: number;
  message_count: number;
}

export interface ChatMessage {
  id: number;
  room_id: number;
  user_id: number | null;
  public_id?: number;
  content: string;
  message_type: 'text' | 'sticker' | 'gift' | 'system';
  sticker_url?: string | null;
  reply_to_id?: number | null;
  reply_content?: string | null;
  reply_author?: string | null;
  effect_key?: string | null;
  effect_css?: string | null;
  effect_name?: string | null;
  frame_css?: string | null;
  gift_meta_json?: string | null;
  is_pinned: number;
  is_edited: number;
  created_at: number;
  username?: string;
  display_name?: string;
  avatar_url?: string;
  has_diamond_frame?: number;
  active_profile_frame?: string;
  active_flag_code?: string | null;
  sender_font_color?: string;
  sender_font_family?: string;
  sender_font_size?: string;
  profile_tier?: string;
  is_site_owner?: number;
  role_name?: string;
  role_color?: string;
  role_badge_label?: string | null;
  role_distinct_style?: string | null;
  room_mod_rank_name?: string | null;
  room_mod_rank_color?: string | null;
  level_color?: string;
  level_name?: string;
  level_frame?: string;
  sender_chat_perks?: string[];
}

export type ColorMode = 'dark' | 'light';

export interface RoomOnlineMember {
  id: number;
  public_id?: number;
  username: string;
  display_name: string;
  avatar_url: string;
  has_diamond_frame?: number;
  active_profile_frame?: string;
  active_flag_code?: string | null;
  profile_tier?: string;
  is_site_owner?: number;
  role_name?: string;
  role_color?: string;
  role_badge_label?: string | null;
  role_distinct_style?: string | null;
  role_sort_order?: number;
  is_room_owner?: number;
  room_permissions?: string[];
  room_mod_rank_name?: string | null;
  room_mod_rank_color?: string | null;
  room_mod_expires_at?: number | null;
  role_permissions?: string[];
  reports_count?: number;
}

export interface PrivateMessageItem {
  id: number;
  sender_id: number;
  receiver_id: number;
  content: string;
  is_read?: number;
  created_at: number;
  sender_username?: string;
  sender_is_site_owner?: number;
  sender_name?: string;
  sender_avatar?: string;
  sender_has_diamond_frame?: number;
  sender_profile_tier?: string;
  sender_role_name?: string;
  sender_role_color?: string;
  sender_chat_perks?: string[];
}

export interface ReadyPhraseItem {
  id: number;
  pack_id: number;
  phrase_text: string;
  smiley: string;
  sort_order: number;
}

export interface PhrasePackItem {
  id: number;
  pack_key: string;
  name: string;
  description: string;
  price_coins: number;
  frame_css: string;
  badge_color: string;
  icon: string;
  owned: boolean;
  phrase_count: number;
  phrases: ReadyPhraseItem[];
  preview_phrases: ReadyPhraseItem[];
}

export interface StoreOfferItem {
  id: number;
  offer_key: string;
  title: string;
  subtitle: string;
  description: string;
  tag: string;
  price_coins: number;
  original_price: number;
  bonus_coins: number;
  bonus_xp: number;
  includes_phrase_pack_key: string | null;
  includes_subscription_key: string | null;
  accent_color: string;
  pack_name: string | null;
  pack_owned: boolean;
  subscription_name: string | null;
}

export interface RadioTrack {
  id: number;
  title: string;
  artist: string;
  filename: string;
  file_path: string;
  mime_type: string;
  file_size?: number;
  low_filename?: string;
  low_file_size?: number;
  is_pinned?: number;
  duration_seconds: number;
  sort_order: number;
}

export interface RadioSnapshot {
  state: {
    current_track_id: number | null;
    current_playlist_id: number | null;
    is_playing: number;
    started_at_ms: number;
    pause_offset_sec: number;
    volume: number;
    is_shuffle: number;
    repeat_mode: 'none' | 'one' | 'all';
  };
  currentTrack: RadioTrack | null;
  positionSec: number;
  serverNowMs: number;
  tracks: RadioTrack[];
  playlists?: Array<{ id: number; name: string; description: string }>;
  schedules?: Array<{
    id: number;
    track_id: number | null;
    playlist_id: number | null;
    track_title: string | null;
    playlist_name: string | null;
    scheduled_start: number;
    status: string;
  }>;
  myRadioPermissions?: string[];
}

export interface RadioModeratorItem {
  id: number;
  user_id: number;
  username: string;
  display_name: string;
  avatar_url: string;
  permissions: string[];
  assigned_by_name?: string;
  created_at: number;
}

export interface SongRequestItem {
  id: number;
  user_id: number;
  username: string;
  display_name: string;
  avatar_url?: string;
  profile_tier?: string;
  song_title: string;
  artist_name: string;
  dedication: string;
  status: 'pending' | 'approved' | 'played' | 'rejected';
  handled_by_name?: string | null;
  handled_at?: number | null;
  created_at: number;
}

export interface ProfilePackageItem {
  id: number;
  package_key: string;
  name: string;
  description: string;
  badge_icon: string;
  tier_grant: string | null;
  free_cover_grant: number;
  included_frame_key?: string | null;
  price_coins: number;
  accent_color: string;
  accent_secondary?: string;
  package_type?: 'standard' | 'seasonal';
  season_key?: string;
  season_category?: 'seasons' | 'islamic' | 'global' | 'national' | '';
  season_label?: string;
  is_owner_approved?: number;
  icon_name?: string;
  is_active?: number;
}

export interface GiftItem {
  id: number;
  name: string;
  description: string;
  category: string;
  price: number;
  rarity: string;
  icon: string;
  effect_type: string;
}

export interface BadgeItem {
  id: number;
  name: string;
  description: string;
  category: string;
  rarity: string;
  points: number;
  icon: string;
  is_secret: number;
  condition_type: string;
  condition_value: number;
  owned_at: number | null;
}

export interface LevelItem {
  id: number;
  stage_index: number;
  sub_level: number;
  stage_name: string;
  name: string;
  min_xp: number;
  min_stay_minutes: number;
  min_messages: number;
  color: string;
  glow_color: string;
  frame_style: string;
}

export interface TaskItem {
  id: number;
  title: string;
  description: string;
  frequency: string;
  action_type: string;
  target_count: number;
  reward_coins: number;
  reward_xp: number;
  is_secret: number;
  progress: number;
  completed_at: number | null;
  claimed_at: number | null;
}

export interface CompetitionItem {
  id: number;
  title: string;
  description: string;
  type: string;
  room_id?: number | null;
  room_name?: string | null;
  start_at: number;
  end_at: number;
  max_participants: number;
  time_per_question_sec: number;
  reward_coins: number;
  reward_xp: number;
  reward_title: string;
  status: string;
  question_preview?: string;
  winner_user_id?: number | null;
  approved_winner_id?: number | null;
  winner_name?: string | null;
  winner_username?: string | null;
  winner_avatar?: string | null;
  winning_question?: string;
  winner_approved_at?: number | null;
  winner_payout_done?: number;
  questions: Array<{ id: number; q: string; options: string[] }>;
  participantsCount: number;
  myEntry: { score: number; correct_count: number; submitted_at: number | null } | null;
  topResults: Array<{
    user_id?: number;
    username: string;
    display_name: string;
    avatar_url: string;
    score: number;
    correct_count: number;
    time_taken_ms: number;
  }>;
}

export interface ChatFrameItem {
  id: number;
  frame_key: string;
  name: string;
  description: string;
  frame_css: string;
  price_coins: number;
  accent_color: string;
  sort_order: number;
  owned: boolean;
}

export interface SpecialIdItem {
  id: number;
  code_id: number;
  label: string;
  category: string;
  price_coins: number;
  original_price?: number;
  discount_percent?: number;
  is_featured_offer?: number;
  offer_label?: string;
  is_sold: number;
  buyer_user_id?: number | null;
  buyer_name?: string | null;
}

export interface LuxuryAvatarItem {
  id: number;
  avatar_key: string;
  name: string;
  description: string;
  url: string;
  image_url?: string;
  price_coins: number;
  accent_color: string;
  sort_order: number;
  owned?: boolean;
  equipped?: boolean;
}

export interface CountryFlagStoreItem {
  code: string;
  emoji: string;
  name_ar: string;
  national_month: number;
  national_day: number;
  national_title: string;
  price_coins: number;
  accent: string;
  is_free_today?: boolean;
  owned?: boolean;
  equipped?: boolean;
}

export interface SeasonalOccasionStoreItem {
  key: string;
  title_ar: string;
  subtitle_ar: string;
  category: 'national' | 'religious' | 'seasonal';
  icon: string;
  flag_code: string | null;
  accent: string;
  discount_percent: number;
  start_month: number;
  start_day: number;
  end_month: number;
  end_day: number;
}

export interface RolePresetItem {
  id: number;
  name: string;
  color: string;
  icon: string;
  sort_order: number;
  max_kick_minutes?: number;
  max_ban_minutes?: number;
  max_mute_minutes?: number;
  badge_label?: string;
  distinct_style?: string;
  system_permissions: string[];
  room_permissions: string[];
}

export interface SupportThreadItem {
  id: number;
  user_id: number;
  public_id?: number;
  username?: string;
  display_name?: string;
  avatar_url?: string;
  role_name?: string;
  role_color?: string;
  status?: string;
  accepted_at?: number | null;
  is_ignored: number;
  ignored_at?: number | null;
  last_message_at: number;
  created_at: number;
  unread_for_owner?: number;
  last_message?: string;
}

export interface SupportMessageItem {
  id: number;
  thread_id: number;
  sender_user_id: number;
  is_from_owner: number;
  content: string;
  is_read_by_owner: number;
  is_read_by_user: number;
  created_at: number;
  sender_name?: string;
  sender_avatar?: string;
}

export interface ProfileFrameItem {
  id: number;
  frame_key: string;
  name: string;
  description: string;
  css_class: string;
  price_coins: number;
  accent_color: string;
  icon: string;
  sort_order: number;
  owned: boolean;
  equipped?: boolean;
}

export interface EntryMessagePackItem {
  id: number;
  pack_key: string;
  name: string;
  description: string;
  template_text: string;
  icon: string;
  frame_css: string;
  accent_color: string;
  price_coins: number;
  sort_order: number;
  owned: boolean;
  equipped?: boolean;
}

export interface PresetAvatarItem {
  id: string;
  category: 'girls' | 'boys' | 'animals';
  categoryLabel: string;
  label: string;
  url: string;
}

export interface VoiceBroadcastState {
  is_enabled: number;
  is_live: number;
  broadcaster_user_id: number | null;
  title: string;
  mime_type: string;
  started_at: number;
  broadcaster_name?: string | null;
  broadcaster_avatar?: string | null;
  broadcaster_is_owner?: number;
  listeners_count: number;
  canBroadcast?: boolean;
  isSiteOwner?: boolean;
}

export interface VoiceBroadcasterItem {
  user_id: number;
  granted_at: number;
  note: string;
  username: string;
  public_id: number;
  display_name: string;
  avatar_url: string;
  granted_by_name?: string;
}

export interface JodCoinPackageItem {
  id: number;
  package_key: string;
  title: string;
  subtitle: string;
  description: string;
  tag: string;
  coins_amount: number;
  bonus_coins: number;
  price_jod: number;
  chat_perks_json: string;
  chat_perks?: string[];
  accent_color: string;
  sort_order: number;
  is_active: number;
}

export interface FirstTenPackageItem {
  id: number;
  package_key: string;
  title: string;
  subtitle: string;
  description: string;
  price_jod: number;
  price_coins: number;
  coins_reward: number;
  free_cover_grant: number;
  entry_pack_count: number;
  chat_frame_count: number;
  included_entry_pack_key: string;
  included_chat_frame_key: string;
  profile_tier_grant: string;
  chat_perks_json: string;
  chat_perks?: string[];
  max_purchases: number;
  purchases_count: number;
  remaining_slots?: number;
  purchased_by_me?: boolean;
  my_slot_number?: number | null;
  accent_color: string;
  is_active: number;
}

export interface JodPurchaseOrderItem {
  id: number;
  user_id: number;
  username?: string;
  display_name?: string;
  public_id?: number;
  order_type: 'jod_coin' | 'first_ten';
  ref_id: number;
  title: string;
  amount_jod: number;
  coins_to_grant: number;
  payment_method: string;
  payment_reference: string;
  user_note: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string;
  reviewed_by?: number | null;
  reviewed_at?: number | null;
  created_at: number;
}


