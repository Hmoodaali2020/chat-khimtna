import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/NavbarAndShell';
import { HeroSection } from './components/HeroSection';
import { AuthPages } from './components/AuthPages';
import { ChatPage, RoomsPage } from './components/RoomsAndChatPage';
import { RadioPage } from './components/RadioPage';
import { StorePage } from './components/StoreAndGiftsPages';
import { BadgesPage, CompetitionsPage, LeaderboardsPage, LevelsPage, TasksPage } from './components/GamificationPages';
import { FriendsPage, NotificationsPage, PrivateMessagesPage, ProfilePage, SettingsPage } from './components/SocialAndProfilePages';
import { ContactAdminPage } from './components/ContactAdminPage';
import { LegalPages } from './components/LegalPages';
import { AdminDashboard } from './components/AdminDashboard';

function PageRouter() {
  const { page } = useApp();

  switch (page) {
    case 'hero':
      return <HeroSection />;
    case 'login':
      return <AuthPages mode="login" />;
    case 'register':
      return <AuthPages mode="register" />;
    case 'rooms':
      return <RoomsPage />;
    case 'chat':
      return <ChatPage />;
    case 'radio':
      return <RadioPage />;
    case 'store':
      return <StorePage initialTab="gifts" />;
    case 'gifts':
      return <StorePage initialTab="history" />;
    case 'tasks':
      return <TasksPage />;
    case 'badges':
      return <BadgesPage />;
    case 'levels':
      return <LevelsPage />;
    case 'leaderboards':
      return <LeaderboardsPage />;
    case 'competitions':
      return <CompetitionsPage />;
    case 'friends':
      return <FriendsPage />;
    case 'profile':
      return <ProfilePage />;
    case 'notifications':
      return <NotificationsPage />;
    case 'pm':
      return <PrivateMessagesPage />;
    case 'contact-admin':
      return <ContactAdminPage />;
    case 'legal-privacy':
    case 'legal-terms':
    case 'legal-refund':
    case 'legal-disclaimer':
      return <LegalPages activeTab={page} />;
    case 'settings':
      return <SettingsPage />;
    case 'admin-overview':
    case 'admin-moderators':
    case 'admin-rooms':
    case 'admin-users':
    case 'admin-radio':
    case 'admin-gifts':
    case 'admin-badges':
    case 'admin-levels':
    case 'admin-effects':
    case 'admin-competitions':
    case 'admin-ads':
    case 'admin-home-content':
    case 'admin-themes':
    case 'admin-support':
    case 'admin-broadcast':
    case 'admin-logs':
      return <AdminDashboard />;
    default:
      return <HeroSection />;
  }
}

export default function MainApp() {
  return (
    <AppProvider>
      <AppShell>
        <PageRouter />
      </AppShell>
    </AppProvider>
  );
}
