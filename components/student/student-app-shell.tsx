"use client";

import HelpAssistantLauncher from "@/components/student/help/help-assistant-launcher";
import Image from "next/image";
import {useCallback,useEffect,useRef,useState,type ReactNode,} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { usePendingRequestCount } from "./use-pending-requests";
import { useUnreadMessageCount } from "./use-unread-messages";
import { useAcceptedRequestCount } from "./use-accepted-requests";
import { usePendingRescheduleCount } from "./use-pending-reschedule-count";
import NotificationBell from "./notification-bell";
import { useIsMobileNav, useUnreadNotificationCount } from "./use-unread-notifications";
import SessionPromptHost from "./session-prompt";
import NavSearch, { type NavSearchItem } from "./nav-search";
import ConfirmSheet from "./confirm-sheet";
import ModeSwitch from "./mode-switch";
import { dashboardFor, modeForPath, type AppMode } from "@/lib/app-mode";
import { useStoredMode, writeMode } from "@/lib/client/app-mode";
import { Icon, type IconName } from "@/components/ui/icon";

type NavigationItem = {
  label: string;
  href: string;
  icon: IconName;
  /** Extra words the navigation search matches, besides the label. */
  keywords?: string;
  /** Shows the pending-requests count next to this item. */
  showPendingBadge?: boolean;
  /** Shows the unread-messages count next to this item. */
  showUnreadBadge?: boolean;
  /** Shows a green count of newly accepted requests (not yet opened) next to this item. */
  showAcceptedBadge?: boolean;
  /** Shows rescheduling proposals waiting for this student or Academic Mate to answer. */
  showRescheduleBadge?: boolean;
};

const NAVIGATION_GROUPS: {
  title: string;
  /** The side this group belongs to. A group without one shows on both sides. */
  mode?: AppMode;
  items: NavigationItem[];
}[] = [
  {
    title: "Student Actions",
    mode: "STUDENT",
    items: [
      {
        label: "Dashboard",
        href: "/student/dashboard",
        icon: "dashboard",
        keywords: "home overview summary today",
      },
      {
        label: "Find a Mate",
        href: "/student/find-academic-mate",
        icon: "search",
        keywords: "tutor tutors academic mate find search book course help",
      },
      {
        label: "My Requests",
        href: "/student/requests",
        icon: "inbox",
        keywords: "requests pending accepted sent booking status",
        showAcceptedBadge: true,
      },

      {
        label: "Sessions",
        href: "/student/sessions",
        icon: "calendar",
        keywords: "attendance completion schedule upcoming past confirm tutoring",
      },
      {
        label: "Reschedules",
        href: "/student/reschedules",
        icon: "refresh",
        keywords: "change time move session proposals reschedule new time",
        showRescheduleBadge: true,
      },

      {
        label: "Messages",
        href: "/student/messages",
        icon: "messages",
        keywords: "chat inbox conversations talk",
        showUnreadBadge: true,
      },

      {
        label: "Your courses",
        href: "/student/repeating-courses",
        icon: "book",
        keywords: "repeating courses subjects units modules",
      },
    ],
  },
  {
    title: "Academic Mate",
    mode: "MATE",
    items: [
      { label: "Dashboard", href: "/student/academic-mate/dashboard", icon: "dashboard", keywords: "home overview today mate sessions teaching" },
      { label: "Mate requests", href: "/student/academic-mate/requests", icon: "list", keywords: "incoming requests students accept decline", showPendingBadge: true },
      { label: "Sessions", href: "/student/sessions", icon: "calendar", keywords: "attendance completion schedule upcoming past confirm tutoring teaching" },
      { label: "Reschedules", href: "/student/reschedules", icon: "refresh", keywords: "change time move session proposals reschedule new time", showRescheduleBadge: true },
      { label: "Messages", href: "/student/messages", icon: "messages", keywords: "chat inbox conversations group talk", showUnreadBadge: true },
    ],
  },
  {
    title: "Mate profile",
    mode: "MATE",
    items: [
      { label: "Mate profile", href: "/student/academic-mate/edit", icon: "edit", keywords: "edit bio headline about me" },
      { label: "Profile overview", href: "/student/academic-mate", icon: "academic", keywords: "academic mate profile earnings summary" },
      { label: "Preview profile", href: "/student/academic-mate/profile", icon: "eye", keywords: "public profile ratings reviews see how others see" },
      { label: "Verification", href: "/student/academic-mate/verification", icon: "shield", keywords: "verify documents id transcript approval" },
      { label: "Offerings", href: "/student/academic-mate/offerings", icon: "layers", keywords: "courses price teach rates sessions offer" },
      { label: "Availability", href: "/student/academic-mate/availability", icon: "clock", keywords: "hours times slots free calendar" },
    ],
  },
  {
    title: "Account",
    items: [
      {
        label: "Student profile",
        href: "/student/profile",
        icon: "user",
        keywords: "photo name phone bio details",
      },
      {
        label: "Notifications",
        href: "/student/notifications",
        icon: "bell",
        keywords: "alerts updates unread inbox history search filter",
      },
      {
        label: "Settings",
        href: "/student/settings",
        icon: "settings",
        keywords: "password security notifications push alerts privacy visibility photo account sign in",
      },
      {
        label: "Help",
        href: "/student/help",
        icon: "info",
        keywords: "support report problem contact faq questions answers bug issue complaint",
      },
    ],
  },
];

