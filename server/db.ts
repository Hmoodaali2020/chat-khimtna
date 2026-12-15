import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';

export const dataDir = process.env.DATA_DIR
  ? path.resolve(process.cwd(), process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const uploadsDir = process.env.UPLOADS_DIR
  ? path.resolve(process.cwd(), process.env.UPLOADS_DIR)
  : process.env.DATA_DIR
    ? path.resolve(dataDir, 'uploads')
    : path.resolve(process.cwd(), 'uploads');
export const audioUploadsDir = path.resolve(uploadsDir, 'audio');
export const mediaUploadsDir = path.resolve(uploadsDir, 'media');
for (const dir of [uploadsDir, audioUploadsDir, mediaUploadsDir]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export const dbPath = path.resolve(dataDir, 'kheimtna.db');

function openDatabase(): Database.Database {
  const tryOpen = (): Database.Database => {
    const inst = new Database(dbPath);
    inst.pragma('journal_mode = DELETE');
    inst.pragma('synchronous = NORMAL');
    inst.pragma('foreign_keys = ON');
    return inst;
  };

  try {
    return tryOpen();
  } catch (err) {
    const e = err as { code?: string; message?: string };
    if (e.code === 'SQLITE_CORRUPT' || String(e.message || '').includes('malformed')) {
      for (const suffix of ['-wal', '-shm', '-journal']) {
        const sidecar = `${dbPath}${suffix}`;
        if (fs.existsSync(sidecar)) {
          try {
            fs.unlinkSync(sidecar);
          } catch {
            // ignore unlink errors
          }
        }
      }
      return tryOpen();
    }
    throw err;
  }
}

export const db = openDatabase();

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS Users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      email_verified INTEGER NOT NULL DEFAULT 0,
      verification_code TEXT,
      reset_code TEXT,
      reset_expires_at INTEGER,
      status TEXT NOT NULL DEFAULT 'active',
      is_site_owner INTEGER NOT NULL DEFAULT 0,
      is_muted INTEGER NOT NULL DEFAULT 0,
      muted_until INTEGER,
      last_active_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      total_stay_seconds INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS Sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Profiles (
      user_id INTEGER PRIMARY KEY,
      display_name TEXT NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '',
      cover_url TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      status_text TEXT NOT NULL DEFAULT 'متصل في خيمتنا',
      allow_pm TEXT NOT NULL DEFAULT 'everyone',
      privacy_show_online INTEGER NOT NULL DEFAULT 1,
      privacy_show_gifts INTEGER NOT NULL DEFAULT 1,
      reduce_motion INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL DEFAULT '#D9C3A3',
      icon TEXT NOT NULL DEFAULT 'shield',
      sort_order INTEGER NOT NULL DEFAULT 100,
      is_system INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS Permissions (
      key TEXT PRIMARY KEY,
      label_ar TEXT NOT NULL,
      category TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS RolePermissions (
      role_id INTEGER NOT NULL,
      permission_key TEXT NOT NULL,
      PRIMARY KEY (role_id, permission_key),
      FOREIGN KEY (role_id) REFERENCES Roles(id) ON DELETE CASCADE,
      FOREIGN KEY (permission_key) REFERENCES Permissions(key) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS UserRoles (
      user_id INTEGER NOT NULL,
      role_id INTEGER NOT NULL,
      assigned_by INTEGER,
      assigned_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (user_id, role_id),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (role_id) REFERENCES Roles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#D4AF37',
      image_url TEXT NOT NULL DEFAULT '',
      flag TEXT NOT NULL DEFAULT '',
      is_private INTEGER NOT NULL DEFAULT 0,
      owner_id INTEGER,
      max_members INTEGER NOT NULL DEFAULT 200,
      announcement TEXT NOT NULL DEFAULT '',
      is_locked INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (owner_id) REFERENCES Users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS RoomMembers (
      room_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      is_allowed INTEGER NOT NULL DEFAULT 1,
      is_muted INTEGER NOT NULL DEFAULT 0,
      muted_until INTEGER,
      is_banned INTEGER NOT NULL DEFAULT 0,
      joined_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (room_id, user_id),
      FOREIGN KEY (room_id) REFERENCES Rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS RoomModerators (
      room_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      permissions_json TEXT NOT NULL DEFAULT '[]',
      assigned_by INTEGER,
      assigned_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (room_id, user_id),
      FOREIGN KEY (room_id) REFERENCES Rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS RoomInvites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      invited_user_id INTEGER NOT NULL,
      invited_by INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (room_id) REFERENCES Rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (invited_user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      user_id INTEGER,
      content TEXT NOT NULL,
      message_type TEXT NOT NULL DEFAULT 'text',
      sticker_url TEXT,
      reply_to_id INTEGER,
      effect_key TEXT,
      frame_css TEXT,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      is_edited INTEGER NOT NULL DEFAULT 0,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      edited_at INTEGER,
      FOREIGN KEY (room_id) REFERENCES Rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS PrivateMessages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (sender_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Friends (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      friend_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      UNIQUE (user_id, friend_id),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (friend_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Blocks (
      blocker_id INTEGER NOT NULL,
      blocked_id INTEGER NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (blocker_id, blocked_id),
      FOREIGN KEY (blocker_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (blocked_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link_page TEXT DEFAULT '',
      ref_id INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS RadioTracks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      artist TEXT NOT NULL DEFAULT 'إذاعة خيمتنا',
      filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      low_filename TEXT NOT NULL DEFAULT '',
      low_file_size INTEGER NOT NULL DEFAULT 0,
      is_pinned INTEGER NOT NULL DEFAULT 1,
      duration_seconds INTEGER NOT NULL DEFAULT 180,
      cover_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      uploaded_by INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (uploaded_by) REFERENCES Users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS RadioAudioBlobs (
      track_id INTEGER PRIMARY KEY,
      standard_data BLOB,
      low_data BLOB,
      standard_mime TEXT NOT NULL DEFAULT 'audio/mpeg',
      low_mime TEXT NOT NULL DEFAULT 'audio/mpeg',
      updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (track_id) REFERENCES RadioTracks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Playlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      is_shuffle INTEGER NOT NULL DEFAULT 0,
      repeat_mode TEXT NOT NULL DEFAULT 'all',
      created_by INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS PlaylistTracks (
      playlist_id INTEGER NOT NULL,
      track_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (playlist_id, track_id),
      FOREIGN KEY (playlist_id) REFERENCES Playlists(id) ON DELETE CASCADE,
      FOREIGN KEY (track_id) REFERENCES RadioTracks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS RadioSchedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      track_id INTEGER,
      playlist_id INTEGER,
      scheduled_start INTEGER NOT NULL,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'scheduled',
      created_by INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (track_id) REFERENCES RadioTracks(id) ON DELETE CASCADE,
      FOREIGN KEY (playlist_id) REFERENCES Playlists(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS RadioState (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      current_track_id INTEGER,
      current_playlist_id INTEGER,
      is_playing INTEGER NOT NULL DEFAULT 0,
      started_at_ms INTEGER NOT NULL DEFAULT 0,
      pause_offset_sec REAL NOT NULL DEFAULT 0,
      volume REAL NOT NULL DEFAULT 0.8,
      is_shuffle INTEGER NOT NULL DEFAULT 0,
      repeat_mode TEXT NOT NULL DEFAULT 'all',
      updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS RadioModerators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      permissions_json TEXT NOT NULL DEFAULT '[]',
      assigned_by INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (assigned_by) REFERENCES Users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS Gifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      price INTEGER NOT NULL,
      rarity TEXT NOT NULL DEFAULT 'common',
      icon TEXT NOT NULL,
      effect_type TEXT NOT NULL DEFAULT 'spark',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS GiftTransactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotency_key TEXT UNIQUE,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      gift_id INTEGER NOT NULL,
      room_id INTEGER,
      total_price INTEGER NOT NULL,
      receiver_share INTEGER NOT NULL,
      platform_share INTEGER NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (sender_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (gift_id) REFERENCES Gifts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Wallets (
      user_id INTEGER PRIMARY KEY,
      balance INTEGER NOT NULL DEFAULT 0,
      total_earned INTEGER NOT NULL DEFAULT 0,
      total_spent INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS WalletTransactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      type TEXT NOT NULL,
      description TEXT NOT NULL,
      ref_id INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS PlatformWallet (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      balance INTEGER NOT NULL DEFAULT 0,
      total_commission INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS Levels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stage_index INTEGER NOT NULL,
      sub_level INTEGER NOT NULL,
      stage_name TEXT NOT NULL,
      name TEXT NOT NULL,
      min_xp INTEGER NOT NULL,
      min_stay_minutes INTEGER NOT NULL DEFAULT 0,
      min_messages INTEGER NOT NULL DEFAULT 0,
      color TEXT NOT NULL,
      glow_color TEXT NOT NULL,
      frame_style TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'star'
    );

    CREATE TABLE IF NOT EXISTS UserExperience (
      user_id INTEGER PRIMARY KEY,
      xp INTEGER NOT NULL DEFAULT 0,
      current_level_id INTEGER NOT NULL DEFAULT 1,
      last_heartbeat_at INTEGER NOT NULL DEFAULT 0,
      daily_xp_date TEXT NOT NULL DEFAULT '',
      daily_xp_earned INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      rarity TEXT NOT NULL DEFAULT 'common',
      points INTEGER NOT NULL DEFAULT 10,
      icon TEXT NOT NULL DEFAULT 'award',
      is_secret INTEGER NOT NULL DEFAULT 0,
      condition_type TEXT NOT NULL DEFAULT 'manual',
      condition_value INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS UserBadges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      badge_id INTEGER NOT NULL,
      awarded_by INTEGER,
      awarded_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      UNIQUE (user_id, badge_id),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (badge_id) REFERENCES Badges(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      frequency TEXT NOT NULL DEFAULT 'daily',
      action_type TEXT NOT NULL,
      target_count INTEGER NOT NULL DEFAULT 1,
      reward_coins INTEGER NOT NULL DEFAULT 10,
      reward_xp INTEGER NOT NULL DEFAULT 25,
      reward_badge_id INTEGER,
      is_secret INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS UserTasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      task_id INTEGER NOT NULL,
      period_key TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      completed_at INTEGER,
      claimed_at INTEGER,
      UNIQUE (user_id, task_id, period_key),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (task_id) REFERENCES Tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Competitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'cultural',
      room_id INTEGER,
      start_at INTEGER NOT NULL,
      end_at INTEGER NOT NULL,
      max_participants INTEGER NOT NULL DEFAULT 100,
      time_per_question_sec INTEGER NOT NULL DEFAULT 20,
      reward_coins INTEGER NOT NULL DEFAULT 100,
      reward_xp INTEGER NOT NULL DEFAULT 150,
      reward_badge_id INTEGER,
      reward_title TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      questions_json TEXT NOT NULL DEFAULT '[]',
      created_by INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS CompetitionParticipants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      competition_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      score INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      time_taken_ms INTEGER NOT NULL DEFAULT 0,
      joined_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      submitted_at INTEGER,
      UNIQUE (competition_id, user_id),
      FOREIGN KEY (competition_id) REFERENCES Competitions(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS CompetitionResults (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      competition_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      rank INTEGER NOT NULL,
      reward_coins INTEGER NOT NULL DEFAULT 0,
      reward_xp INTEGER NOT NULL DEFAULT 0,
      awarded_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (competition_id) REFERENCES Competitions(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS MessageEffects (
      key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      css_class TEXT NOT NULL,
      preview_color TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS UserMessageEffects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      effect_key TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      expires_at INTEGER,
      granted_by INTEGER NOT NULL,
      granted_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      UNIQUE (user_id, effect_key),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (effect_key) REFERENCES MessageEffects(key) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ModerationLogs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action_type TEXT NOT NULL,
      target_user_id INTEGER,
      actor_user_id INTEGER,
      room_id INTEGER,
      reason TEXT NOT NULL DEFAULT '',
      duration_minutes INTEGER DEFAULT 0,
      expires_at INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (target_user_id) REFERENCES Users(id) ON DELETE SET NULL,
      FOREIGN KEY (actor_user_id) REFERENCES Users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS Reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER NOT NULL,
      target_user_id INTEGER,
      message_id INTEGER,
      room_id INTEGER,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      resolved_by INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (reporter_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Ads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      link_url TEXT NOT NULL DEFAULT '',
      placement TEXT NOT NULL DEFAULT 'home',
      starts_at INTEGER NOT NULL,
      ends_at INTEGER NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS Subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tier_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      price_coins INTEGER NOT NULL DEFAULT 0,
      duration_days INTEGER NOT NULL DEFAULT 30,
      features_json TEXT NOT NULL DEFAULT '[]',
      color TEXT NOT NULL DEFAULT '#D4AF37',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS UserSubscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      subscription_id INTEGER NOT NULL,
      starts_at INTEGER NOT NULL,
      ends_at INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (subscription_id) REFERENCES Subscriptions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS SiteSettings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ActivityLogs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS PhrasePacks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pack_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price_coins INTEGER NOT NULL DEFAULT 120,
      frame_css TEXT NOT NULL,
      badge_color TEXT NOT NULL DEFAULT '#D4AF37',
      icon TEXT NOT NULL DEFAULT '💬',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS ReadyPhrases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pack_id INTEGER NOT NULL,
      phrase_text TEXT NOT NULL,
      smiley TEXT NOT NULL DEFAULT '✨',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (pack_id) REFERENCES PhrasePacks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS UserPhrasePacks (
      user_id INTEGER NOT NULL,
      pack_id INTEGER NOT NULL,
      purchased_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (user_id, pack_id),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (pack_id) REFERENCES PhrasePacks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS StoreOffers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      offer_key TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      description TEXT NOT NULL,
      tag TEXT NOT NULL DEFAULT 'عرض مميز',
      price_coins INTEGER NOT NULL,
      original_price INTEGER NOT NULL,
      bonus_coins INTEGER NOT NULL DEFAULT 0,
      bonus_xp INTEGER NOT NULL DEFAULT 0,
      includes_phrase_pack_key TEXT,
      includes_subscription_key TEXT,
      accent_color TEXT NOT NULL DEFAULT '#D4AF37',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS SongRequests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      song_title TEXT NOT NULL,
      artist_name TEXT NOT NULL DEFAULT '',
      dedication TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      handled_by INTEGER,
      handled_at INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ProfilePackages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      package_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      badge_icon TEXT NOT NULL DEFAULT '👑',
      tier_grant TEXT,
      free_cover_grant INTEGER NOT NULL DEFAULT 0,
      price_coins INTEGER NOT NULL DEFAULT 150,
      accent_color TEXT NOT NULL DEFAULT '#D4AF37',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS SpecialIds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code_id INTEGER NOT NULL UNIQUE,
      label TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'مميز',
      price_coins INTEGER NOT NULL DEFAULT 500,
      is_sold INTEGER NOT NULL DEFAULT 0,
      sold_to_user_id INTEGER,
      sold_at INTEGER,
      FOREIGN KEY (sold_to_user_id) REFERENCES Users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS ChatFrames (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      frame_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      css_class TEXT NOT NULL UNIQUE,
      price_coins INTEGER NOT NULL DEFAULT 100,
      preview_color TEXT NOT NULL DEFAULT '#D4AF37',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS UserChatFrames (
      user_id INTEGER NOT NULL,
      frame_key TEXT NOT NULL,
      purchased_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (user_id, frame_key),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (frame_key) REFERENCES ChatFrames(frame_key) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS SupportThreads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'open',
      is_ignored INTEGER NOT NULL DEFAULT 0,
      unread_owner INTEGER NOT NULL DEFAULT 0,
      unread_user INTEGER NOT NULL DEFAULT 0,
      last_message_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS SupportMessages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      is_from_owner INTEGER NOT NULL DEFAULT 0,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (thread_id) REFERENCES SupportThreads(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ProfileFrames (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      frame_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      css_class TEXT NOT NULL UNIQUE,
      price_coins INTEGER NOT NULL DEFAULT 120,
      accent_color TEXT NOT NULL DEFAULT '#D4AF37',
      icon TEXT NOT NULL DEFAULT '✨',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS UserProfileFrames (
      user_id INTEGER NOT NULL,
      frame_key TEXT NOT NULL,
      purchased_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (user_id, frame_key),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (frame_key) REFERENCES ProfileFrames(frame_key) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS EntryMessagePacks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pack_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      template_text TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT '✨',
      frame_css TEXT NOT NULL DEFAULT 'chat-frame-gold',
      accent_color TEXT NOT NULL DEFAULT '#D4AF37',
      price_coins INTEGER NOT NULL DEFAULT 150,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS UserEntryMessagePacks (
      user_id INTEGER NOT NULL,
      pack_key TEXT NOT NULL,
      purchased_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (user_id, pack_key),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (pack_key) REFERENCES EntryMessagePacks(pack_key) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS RoleManageableTargets (
      manager_role_id INTEGER NOT NULL,
      target_role_id INTEGER NOT NULL,
      PRIMARY KEY (manager_role_id, target_role_id),
      FOREIGN KEY (manager_role_id) REFERENCES Roles(id) ON DELETE CASCADE,
      FOREIGN KEY (target_role_id) REFERENCES Roles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS VoiceBroadcastState (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      is_enabled INTEGER NOT NULL DEFAULT 1,
      is_live INTEGER NOT NULL DEFAULT 0,
      broadcaster_user_id INTEGER,
      title TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT 'audio/webm',
      started_at INTEGER,
      updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (broadcaster_user_id) REFERENCES Users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS VoiceBroadcasters (
      user_id INTEGER PRIMARY KEY,
      granted_by INTEGER,
      granted_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      note TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_messages_room_created ON Messages(room_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON Notifications(user_id, is_read, created_at);
    CREATE INDEX IF NOT EXISTS idx_pm_pair ON PrivateMessages(sender_id, receiver_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_gift_tx_sender ON GiftTransactions(sender_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_gift_tx_receiver ON GiftTransactions(receiver_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_support_msgs_thread ON SupportMessages(thread_id, created_at);
  `);

  // Safe migrations for existing databases
  const roomCols = db.prepare(`PRAGMA table_info(Rooms)`).all() as Array<{ name: string }>;
  if (!roomCols.some((c) => c.name === 'flag')) {
    db.exec(`ALTER TABLE Rooms ADD COLUMN flag TEXT NOT NULL DEFAULT ''`);
  }
  if (!roomCols.some((c) => c.name === 'background_preset')) {
    db.exec(`ALTER TABLE Rooms ADD COLUMN background_preset TEXT NOT NULL DEFAULT ''`);
  }
  if (!roomCols.some((c) => c.name === 'background_enabled')) {
    db.exec(`ALTER TABLE Rooms ADD COLUMN background_enabled INTEGER NOT NULL DEFAULT 1`);
  }
  const msgCols = db.prepare(`PRAGMA table_info(Messages)`).all() as Array<{ name: string }>;
  if (!msgCols.some((c) => c.name === 'frame_css')) {
    db.exec(`ALTER TABLE Messages ADD COLUMN frame_css TEXT`);
  }
  if (!msgCols.some((c) => c.name === 'gift_meta_json')) {
    db.exec(`ALTER TABLE Messages ADD COLUMN gift_meta_json TEXT`);
  }
  const profCols = db.prepare(`PRAGMA table_info(Profiles)`).all() as Array<{ name: string }>;
  if (!profCols.some((c) => c.name === 'theme_key')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN theme_key TEXT NOT NULL DEFAULT 'obsidian-gold'`);
  }
  if (!profCols.some((c) => c.name === 'font_family')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN font_family TEXT NOT NULL DEFAULT 'Cairo'`);
  }
  if (!profCols.some((c) => c.name === 'font_size')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN font_size TEXT NOT NULL DEFAULT 'md'`);
  }
  if (!profCols.some((c) => c.name === 'font_color')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN font_color TEXT NOT NULL DEFAULT '#F5EFE6'`);
  }
  if (!profCols.some((c) => c.name === 'has_diamond_frame')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN has_diamond_frame INTEGER NOT NULL DEFAULT 0`);
  }
  if (!profCols.some((c) => c.name === 'profile_tier')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN profile_tier TEXT NOT NULL DEFAULT 'none'`);
  }
  if (!profCols.some((c) => c.name === 'owned_profile_tiers_json')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN owned_profile_tiers_json TEXT NOT NULL DEFAULT '[]'`);
  }
  if (!profCols.some((c) => c.name === 'free_cover_changes')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN free_cover_changes INTEGER NOT NULL DEFAULT 0`);
  }
  if (!profCols.some((c) => c.name === 'active_profile_frame')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN active_profile_frame TEXT NOT NULL DEFAULT ''`);
  }
  if (!profCols.some((c) => c.name === 'active_entry_pack_key')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN active_entry_pack_key TEXT NOT NULL DEFAULT ''`);
  }
  if (!profCols.some((c) => c.name === 'custom_welcome_message')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN custom_welcome_message TEXT NOT NULL DEFAULT ''`);
  }
  if (!profCols.some((c) => c.name === 'can_upload_custom_avatar')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN can_upload_custom_avatar INTEGER NOT NULL DEFAULT 0`);
    db.exec(`
      UPDATE Profiles
      SET can_upload_custom_avatar = 1
      WHERE user_id IN (SELECT id FROM Users WHERE is_site_owner = 1)
         OR (owned_profile_tiers_json IS NOT NULL AND owned_profile_tiers_json != '[]' AND owned_profile_tiers_json != '')
    `);
  }

  const roomModCols = db.prepare(`PRAGMA table_info(RoomModerators)`).all() as Array<{ name: string }>;
  if (!roomModCols.some((c) => c.name === 'rank_name')) {
    db.exec(`ALTER TABLE RoomModerators ADD COLUMN rank_name TEXT NOT NULL DEFAULT 'مشرف غرفة'`);
  }
  if (!roomModCols.some((c) => c.name === 'rank_color')) {
    db.exec(`ALTER TABLE RoomModerators ADD COLUMN rank_color TEXT NOT NULL DEFAULT '#06B6D4'`);
  }
  if (!roomModCols.some((c) => c.name === 'duration_days')) {
    db.exec(`ALTER TABLE RoomModerators ADD COLUMN duration_days INTEGER NOT NULL DEFAULT 30`);
  }
  if (!roomModCols.some((c) => c.name === 'expires_at')) {
    db.exec(`ALTER TABLE RoomModerators ADD COLUMN expires_at INTEGER`);
  }

  const userCols = db.prepare(`PRAGMA table_info(Users)`).all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'email_verify_token')) {
    db.exec(`ALTER TABLE Users ADD COLUMN email_verify_token TEXT`);
  }
  if (!userCols.some((c) => c.name === 'login_email_verify')) {
    db.exec(`ALTER TABLE Users ADD COLUMN login_email_verify INTEGER NOT NULL DEFAULT 0`);
  }
  if (!userCols.some((c) => c.name === 'login_code')) {
    db.exec(`ALTER TABLE Users ADD COLUMN login_code TEXT`);
  }
  if (!userCols.some((c) => c.name === 'login_code_expires_at')) {
    db.exec(`ALTER TABLE Users ADD COLUMN login_code_expires_at INTEGER`);
  }
  if (!userCols.some((c) => c.name === 'public_id')) {
    db.exec(`ALTER TABLE Users ADD COLUMN public_id INTEGER`);
  }
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_public_id ON Users(public_id)`);

  const compCols = db.prepare(`PRAGMA table_info(Competitions)`).all() as Array<{ name: string }>;
  if (!compCols.some((c) => c.name === 'winner_user_id')) {
    db.exec(`ALTER TABLE Competitions ADD COLUMN winner_user_id INTEGER`);
  }
  if (!compCols.some((c) => c.name === 'approved_winner_id')) {
    db.exec(`ALTER TABLE Competitions ADD COLUMN approved_winner_id INTEGER`);
  }
  if (!compCols.some((c) => c.name === 'winner_approved_at')) {
    db.exec(`ALTER TABLE Competitions ADD COLUMN winner_approved_at INTEGER`);
  }
  if (!compCols.some((c) => c.name === 'winner_approved_by')) {
    db.exec(`ALTER TABLE Competitions ADD COLUMN winner_approved_by INTEGER`);
  }
  if (!compCols.some((c) => c.name === 'winner_payout_done')) {
    db.exec(`ALTER TABLE Competitions ADD COLUMN winner_payout_done INTEGER NOT NULL DEFAULT 0`);
  }
  if (!compCols.some((c) => c.name === 'winning_question')) {
    db.exec(`ALTER TABLE Competitions ADD COLUMN winning_question TEXT NOT NULL DEFAULT ''`);
  }
  if (!compCols.some((c) => c.name === 'scheduled_start_notified')) {
    db.exec(`ALTER TABLE Competitions ADD COLUMN scheduled_start_notified INTEGER NOT NULL DEFAULT 0`);
  }
  if (!compCols.some((c) => c.name === 'announce_in_rooms')) {
    db.exec(`ALTER TABLE Competitions ADD COLUMN announce_in_rooms INTEGER NOT NULL DEFAULT 1`);
  }

  // New tables for luxury purchasable avatars, country flags, user warnings, and timed room kicks
  db.exec(`
    CREATE TABLE IF NOT EXISTS LuxuryAvatars (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      avatar_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      url TEXT NOT NULL UNIQUE,
      price_coins INTEGER NOT NULL DEFAULT 300,
      accent_color TEXT NOT NULL DEFAULT '#D4AF37',
      rarity TEXT NOT NULL DEFAULT 'luxury',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS UserLuxuryAvatars (
      user_id INTEGER NOT NULL,
      avatar_key TEXT NOT NULL,
      purchased_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (user_id, avatar_key),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
      FOREIGN KEY (avatar_key) REFERENCES LuxuryAvatars(avatar_key) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS UserCountryFlags (
      user_id INTEGER NOT NULL,
      flag_code TEXT NOT NULL,
      acquired_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (user_id, flag_code),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS UserWarnings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      room_id INTEGER,
      actor_user_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS RoomKicks (
      room_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      kicked_by INTEGER,
      reason TEXT NOT NULL DEFAULT '',
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      PRIMARY KEY (room_id, user_id),
      FOREIGN KEY (room_id) REFERENCES Rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_warnings_user ON UserWarnings(user_id, created_at);
  `);

  const roleCols = db.prepare(`PRAGMA table_info(Roles)`).all() as Array<{ name: string }>;
  if (!roleCols.some((c) => c.name === 'max_kick_minutes')) {
    db.exec(`ALTER TABLE Roles ADD COLUMN max_kick_minutes INTEGER NOT NULL DEFAULT 30`);
  }
  if (!roleCols.some((c) => c.name === 'max_ban_minutes')) {
    db.exec(`ALTER TABLE Roles ADD COLUMN max_ban_minutes INTEGER NOT NULL DEFAULT 60`);
  }
  if (!roleCols.some((c) => c.name === 'max_mute_minutes')) {
    db.exec(`ALTER TABLE Roles ADD COLUMN max_mute_minutes INTEGER NOT NULL DEFAULT 30`);
  }
  if (!roleCols.some((c) => c.name === 'badge_label')) {
    db.exec(`ALTER TABLE Roles ADD COLUMN badge_label TEXT NOT NULL DEFAULT ''`);
  }
  if (!roleCols.some((c) => c.name === 'distinct_style')) {
    db.exec(`ALTER TABLE Roles ADD COLUMN distinct_style TEXT NOT NULL DEFAULT 'gold'`);
  }

  if (!roomModCols.some((c) => c.name === 'max_kick_minutes')) {
    db.exec(`ALTER TABLE RoomModerators ADD COLUMN max_kick_minutes INTEGER`);
  }
  if (!roomModCols.some((c) => c.name === 'max_ban_minutes')) {
    db.exec(`ALTER TABLE RoomModerators ADD COLUMN max_ban_minutes INTEGER`);
  }
  if (!roomModCols.some((c) => c.name === 'max_mute_minutes')) {
    db.exec(`ALTER TABLE RoomModerators ADD COLUMN max_mute_minutes INTEGER`);
  }

  if (!roomCols.some((c) => c.name === 'slow_mode_seconds')) {
    db.exec(`ALTER TABLE Rooms ADD COLUMN slow_mode_seconds INTEGER NOT NULL DEFAULT 0`);
  }

  if (!userCols.some((c) => c.name === 'banned_until')) {
    db.exec(`ALTER TABLE Users ADD COLUMN banned_until INTEGER`);
  }
  if (!userCols.some((c) => c.name === 'email_verify_code_hash')) {
    db.exec(`ALTER TABLE Users ADD COLUMN email_verify_code_hash TEXT`);
  }
  if (!userCols.some((c) => c.name === 'email_verify_expires_at')) {
    db.exec(`ALTER TABLE Users ADD COLUMN email_verify_expires_at INTEGER`);
  }

  if (!profCols.some((c) => c.name === 'active_flag_code')) {
    db.exec(`ALTER TABLE Profiles ADD COLUMN active_flag_code TEXT NOT NULL DEFAULT ''`);
  }

  const pkgCols = db.prepare(`PRAGMA table_info(ProfilePackages)`).all() as Array<{ name: string }>;
  if (!pkgCols.some((c) => c.name === 'included_frame_key')) {
    db.exec(`ALTER TABLE ProfilePackages ADD COLUMN included_frame_key TEXT`);
  }
  if (!pkgCols.some((c) => c.name === 'package_type')) {
    db.exec(`ALTER TABLE ProfilePackages ADD COLUMN package_type TEXT NOT NULL DEFAULT 'standard'`);
  }
  if (!pkgCols.some((c) => c.name === 'season_key')) {
    db.exec(`ALTER TABLE ProfilePackages ADD COLUMN season_key TEXT NOT NULL DEFAULT ''`);
  }
  if (!pkgCols.some((c) => c.name === 'season_category')) {
    db.exec(`ALTER TABLE ProfilePackages ADD COLUMN season_category TEXT NOT NULL DEFAULT ''`);
  }
  if (!pkgCols.some((c) => c.name === 'season_label')) {
    db.exec(`ALTER TABLE ProfilePackages ADD COLUMN season_label TEXT NOT NULL DEFAULT ''`);
  }
  if (!pkgCols.some((c) => c.name === 'is_owner_approved')) {
    db.exec(`ALTER TABLE ProfilePackages ADD COLUMN is_owner_approved INTEGER NOT NULL DEFAULT 1`);
  }
  if (!pkgCols.some((c) => c.name === 'icon_name')) {
    db.exec(`ALTER TABLE ProfilePackages ADD COLUMN icon_name TEXT NOT NULL DEFAULT 'crown'`);
  }
  if (!pkgCols.some((c) => c.name === 'accent_secondary')) {
    db.exec(`ALTER TABLE ProfilePackages ADD COLUMN accent_secondary TEXT NOT NULL DEFAULT ''`);
  }

  const sidCols = db.prepare(`PRAGMA table_info(SpecialIds)`).all() as Array<{ name: string }>;
  if (!sidCols.some((c) => c.name === 'original_price')) {
    db.exec(`ALTER TABLE SpecialIds ADD COLUMN original_price INTEGER`);
  }
  if (!sidCols.some((c) => c.name === 'discount_percent')) {
    db.exec(`ALTER TABLE SpecialIds ADD COLUMN discount_percent INTEGER NOT NULL DEFAULT 0`);
  }
  if (!sidCols.some((c) => c.name === 'is_featured_offer')) {
    db.exec(`ALTER TABLE SpecialIds ADD COLUMN is_featured_offer INTEGER NOT NULL DEFAULT 0`);
  }
  if (!sidCols.some((c) => c.name === 'offer_label')) {
    db.exec(`ALTER TABLE SpecialIds ADD COLUMN offer_label TEXT NOT NULL DEFAULT ''`);
  }

  const gtxCols = db.prepare(`PRAGMA table_info(GiftTransactions)`).all() as Array<{ name: string }>;
  if (!gtxCols.some((c) => c.name === 'quantity')) {
    db.exec(`ALTER TABLE GiftTransactions ADD COLUMN quantity INTEGER NOT NULL DEFAULT 1`);
  }

  const radioTrackCols = db.prepare(`PRAGMA table_info(RadioTracks)`).all() as Array<{ name: string }>;
  if (!radioTrackCols.some((c) => c.name === 'low_filename')) {
    db.exec(`ALTER TABLE RadioTracks ADD COLUMN low_filename TEXT NOT NULL DEFAULT ''`);
  }
  if (!radioTrackCols.some((c) => c.name === 'low_file_size')) {
    db.exec(`ALTER TABLE RadioTracks ADD COLUMN low_file_size INTEGER NOT NULL DEFAULT 0`);
  }
  if (!radioTrackCols.some((c) => c.name === 'is_pinned')) {
    db.exec(`ALTER TABLE RadioTracks ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 1`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS FirstTenPackages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      package_key TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      price_jod REAL NOT NULL DEFAULT 12,
      price_coins INTEGER NOT NULL DEFAULT 0,
      coins_reward INTEGER NOT NULL DEFAULT 1500,
      free_cover_grant INTEGER NOT NULL DEFAULT 5,
      entry_pack_count INTEGER NOT NULL DEFAULT 1,
      chat_frame_count INTEGER NOT NULL DEFAULT 1,
      included_entry_pack_key TEXT NOT NULL DEFAULT 'royal-carpet',
      included_chat_frame_key TEXT NOT NULL DEFAULT 'chat-frame-gold',
      profile_tier_grant TEXT NOT NULL DEFAULT 'royal',
      chat_perks_json TEXT NOT NULL DEFAULT '[]',
      max_purchases INTEGER NOT NULL DEFAULT 10,
      purchases_count INTEGER NOT NULL DEFAULT 0,
      accent_color TEXT NOT NULL DEFAULT '#D4AF37',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS FirstTenPurchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      package_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      slot_number INTEGER NOT NULL,
      order_id INTEGER,
      purchased_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      UNIQUE(package_id, user_id),
      FOREIGN KEY (package_id) REFERENCES FirstTenPackages(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS JodCoinPackages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      package_key TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      tag TEXT NOT NULL DEFAULT '',
      coins_amount INTEGER NOT NULL DEFAULT 500,
      bonus_coins INTEGER NOT NULL DEFAULT 0,
      price_jod REAL NOT NULL DEFAULT 3,
      chat_perks_json TEXT NOT NULL DEFAULT '[]',
      accent_color TEXT NOT NULL DEFAULT '#D4AF37',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS JodPurchaseOrders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      order_type TEXT NOT NULL,
      ref_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      amount_jod REAL NOT NULL DEFAULT 0,
      coins_to_grant INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'CliQ',
      payment_reference TEXT NOT NULL DEFAULT '',
      user_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT NOT NULL DEFAULT '',
      reviewed_by INTEGER,
      reviewed_at INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS UserChatPerks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      perk_key TEXT NOT NULL,
      source_title TEXT NOT NULL DEFAULT '',
      granted_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      UNIQUE(user_id, perk_key),
      FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_jod_orders_status ON JodPurchaseOrders(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_jod_orders_user ON JodPurchaseOrders(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_user_chat_perks ON UserChatPerks(user_id);
  `);
}
