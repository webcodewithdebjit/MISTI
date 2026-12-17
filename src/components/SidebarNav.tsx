import React from 'react';
import {
  Home,
  Compass,
  Search,
  Sparkles,
  MessageCircle,
  Bell,
  PlusSquare,
  User,
  Settings,
  Shield,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react';
import type { AppRoute, UserProfile } from '../types/misti';
import { MediaFrame } from './MediaFrame';

interface SidebarNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  currentUser: UserProfile | null;
  unreadNotifications: number;
  unreadMessages: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  isAdmin: boolean;
  onSignOut: () => void;
  onOpenAuth: () => void;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeRoute,
  onNavigate,
  currentUser,
  unreadNotifications,
  unreadMessages,
  theme,
  onToggleTheme,
  isAdmin,
  onSignOut,
  onOpenAuth,
}) => {
  const desktopItems: { id: AppRoute; label: string; icon: React.FC<{ className?: string }>; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'stories', label: 'Stories', icon: Sparkles },
    { id: 'messages', label: 'Messages', icon: MessageCircle, badge: unreadMessages },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifications },
    { id: 'create', label: 'Create Post', icon: PlusSquare },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const mobileItems: { id: AppRoute; label: string; icon: React.FC<{ className?: string }>; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'create', label: 'Create', icon: PlusSquare },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifications },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex flex-col justify-between w-64 shrink-0 sticky top-0 h-screen bg-white dark:bg-[#211A1E] border-r border-[#EDE5E5] dark:border-[#362B30] px-4 py-6">
        <div>
          <div className="flex items-center justify-between px-3 mb-7">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="font-display text-3xl font-semibold tracking-tight text-[#6E3449] dark:text-[#D48DA3] whitespace-nowrap"
            >
              MISTI
            </button>
            <button
              type="button"
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              onClick={onToggleTheme}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#8A7D82] hover:bg-[#FAF7F3] dark:hover:bg-[#171215] transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>

          <nav aria-label="Primary navigation" className="space-y-1">
            {desktopItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#F3E4E8] dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3]'
                      : 'text-[#292326] dark:text-[#F7F1F3] hover:bg-[#FAF7F3] dark:hover:bg-[#171215]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-xs font-mono-tabular font-semibold text-[#6E3449] dark:text-[#D48DA3]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  activeRoute === 'admin'
                    ? 'bg-[#F3E4E8] dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3]'
                    : 'text-[#8A7D82] hover:bg-[#FAF7F3] dark:hover:bg-[#171215]'
                }`}
              >
                <Shield className="w-[18px] h-[18px] shrink-0" />
                <span>Admin Console</span>
              </button>
            )}
          </nav>
        </div>

        {/* Account footer */}
        <div className="pt-4 border-t border-[#EDE5E5] dark:border-[#362B30]">
          {currentUser ? (
            <div className="flex items-center justify-between gap-2 px-2">
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                <MediaFrame
                  src={currentUser.avatarUrl}
                  alt={currentUser.displayName}
                  className="w-9 h-9 rounded-full object-cover border border-[#EDE5E5] dark:border-[#362B30] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{currentUser.displayName}</p>
                  <p className="text-[11px] text-[#8A7D82] truncate">@{currentUser.username}</p>
                </div>
              </button>
              <button
                type="button"
                aria-label="Sign out"
                onClick={onSignOut}
                className="p-2 rounded-lg text-[#8A7D82] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full py-2.5 px-4 rounded-xl bg-[#6E3449] text-white text-xs font-medium hover:bg-[#5c2a3c] transition-colors"
            >
              Sign In / Join MISTI
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Top App Bar (compact 52px, <= 15% aggregate sticky height) */}
      <header className="lg:hidden sticky top-0 z-30 h-13 px-4 bg-white/90 dark:bg-[#211A1E]/90 backdrop-blur-md border-b border-[#EDE5E5] dark:border-[#362B30] flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-2xl font-semibold text-[#6E3449] dark:text-[#D48DA3] whitespace-nowrap"
        >
          MISTI
        </button>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            aria-label="Search"
            onClick={() => onNavigate('search')}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#292326] dark:text-[#F7F1F3]"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Stories"
            onClick={() => onNavigate('stories')}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#292326] dark:text-[#F7F1F3]"
          >
            <Sparkles className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Messages"
            onClick={() => onNavigate('messages')}
            className="min-h-[40px] min-w-[40px] relative flex items-center justify-center rounded-xl text-[#292326] dark:text-[#F7F1F3]"
          >
            <MessageCircle className="w-4 h-4" />
            {unreadMessages > 0 && (
              <span className="absolute top-1.5 right-1.5 text-[10px] font-bold text-[#6E3449] dark:text-[#D48DA3]">
                {unreadMessages}
              </span>
            )}
          </button>
          <button
            type="button"
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            onClick={onToggleTheme}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#292326] dark:text-[#F7F1F3]"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          {isAdmin && (
            <button
              type="button"
              aria-label="Admin Console"
              onClick={() => onNavigate('admin')}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#6E3449] dark:text-[#D48DA3]"
            >
              <Shield className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            aria-label="Settings"
            onClick={() => onNavigate('settings')}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#292326] dark:text-[#F7F1F3]"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation (h-16) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-[#211A1E]/95 backdrop-blur-md border-t border-[#EDE5E5] dark:border-[#362B30] grid grid-cols-5 items-center"
      >
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                isActive ? 'text-[#6E3449] dark:text-[#D48DA3]' : 'text-[#8A7D82]'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1 -right-2 text-[10px] font-bold text-[#6E3449] dark:text-[#D48DA3]">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
