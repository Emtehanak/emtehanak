// مركز الإشعارات — the notification center, opened from the bell icon
// beside the gift / trophy / friends icons in the app header. It lists
// the student's real platform events (friend challenges, tournament
// pairings and championships, new friends, teammates joining, a
// waiting daily reward, quests ready to claim, certificates earned, a
// seasonal challenge opening), newest first, with unread ones
// highlighted. Opening the center marks everything read (the bell
// badge clears); tapping a notification jumps to the page it belongs
// to. All state is server-backed (getNotifications /
// markNotificationsRead).

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Award, Bell, CalendarRange, ChevronLeft, ChevronRight, Gift, Megaphone, Moon, ScrollText,
Sun, Swords, Trophy, UserPlus, Users,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { localToday } from "./Games";
import { t, type DictKey, type Lang } from "./i18n";
import { notifCatsFor } from "./SettingsAdminPlus2";

type Notif = ApiResponse<typeof api, "getNotifications">["items"][number];

const KIND_ICONS: Record<Notif["kind"], typeof Bell> = {
  challenge: Swords,
  tournament: Trophy,
  reward: Gift,
  quest: ScrollText,
  friend: UserPlus,
  team: Users,
  season: CalendarRange,
  certificate: Award,
  announcement: Megaphone,
};

function notifText(lang: Lang, n: Notif): string {
  const name = n.meta.name ?? "";
  switch (n.kind) {
    case "challenge":
      return t(lang, n.meta.gameKind === "board" ? "notifChallengeBoard" : n.meta.gameKind === "wordrace" ? "notifChallengeWordRace" : "notifChallengeDuel", { name });
    case "tournament":
      return t(lang, n.ref.startsWith("tchamp:") ? "notifTournamentChamp" : "notifTournamentMatch");
    case "reward":
      return t(lang, "notifReward");
    case "quest": {
      const questId = n.meta.questId ?? "";
      const questName = questId ? t(lang, `quest_${questId}` as DictKey) : "";
      return t(lang, "notifQuest", { quest: questName });
    }
    case "friend":
      if (n.ref.startsWith("friendreq:")) return t(lang, "notifFriendInvite", { name });
      if (n.ref.startsWith("friendaccepted:")) return t(lang, "notifFriendAccepted", { name });
      return t(lang, "notifFriend", { name });
    case "team":
      return t(lang, "notifTeam", { name, team: n.meta.teamName ?? "" });
    case "season": {
      const key = n.meta.seasonKey ?? "";
      const seasonName = key ? t(lang, `season_${key}` as DictKey) : "";
      return t(lang, "notifSeason", { season: seasonName });
    }
    case "certificate": {
      const kind = n.meta.certKind ?? "";
      const certName = kind
        ? t(lang, `cert${kind.charAt(0).toUpperCase()}${kind.slice(1)}` as DictKey)
        : "";
      return t(lang, "notifCertificate", { cert: certName });
    }
    case "announcement":
      return t(lang, n.meta.annKind === "contest" ? "annNotifContest" : "annNotifAnnouncement", { title: n.meta.title ?? "" });
  }
}

export function NotificationsScreen({ lang, theme, onToggleTheme, token, user, onClose, onOpenQuests, onOpenTournament, onOpenSocial, onOpenSeason, onOpenCertificates, onOpenAnnouncements }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: unknown;
  onClose: () => void;
  onOpenQuests: () => void;
  onOpenTournament: () => void;
  onOpenSocial: () => void;
  onOpenSeason: () => void;
  onOpenCertificates: () => void;
  onOpenAnnouncements: () => void;
}) {
  const queryClient = useQueryClient();
  const today = localToday();
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const notifQ = useQuery({
    queryKey: ["notifications", token, today],
    queryFn: () => api.getNotifications({ token: token ?? "", today }),
    enabled: !!token,
  });

  const markReadM = useMutation({
    mutationFn: async () => await api.markNotificationsRead({ token: token ?? "" }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["notifBadge"] });
    },
  });

  // Friend invitations can be answered right here in the center.
  const respondReqM = useMutation({
    mutationFn: async (args: { requestId: number; accept: boolean }) =>
      await api.respondFriendRequest({ token: token ?? "", requestId: args.requestId, accept: args.accept }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["friendRequests"] });
      void queryClient.invalidateQueries({ queryKey: ["friends"] });
    },
  });

  // Opening the center marks everything read (once per mount).
  useEffect(() => {
    if (token && notifQ.data && notifQ.data.unread > 0 && !markReadM.isPending && !markReadM.isSuccess) {
      markReadM.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, notifQ.data?.unread]);

  const userId = (user && typeof user === "object" && "id" in user && typeof (user as { id: unknown }).id === "number")
    ? (user as { id: number }).id : 0;
  const notifCats = notifCatsFor(userId);
  const items = (notifQ.data?.items ?? []).filter((n) => notifCats[n.kind] !== false);

  const openTarget = (n: Notif) => {
    switch (n.kind) {
      case "challenge":
      case "friend":
      case "team":
        onOpenSocial();
        break;
      case "tournament":
        onOpenTournament();
        break;
      case "reward":
      case "quest":
        onOpenQuests();
        break;
      case "season":
        onOpenSeason();
        break;
      case "certificate":
        onOpenCertificates();
        break;
      case "announcement":
        onOpenAnnouncements();
        break;
    }
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Bell className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "notifTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token || !user ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "notifNeedAccount")}
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "notifEmpty")}
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {items.map((n) => {
            const Icon = KIND_ICONS[n.kind];
            const requestId = n.meta.requestId ? Number(n.meta.requestId) : 0;
            const pendingInvite = n.kind === "friend" && requestId > 0
              && n.meta.requestStatus === "pending";
            const answeredInvite = n.kind === "friend" && requestId > 0
              && (n.meta.requestStatus === "accepted" || n.meta.requestStatus === "declined");
            return (
              <div key={n.id}
                className="rounded-2xl border p-3.5 shadow-sm"
                style={n.read
                  ? { borderColor: "var(--border)", background: "var(--surface)" }
                  : { borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
                <button type="button" onClick={() => openTarget(n)}
                  className="flex w-full items-start gap-3 text-start transition active:scale-[0.99]">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-accent shadow-sm">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold leading-relaxed text-ink">{notifText(lang, n)}</span>
                    <span className="mt-0.5 block text-[11px] text-dim">
                      {new Date(n.createdAt).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", {
                        day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
                      })}
                    </span>
                  </span>
                  {!n.read && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />}
                </button>
                {pendingInvite && (
                  <div className="mt-2.5 flex gap-2 ps-13">
                    <button type="button" disabled={respondReqM.isPending}
                      onClick={() => respondReqM.mutate({ requestId, accept: true })}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2.5 font-bold text-white disabled:opacity-50">
                      <UserPlus className="h-4 w-4" /> {t(lang, "friendAccept")}
                    </button>
                    <button type="button" disabled={respondReqM.isPending}
                      onClick={() => respondReqM.mutate({ requestId, accept: false })}
                      className="rounded-xl border border-line bg-surface px-3.5 py-2.5 font-bold text-ink disabled:opacity-50">
                      {t(lang, "friendDecline")}
                    </button>
                  </div>
                )}
                {answeredInvite && (
                  <p className="mt-1.5 ps-13 text-xs font-bold text-dim">
                    {t(lang, n.meta.requestStatus === "accepted" ? "notifFriendAcceptedState" : "notifFriendDeclinedState")}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