/** The main tabs pinned to the bottom bar on mobile (they are left out of the mobile drawer). */
const BOTTOM_TABS: {
  label: string;
  href: string;
  icon: IconName;
  badge?: "unread" | "accepted" | "notifications" | "pending";
}[] = [
  { label: "Dashboard", href: "/student/dashboard", icon: "dashboard" },
  { label: "Find a Mate", href: "/student/find-academic-mate", icon: "search" },
  { label: "Sessions", href: "/student/sessions", icon: "calendar" },
  // Messages sits in the phone top bar; the Notifications page takes its place here (no pop-out on phones).
  { label: "Notifications", href: "/student/notifications", icon: "bell", badge: "notifications" },
];

/** The same four tabs for the Academic Mate side. */
const MATE_BOTTOM_TABS: typeof BOTTOM_TABS = [
  { label: "Dashboard", href: "/student/academic-mate/dashboard", icon: "dashboard" },
  { label: "Requests", href: "/student/academic-mate/requests", icon: "list", badge: "pending" },
  { label: "Sessions", href: "/student/sessions", icon: "calendar" },
  { label: "Notifications", href: "/student/notifications", icon: "bell", badge: "notifications" },
];

const tabsFor = (mode: AppMode) => (mode === "MATE" ? MATE_BOTTOM_TABS : BOTTOM_TABS);

const NAV_SEARCH_ITEMS: NavSearchItem[] = NAVIGATION_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ label: item.label, href: item.href, keywords: item.keywords })),
);

function isActivePath(pathname: string, href: string) {
  if (pathname === href) return true;
  if (href === "/student/academic-mate") return false;
  return pathname.startsWith(`${href}/`);
}

function CountBadge({
  count,
  active,
  singular,
  plural,
  tone = "brand",
}: {
  count: number;
  active: boolean;
  singular: string;
  plural: string;
  tone?: "brand" | "green";
}) {
  const label = count > 99 ? "99+" : String(count);
  const colors =
    tone === "green"
      ? "bg-emerald-600 text-white"
      : active
        ? "bg-[#7d1f2a] text-white"
        : "bg-[#f4eceb] text-[#7d1f2a]";

  return (
    <span
      className={`ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold leading-none tabular-nums ${colors}`}
    >
      <span aria-hidden="true">{label}</span>
      <span className="sr-only">
        {count} {count === 1 ? singular : plural}
      </span>
    </span>
  );
}

