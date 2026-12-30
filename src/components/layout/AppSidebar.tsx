import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Wordmark } from '@/components/brand/Wordmark';
import { LogOut, User } from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarFooter,
  SidebarHeader,
  useSidebar,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { useUnreadChat } from '@/hooks/useUnreadChat';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { WorkspaceSegmented } from '@/components/workspace/WorkspaceSegmented';
import { sidebarNav, ownerTabRow, type NavDest } from '@/lib/appNav';
import { isLearnPath, isManagePath, isTeamPath, under } from '@/lib/navActive';


type NavItem = NavDest;



export function AppSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { role, realRole, isViewingAs, profile, signOut } = useAuth();
  const { state, setOpenMobile, isMobile } = useSidebar();
  const collapsed = state === 'collapsed';
  const { unreadCount: unreadChat, markRead: markChatRead } = useUnreadChat();
  const { activeVertical } = useWorkspace();
  const { workspaces } = useWorkspace();
  const presidedName = workspaces.find((w) => w.is_president)?.short_name || null;



  const isOwner = role === 'owner';
  const isAdmin = role === 'admin' || isOwner;
  const isManager = role === 'manager' || role === 'president' || isAdmin;

  const roleLabel = isOwner
    ? 'Owner'
    : role === 'admin'
      ? 'Admin'
      : role === 'president'
        ? `Manager${presidedName ? ` · ${presidedName}` : ''}`
        : isManager
          ? 'Manager'
          : 'Sales';


  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const isActive = (fullPath: string) => {
    const [path] = fullPath.split('?');
    const { pathname, search } = location;
    if (path === '/app') return pathname === '/app';
    // Manage is one row: it stays lit on the page, its forms, the guide (not from Learn), leads, rep pipeline and pitch videos.
    if (path === '/app/manage') return isManagePath(pathname, search);
    if (path === '/app/links') {
      return ['/app/links', '/app/notepad', '/app/calculators', '/app/logistics', '/app/estimate-earnings'].some((base) => under(pathname, base));
    }
    if (path === '/app/team') return isTeamPath(pathname);
    if (path === '/app/recruits') return under(pathname, '/app/recruits') || under(pathname, '/app/recruiting');
    // Learn has no Videos row of its own, so the library, a category and the player all keep Learn lit.
    if (path === '/app/training') return isLearnPath(pathname, search);
    return under(pathname, path);
  };

  const getBadge = (path: string) => {
    if (path === '/app/chat') return unreadChat;
    return 0;
  };

  // One flat list: the main places, Team, then Manage last for everyone who is not a first-year rep.
  const nav = sidebarNav(activeVertical, role, profile?.experience);
  const ownerTab = ownerTabRow(realRole, isViewingAs);




  const NavButton = ({ item, active, badge }: { item: NavItem; active: boolean; badge: number }) => (
    <button
      data-tour={item.label.toLowerCase()}
      data-active={active ? 'true' : undefined}
      aria-current={active ? 'page' : undefined}
      onClick={() => {
        if (item.path === '/app/chat') markChatRead();
        navigate(item.path);
        if (isMobile) setOpenMobile(false);
      }}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors duration-200 relative group",
        active
          ? "text-foreground"
          : "text-[hsl(var(--text-muted))] hover:text-foreground hover:bg-sidebar-accent",
        collapsed && "justify-center px-2"
      )}
    >
      {/* Active indicator - the workspace accent as a left rule */}
      {active && (
        <div
          className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full"
          style={{ background: 'hsl(var(--workspace-accent))' }}
        />
      )}
      {active && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'hsl(var(--workspace-accent) / 0.1)', borderRadius: 12 }}
        />
      )}

      <item.icon
        className="w-[18px] h-[18px] flex-shrink-0 relative z-10"
        strokeWidth={1.75}
      />
      {!collapsed && (
        <span className={cn(
          "truncate text-[13px] relative z-10",
          active ? "font-semibold" : "font-medium"
        )}>
          {item.label}
        </span>
      )}
      {badge > 0 && (
        collapsed ? (
          <span className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold leading-none z-20">
            {badge > 99 ? '99+' : badge}
          </span>
        ) : (
          <span className="ml-auto flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold leading-none min-w-[18px] h-[18px] px-1 relative z-10">
            {badge > 99 ? '99+' : badge}
          </span>
        )
      )}
    </button>
  );

  return (
    <Sidebar
      data-tour="sidebar"
      className="border-r"
      style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--border))' }}
      collapsible="icon"
    >
      <SidebarHeader className="px-3 pt-4 pb-3 gap-2">
        <button
          className="flex items-center gap-2.5 cursor-pointer rounded-lg px-1 py-1 transition-colors hover:bg-foreground/5"
          onClick={() => navigate('/app')}
        >
          {collapsed ? (
            <Wordmark variant="mark" height={26} />
          ) : (
            <Wordmark variant="compact" height={32} />
          )}
        </button>
        <WorkspaceSegmented collapsed={collapsed} />
      </SidebarHeader>


      <SidebarContent className="px-2 py-1 flex flex-col flex-1">
        {/* Main nav: Home ... Leaderboard, Manage */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {nav.main.map((item) => (
                <SidebarMenuItem key={item.path}>
                  <NavButton item={item} active={isActive(item.path)} badge={getBadge(item.path)} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Visual gap, then Members */}
        <SidebarGroup className="mt-3 border-t pt-3" style={{ borderColor: 'hsl(var(--border))' }} data-nav-gap>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {nav.afterGap.map((item) => (
                <SidebarMenuItem key={item.path}>
                  <NavButton item={item} active={isActive(item.path)} badge={0} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Account at the bottom: Profile, Settings */}
        <SidebarGroup className="border-t pt-2" style={{ borderColor: 'hsl(var(--border))' }}>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {nav.account.map((item) => (
                <SidebarMenuItem key={item.path}>
                  <NavButton item={item} active={isActive(item.path)} badge={0} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

      </SidebarContent>

      {/* Footer - Profile */}
      <SidebarFooter className="p-2" style={{ borderTop: '1px solid hsl(var(--border))' }}>
        <div
          data-tour="profile"
          onClick={() => { navigate('/app/profile'); if (isMobile) setOpenMobile(false); }}
          className={cn(
            "flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition-colors",
            "hover:bg-foreground/5 group",
            collapsed ? "justify-center" : ""
          )}
        >
          {profile?.avatar_url ? (
            <img loading="lazy" decoding="async" width={32} height={32}
              src={profile.avatar_url}
              alt="Avatar"
              className="w-8 h-8 rounded-full object-cover flex-shrink-0"
              style={{ border: '1px solid hsl(var(--border-strong))' }}
            />
          ) : (
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: 'hsl(var(--surface-elevated))', border: '1px solid hsl(var(--border-strong))' }}
            >
              <User className="w-3.5 h-3.5 text-foreground" strokeWidth={1.75} />
            </div>
          )}
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-foreground truncate leading-tight">
                {profile?.full_name?.split(' ')[0] || 'User'}
              </p>
              <p className="text-[11px] leading-tight mt-0.5 text-[hsl(var(--text-muted))]">
                {roleLabel}
              </p>
            </div>
          )}
        </div>


        <button
          onClick={handleSignOut}
          className={cn(
            "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors",
            "text-[hsl(var(--text-muted))] hover:text-foreground hover:bg-foreground/5",
            collapsed ? "justify-center" : ""
          )}

        >
          <LogOut className="w-4 h-4" strokeWidth={1.75} />
          {!collapsed && <span className="text-xs">Log out</span>}
        </button>
      {/* OWNER: bright gold, the very bottom of the nav, owner login only */}
        {ownerTab && (
          <SidebarGroup className="pt-1" data-owner-tab>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <button
                    data-tour="owner"
                    data-active={isActive(ownerTab.path) ? 'true' : undefined}
                    aria-current={isActive(ownerTab.path) ? 'page' : undefined}
                    onClick={() => { navigate(ownerTab.path); if (isMobile) setOpenMobile(false); }}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-[13px] font-bold tracking-wide transition-colors',
                      'border-[#FFD700]/60 bg-[#FFD700]/15 text-[#FFD700] hover:bg-[#FFD700]/25',
                      collapsed && 'justify-center px-2'
                    )}
                  >
                    <ownerTab.icon className="h-[18px] w-[18px] flex-shrink-0" strokeWidth={2} />
                    {!collapsed && <span className="truncate">{ownerTab.label}</span>}
                  </button>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

      </SidebarFooter>
    </Sidebar>
  );
}
