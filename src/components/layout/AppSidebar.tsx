import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Wordmark } from '@/components/brand/Wordmark';
import { ChevronDown, LogOut, User, Wrench } from 'lucide-react';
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
import { Separator } from '@/components/ui/separator';
import { useUnreadChat } from '@/hooks/useUnreadChat';
import { useNewLeads } from '@/hooks/useNewLeads';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { WorkspaceSegmented } from '@/components/workspace/WorkspaceSegmented';
import { desktopMain, manageFor, type NavDest } from '@/lib/appNav';


type NavItem = NavDest;



export function AppSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { role, profile, signOut } = useAuth();
  const { state, setOpenMobile, isMobile } = useSidebar();
  const collapsed = state === 'collapsed';
  const { unreadCount: unreadChat, markRead: markChatRead } = useUnreadChat();
  const { newCount: newLeads } = useNewLeads();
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

  const FORMS_PATHS = ['/app/forms', '/app/interviews', '/app/manager-meeting', '/app/one-on-ones', '/app/weekly-one-on-ones'];

  const isActive = (fullPath: string) => {
    const [path, query] = fullPath.split('?');
    if (path === '/app') return location.pathname === '/app';
    // Three menu rows open Forms; the section in the address says which one is lit.
    if (path === '/app/forms') {
      if (!FORMS_PATHS.some((prefix) => location.pathname.startsWith(prefix))) return false;
      const want = query ? new URLSearchParams(query).get('section') : null;
      if (location.pathname.startsWith('/app/interviews')) return want === 'interviews';
      if (location.pathname.startsWith('/app/one-on-ones')) return want === 'weekly-1on1s';
      return want === new URLSearchParams(location.search).get('section');
    }
    if (path === '/app/links') {
      return (
        location.pathname.startsWith('/app/links') ||
        location.pathname.startsWith('/app/notepad') ||
        location.pathname.startsWith('/app/calculators') ||
        location.pathname.startsWith('/app/logistics') ||
        location.pathname.startsWith('/app/estimate-earnings')
      );
    }
    if (path === '/app/team') {
      return location.pathname.startsWith('/app/team') || location.pathname.startsWith('/app/members');
    }
    if (path === '/app/recruits') {
      return location.pathname.startsWith('/app/recruits') || location.pathname.startsWith('/app/recruiting');
    }
    if (path === '/app/training/videos') {
      return location.pathname.startsWith('/app/training/videos') || location.pathname.startsWith('/app/videos');
    }
    if (path === '/app/training') {
      return location.pathname.startsWith('/app/training') && !location.pathname.startsWith('/app/training/videos');
    }
    return location.pathname.startsWith(path);
  };

  const getBadge = (path: string) => {
    if (path === '/app/chat') return unreadChat;
    if (path === '/app/leads') return newLeads;
    return 0;
  };

  const visibleMainNavItems: NavItem[] = desktopMain(activeVertical, role, profile?.experience);

  const managementNavItems = manageFor(activeVertical, role, profile?.experience);
  const manageChildActive = managementNavItems.some((item) => isActive(item.path));
  const onManagePage = location.pathname === '/app/manage';
  const [manageOpen, setManageOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sidebar:manage-open') === '1';
    } catch {
      return false;
    }
  });
  // Landing on a page inside Manage opens the dropdown so the lit row is visible.
  useEffect(() => {
    if (manageChildActive) setManageOpen(true);
  }, [manageChildActive]);
  const toggleManage = () =>
    setManageOpen((previous) => {
      const next = !previous;
      try {
        localStorage.setItem('sidebar:manage-open', next ? '1' : '0');
      } catch {
        // A private window with no storage still toggles for this visit.
      }
      return next;
    });




  const NavButton = ({ item, active, badge }: { item: NavItem; active: boolean; badge: number }) => (
    <button
      data-tour={item.label.toLowerCase()}
      onClick={() => {
        if (item.path === '/app/chat') markChatRead();
        navigate(item.path);
        if (isMobile) setOpenMobile(false);
      }}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors duration-200 relative group",
        active
          ? item.key === 'manage' ? "bg-manage text-manage-foreground" : "text-foreground"
          : item.key === 'manage' ? "text-manage hover:bg-manage/10" : "text-[hsl(var(--text-muted))] hover:text-foreground hover:bg-sidebar-accent",
        collapsed && "justify-center px-2"
      )}
    >
      {/* Active indicator - the workspace accent as a left rule */}
      {active && (
        <div
          className={cn("absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full", item.key === 'manage' && 'bg-manage')}
          style={{ background: item.key === 'manage' ? undefined : 'hsl(var(--workspace-accent))' }}
        />
      )}
      {active && item.key !== 'manage' && (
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
      {!collapsed && item.comingSoon && (
        <span className="relative z-10 ml-auto shrink-0 rounded-full border border-border px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
          Soon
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
        {/* Main nav */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {visibleMainNavItems.map((item) => (
                <SidebarMenuItem key={item.path}>
                  <NavButton item={item} active={isActive(item.path)} badge={getBadge(item.path)} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Manage: a dropdown for everyone who is not a first-year rep */}
        {managementNavItems.length > 0 && (
          <SidebarGroup className="mt-3">
            <Separator className="mb-2" style={{ background: 'hsl(var(--border))' }} />
            <button
              type="button"
              data-tour="manage"
              aria-expanded={collapsed ? undefined : manageOpen}
              aria-controls={collapsed ? undefined : 'sidebar-manage-menu'}
              aria-label={collapsed ? 'Manage' : undefined}
              onClick={() => {
                // The narrow icon rail has no room for a dropdown, so it opens the Manage page.
                if (collapsed) navigate('/app/manage');
                else toggleManage();
              }}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-manage transition-colors duration-200 hover:bg-manage/10',
                (manageChildActive || onManagePage) && !manageOpen && 'bg-manage/10',
                collapsed && 'justify-center px-2'
              )}
            >
              <Wrench className="h-[18px] w-[18px] flex-shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="flex-1 truncate text-left text-[13px] font-semibold">Manage</span>}
              {!collapsed && <ChevronDown className={cn('h-4 w-4 flex-shrink-0 transition-transform duration-200', manageOpen && 'rotate-180')} />}
            </button>

            {!collapsed && manageOpen && (
              <SidebarGroupContent id="sidebar-manage-menu" className="mt-0.5 pl-1">
                <SidebarMenu className="space-y-0.5">
                  {managementNavItems.map((item) => (
                    <SidebarMenuItem key={item.key}>
                      <NavButton item={item} active={isActive(item.path)} badge={item.comingSoon ? 0 : getBadge(item.path)} />
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            )}
          </SidebarGroup>
        )}

        {/* Spacer */}
        <div className="flex-1" />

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
      </SidebarFooter>
    </Sidebar>
  );
}