function NavigationGroups({
  pathname,
  onNavigate,
  pendingCount = 0,
  unreadCount = 0,
  acceptedCount = 0,
  rescheduleCount = 0,
  excludeHrefs = [],
  excludeGroups = [],
  mode,
}: {
  pathname: string;
  onNavigate?: () => void;
  /** Only the groups for this side (and the shared ones) are shown. */
  mode: AppMode;
  pendingCount?: number;
  unreadCount?: number;
  acceptedCount?: number;
  rescheduleCount?: number;
  /* Whole groups shown elsewhere (the desktop account menu) and so hidden here. */
  excludeGroups?: string[];

  /* Items already shown elsewhere (the mobile bottom bar) and so hidden here. */
  excludeHrefs?: string[];
}) {
  return (
    <nav aria-label="TXMate navigation" className="space-y-6">
      {NAVIGATION_GROUPS.filter((group) => !excludeGroups.includes(group.title) && (!group.mode || group.mode === mode)).map((group) => {
        const items = group.items.filter(
          (item) => !excludeHrefs.includes(item.href)
        );
        if (items.length === 0) return null;

        return (
          <section key={group.title}>
            <h2 className="px-3 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#94877e]">
              {group.title}
            </h2>

            <ul className="mt-2 space-y-1">
              {items.map((item) => {
                const active = isActivePath(pathname, item.href);
                const badge = item.showRescheduleBadge
                  ? {
                      count: rescheduleCount,
                      singular: "pending rescheduling proposal",
                      plural: "pending rescheduling proposals",
                      tone: "brand" as const,
                    }
                  : item.showPendingBadge
                  ? {
                      count: pendingCount,
                      singular: "pending request",
                      plural: "pending requests",
                      tone: "brand" as const,
                    }
                  : item.showUnreadBadge
                    ? {
                        count: unreadCount,
                        singular: "unread message",
                        plural: "unread messages",
                        tone: "brand" as const,
                      }
                    : item.showAcceptedBadge
                      ? {
                          count: acceptedCount,
                          singular: "newly accepted request",
                          plural: "newly accepted requests",
                          tone: "green" as const,
                        }
                      : null;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 ${
                        active
                          ? "bg-[#f4eceb] font-semibold text-[#7d1f2a]"
                          : "text-[#625954] hover:bg-[#f8f5f2] hover:text-[#282321]"
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-2 left-0 top-2 w-0.75 rounded-r bg-[#7d1f2a]"
                        />
                      )}

                      <Icon
                        name={item.icon}
                        className="h-4.25 w-4.25 shrink-0"
                      />

                      <span className="min-w-0 flex-1 truncate">
                        {item.label}
                      </span>

                      {badge && badge.count > 0 && (
                        <CountBadge
                          count={badge.count}
                          active={active}
                          singular={badge.singular}
                          plural={badge.plural}
                          tone={badge.tone}
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </nav>
  );
}

function Brand({ onClick, href = "/student/dashboard" }: { onClick?: () => void; href?: string }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label="TXMate dashboard"
      className="font-display text-[1.65rem] font-normal leading-none text-[#282321] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40"
    >
      TX<span className="text-[#7d1f2a]">Mate</span>
    </Link>
  );
}

type ProfileUser = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
};

function initialsOf(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "S";
}

function AvatarFace({ user }: { user?: ProfileUser }) {
  const name = user?.name?.trim() || "Student";
  return user?.image ? (
    <Image src={user.image} alt="" width={64} height={64} unoptimized className="h-8 w-8 rounded-full object-cover" />
  ) : (
    <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#7d1f2a] text-[11px] font-semibold text-white">{initialsOf(name)}</span>
  );
}

/** Desktop: the profile picture opens a menu with the account links and Sign out. */
function AccountMenu({ user, pathname, onSignOut, signingOut, signOutError }: { user?: ProfileUser; pathname: string; onSignOut: () => void; signingOut: boolean; signOutError: string | null }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const name = user?.name?.trim() || "Student";
  const account = NAVIGATION_GROUPS.find((group) => group.title === "Account")?.items ?? [];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); triggerRef.current?.focus(); }
    };
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        title={name}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2"
      >
        <AvatarFace user={user} />
      </button>

      {open && (
        <div role="menu" aria-label="Account" className="tx-pop absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-[#e9e1db] bg-white shadow-[0_12px_32px_rgba(40,35,33,0.14)]">
          <div className="border-b border-[#eee8e2] px-4 py-3">
            <p className="truncate text-sm font-semibold text-[#282321]">{name}</p>
            {user?.email && <p className="truncate text-xs text-[#94877e]">{user.email}</p>}
          </div>
          <ul className="p-1.5">
            {account.map((item) => (
              <li key={item.href} role="none">
                <Link
                  href={item.href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  aria-current={isActivePath(pathname, item.href) ? "page" : undefined}
                  className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 ${isActivePath(pathname, item.href) ? "bg-[#f4eceb] font-semibold text-[#7d1f2a]" : "text-[#625954] hover:bg-[#f8f5f2] hover:text-[#282321]"}`}
                >
                  <Icon name={item.icon} className="h-4.25 w-4.25 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="border-t border-[#eee8e2] p-1.5">
            {signOutError && <p role="alert" className="px-3 pb-1 pt-1.5 text-xs leading-5 text-red-700">{signOutError}</p>}
            <button
              type="button"
              role="menuitem"
              onClick={onSignOut}
              disabled={signingOut}
              className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#625954] transition-colors hover:bg-[#f8f5f2] hover:text-[#7d1f2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:opacity-60"
            >
              <Icon name="logout" className="h-4.25 w-4.25 shrink-0" />
              <span>{signingOut ? "Signing out..." : "Sign out"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Messages icon with its unread count: in the desktop top bar next to Notifications, and in the phone top bar. */
function MessagesLink({ count, active }: { count: number; active: boolean }) {
  return (
    <Link
      href="/student/messages"
      aria-label={count > 0 ? `Messages, ${count} unread` : "Messages"}
      aria-current={active ? "page" : undefined}
      className={`relative inline-flex h-10 w-10 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 ${active ? "bg-[#f4eceb] text-[#7d1f2a]" : "text-[#625954] hover:bg-[#f5f0eb]"}`}
    >
      <Icon name="messages" className="h-5 w-5" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#7d1f2a] px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white">{count > 99 ? "99+" : count}</span>
      )}
    </Link>
  );
}

/** Profile card shown first in the mobile drawer. Links to the student profile page. */
function ProfileCard({
  user,
  onNavigate,
}: {
  user?: ProfileUser;
  onNavigate?: () => void;
}) {
  const name = user?.name?.trim() || "Student";
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "S";

  return (
    <Link
      href="/student/profile"
      onClick={onNavigate}
      className="flex items-center gap-3 border-b border-[#eee8e2] px-5 py-4 transition-colors hover:bg-[#f8f5f2] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7d1f2a]/40"
    >
      {user?.image ? (
            <Image
          src={user.image}
          alt="" width={64} height={64} unoptimized
          className="h-12 w-12 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#7d1f2a] text-base font-semibold text-white"
        >
          {initials}
        </span>
      )}

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-[#282321]">
          {name}
        </span>
        <span className="mt-0.5 block text-xs font-medium text-[#7d1f2a]">
          View profile
        </span>
      </span>
    </Link>
  );
}

function SidebarContents({
  pathname,
  onNavigate,
  onSignOut,
  signingOut,
  signOutError,
  mobile = false,
  onClose,
  pendingCount = 0,
  unreadCount = 0,
  acceptedCount = 0,
  rescheduleCount = 0,
  user,
  mode,
}: {
  pathname: string;
  mode: AppMode;
  onNavigate?: () => void;
  onSignOut: () => void;
  signingOut: boolean;
  signOutError: string | null;
  mobile?: boolean;
  onClose?: () => void;
  pendingCount?: number;
  unreadCount?: number;
  acceptedCount?: number;
  rescheduleCount?: number;
  user?: ProfileUser;
}) {
  return (
    <>
      <div className="flex h-18 shrink-0 items-center justify-between border-b border-[#eee8e2] px-5">
        <Brand onClick={onNavigate} href={dashboardFor(mode)} />

        {mobile && (
          <button
            type="button"
            data-drawer-close
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-md p-2 text-[#625954] transition hover:bg-[#f5f0eb] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40"
          >
            <Icon name="close" />
          </button>
        )}
      </div>

      {/* Profile details come first in the mobile drawer */}
      {mobile && <ProfileCard user={user} onNavigate={onNavigate} />}

      <div className="shrink-0 px-4 pt-4">
        <ModeSwitch mode={mode} onNavigate={onNavigate} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
        <NavigationGroups
          mode={mode}
          pathname={pathname}
          onNavigate={onNavigate}
          pendingCount={pendingCount}
          unreadCount={unreadCount}
          acceptedCount={acceptedCount}
          rescheduleCount={rescheduleCount}
          excludeHrefs={mobile ? [...tabsFor(mode).map((tab) => tab.href), "/student/messages", "/student/profile"] : []}
          excludeGroups={mobile ? [] : ["Account"]}
        />
      </div>

      {/* On desktop, Account links and Sign out live in the profile menu in the top corner. */}
      {mobile ? (
      <div className="shrink-0 border-t border-[#eee8e2] p-4">
        {signOutError && (
          <p role="alert" className="mb-3 text-xs leading-5 text-red-700">
            {signOutError}
          </p>
        )}

        <button
          type="button"
          onClick={onSignOut}
          disabled={signingOut}
          className="flex min-h-10 w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-[#625954] transition-colors hover:bg-[#f8f5f2] hover:text-[#7d1f2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:cursor-wait disabled:opacity-60"
        >
          <Icon name="logout" className="h-4.25 w-4.25 shrink-0" />
          <span>{signingOut ? "Signing out..." : "Sign out"}</span>
        </button>

      </div>
      ) : (
        <p className="shrink-0 border-t border-[#eee8e2] p-4 text-[10px] text-[#a0958d]">
          TXMate · Shekinah B Mulenga
        </p>
      )}
    </>
  );
}

/** Small count bubble sitting on a bottom-bar icon. */
function TabBadge({
  count,
  tone,
}: {
  count: number;
  tone: "brand" | "green";
}) {
  if (count <= 0) return null;

  return (
    <span
      aria-hidden="true"
      className={`absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none tabular-nums text-white ring-2 ring-white ${
        tone === "green" ? "bg-emerald-600" : "bg-[#7d1f2a]"
      }`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

export default function StudentAppShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = authClient.useSession();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  // Pages that belong to one side decide the mode; shared pages (Sessions, Messages) follow the saved choice.
  const storedMode = useStoredMode();
  const pageMode = modeForPath(pathname);
  const mode: AppMode = pageMode ?? storedMode;
  useEffect(() => {
    if (pageMode && pageMode !== storedMode) writeMode(pageMode);
  }, [pageMode, storedMode]);
  const bottomTabs = tabsFor(mode);

  const pendingCount = usePendingRequestCount();
  const unreadCount = useUnreadMessageCount();
  const notificationCount = useUnreadNotificationCount(useIsMobileNav());
  const acceptedCount = useAcceptedRequestCount();
  const rescheduleCount = usePendingRescheduleCount();

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);

  const closeMobileDrawer = useCallback(() => {
    setMobileOpen(false);
  }, []);

  useEffect(() => {
    setMobileOpen(false); // eslint-disable-line react-hooks/set-state-in-effect
    setMobileSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const drawer = mobileDrawerRef.current;
    const menuButton = menuButtonRef.current;

    drawer
      ?.querySelector<HTMLButtonElement>("[data-drawer-close]")
      ?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        menuButton?.focus();
        return;
      }

      if (event.key !== "Tab" || !drawer) return;

      const focusable = Array.from(
        drawer.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.offsetParent !== null);

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      menuButton?.focus();
    };
  }, [mobileOpen]);

  /** Signing out asks first, so a stray tap does not end the session. */
  function requestSignOut() {
    setMobileOpen(false);
    setSignOutError(null);
    setConfirmingSignOut(true);
  }

  async function handleSignOut() {
    if (signingOut) return;

    setSigningOut(true);
    setSignOutError(null);

    try {
      await authClient.signOut({
        fetchOptions: {
          onSuccess: () => {
            router.replace("/login");
            router.refresh();
          },
          onError: (context) => {
            setSignOutError(
              context.error.message || "Unable to sign out. Please try again."
            );
            setSigningOut(false);
          },
        },
      });
    } catch {
      setSignOutError("Unable to sign out. Please try again.");
      setSigningOut(false);
    }
  }

  const tabBadges = {
    unread: { count: unreadCount, tone: "brand" as const },
    accepted: { count: acceptedCount, tone: "green" as const },
    notifications: { count: notificationCount, tone: "brand" as const },
    pending: { count: pendingCount, tone: "brand" as const },
  };
  const tabBadgeWords = { unread: "unread", accepted: "newly accepted", notifications: "unread", pending: "pending" } as const;

  const menuAttention = [
    acceptedCount > 0
      ? `${acceptedCount} newly accepted ${acceptedCount === 1 ? "request" : "requests"}`
      : "",
    pendingCount > 0
      ? `${pendingCount} pending ${pendingCount === 1 ? "request" : "requests"}`
      : "",
    rescheduleCount > 0
      ? `${rescheduleCount} pending rescheduling ${rescheduleCount === 1 ? "proposal" : "proposals"}`
      : "",
  ].filter(Boolean).join(", ");

  return (
    <div className="min-h-screen bg-[#f9f8f6] text-[#282321] antialiased">
      <a
        href="#main-content"
        className="sr-only z-60 rounded-md bg-white px-4 py-2 font-medium text-[#7d1f2a] focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/40"
      >
        Skip to content
      </a>

      {/* Persistent desktop sidebar (with entrance fade-in & slide-in) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-[#e2d9d0] bg-white lg:flex animate-in fade-in slide-in-from-left duration-300">
        <SidebarContents
          mode={mode}
          pathname={pathname}
          onSignOut={requestSignOut}
          signingOut={signingOut}
          signOutError={signOutError}
          pendingCount={pendingCount}
          unreadCount={unreadCount}
          acceptedCount={acceptedCount}
          rescheduleCount={rescheduleCount}
        />
      </aside>

      {/* Desktop top bar: messages, notifications and the profile menu sit in the right corner */}
      <header className="sticky top-0 z-20 hidden h-18 items-center justify-end gap-2 border-b border-[#e2d9d0] bg-white/95 px-6 backdrop-blur lg:ml-72 lg:flex">
        <MessagesLink count={unreadCount} active={isActivePath(pathname, "/student/messages")} />
        <NotificationBell />
        <AccountMenu user={session?.user} pathname={pathname} onSignOut={requestSignOut} signingOut={signingOut} signOutError={signOutError} />
      </header>

      {/* Mobile top bar: brand only, navigation lives in the bottom bar */}
      <header className="sticky top-0 z-30 border-b border-[#e2d9d0] bg-white lg:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <Brand href={dashboardFor(mode)} />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((value) => !value)}
              aria-label="Search TXMate"
              aria-expanded={mobileSearchOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#625954] transition hover:bg-[#f5f0eb] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40"
            >
              <Icon name="search" className="h-5 w-5" />
            </button>
            <MessagesLink count={unreadCount} active={isActivePath(pathname, "/student/messages")} />
            {/* The profile picture opens the menu */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              aria-controls="student-mobile-navigation"
              aria-expanded={mobileOpen}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2"
            >
              <AvatarFace user={session?.user} />
            </button>
          </div>
        </div>
        {mobileSearchOpen && (
          <div className="border-t border-[#eee8e2] px-4 py-2.5">
            <NavSearch items={NAV_SEARCH_ITEMS} onNavigate={() => setMobileSearchOpen(false)} autoFocus />
          </div>
        )}
      </header>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e2d9d0] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {bottomTabs.map((tab) => {
            const active = isActivePath(pathname, tab.href);
            const badge = tab.badge ? tabBadges[tab.badge] : null;

            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  aria-label={
                    badge && badge.count > 0
                      ? `${tab.label}, ${badge.count} ${tab.badge ? tabBadgeWords[tab.badge] : ""}`
                      : tab.label
                  }
                  className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7d1f2a]/40 ${
                    active ? "text-[#7d1f2a]" : "text-[#7a6f68]"
                  }`}
                >
                  <span className="relative">
                    <Icon
                      name={tab.icon}
                      className={`h-5.5 w-5.5 ${
                        active ? "stroke-[2.1]" : ""
                      }`}
                    />
                    {badge && <TabBadge count={badge.count} tone={badge.tone} />}
                  </span>
                  <span className="max-w-full truncate px-0.5">{tab.label}</span>
                </Link>
              </li>
            );
          })}

          {/* Hamburger in the bottom corner opens the side drawer */}
          <li>
            <button
              ref={menuButtonRef}
              type="button"
              aria-label={menuAttention ? `Open menu, ${menuAttention}` : "Open menu"}
              aria-controls="student-mobile-navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className="flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#7a6f68] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7d1f2a]/40"
            >
              <span className="relative">
                <Icon name="menu" className="h-5.5 w-5.5" />
                {/* My Requests and Mate requests live inside the drawer, so flag them here */}
                {(pendingCount > 0 || rescheduleCount > 0 || acceptedCount > 0) && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#7d1f2a] ring-2 ring-white"
                  />
                )}
              </span>
              <span>Menu</span>
            </button>
          </li>
        </ul>
      </nav>

      {/* Mobile side drawer: slides in from the right, the side of the menu button */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-300 ${
          mobileOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <button
          type="button"
          aria-label="Close navigation"
          tabIndex={-1}
          onClick={closeMobileDrawer}
          className="absolute inset-0 cursor-default bg-[#1f1715]/45 backdrop-blur-sm"
        />

        <aside
          id="student-mobile-navigation"
          ref={mobileDrawerRef}
          aria-label="Mobile navigation"
          className={`absolute inset-y-0 right-0 flex w-[min(86vw,300px)] flex-col border-l border-[#e2d9d0] bg-white shadow-xl transition-transform duration-300 ease-in-out ${
            mobileOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <SidebarContents
            mode={mode}
            pathname={pathname}
            onNavigate={closeMobileDrawer}
            onSignOut={requestSignOut}
            signingOut={signingOut}
            signOutError={signOutError}
            mobile
            onClose={closeMobileDrawer}
            pendingCount={pendingCount}
            unreadCount={unreadCount}
            acceptedCount={acceptedCount}
            rescheduleCount={rescheduleCount}
            user={session?.user}
          />
        </aside>
      </div>

      {/* Every student page is rendered inside this shared content area.
          Bottom padding keeps content clear of the mobile tab bar. */}
      <div
        id="main-content"
        className="min-w-0 pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-72"
      >
        {children}
      </div>
      <SessionPromptHost />
      <HelpAssistantLauncher />
      {confirmingSignOut && (
        <ConfirmSheet
          tone="neutral"
          title="Sign out of TXMate?"
          message="You'll need to sign in again to see your sessions and messages."
          confirmLabel="Sign out"
          busy={signingOut}
          busyLabel="Signing out..."
          error={signOutError}
          onConfirm={() => void handleSignOut()}
          onClose={() => { if (!signingOut) setConfirmingSignOut(false); }}
        />
      )}
    </div>
  );
}