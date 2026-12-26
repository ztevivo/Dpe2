import {
  Landmark, ArrowRight, RefreshCw, Scale, BookmarkPlus, CalendarDays, Check, ChevronRight, X, LayoutDashboard, Trash2,
  CircleAlert, Calendar, CalendarClock, Flag, Folder, Link2, Flame, LogOut, Mail, Menu, Bell, MailCheck, Pause, User, Play,
  FileQuestion, CircleDot, Clock, Send, Settings, CircleCheck, Timer, TrendingUp, Circle, MonitorPlay, ExternalLink, FileText, Undo2, ChevronDown, Search, ClipboardList, Sparkles, type LucideIcon,
} from "lucide-react";

// Ícones de linha (Lucide), no estilo da plataforma CEI. Os nomes antigos (Material) continuam valendo.
const MAPA: Record<string, LucideIcon> = {
  account_balance: Landmark, arrow_forward: ArrowRight, autorenew: RefreshCw, balance: Scale, bookmark_add: BookmarkPlus,
  calendar_month: CalendarDays, check: Check, chevron_right: ChevronRight, close: X, dashboard: LayoutDashboard, delete: Trash2,
  error_outline: CircleAlert, event: Calendar, event_repeat: CalendarClock, flag: Flag, folder: Folder, link: Link2,
  local_fire_department: Flame, logout: LogOut, mail: Mail, menu: Menu, notifications: Bell, outgoing_mail: MailCheck,
  pause: Pause, person: User, play_arrow: Play, quiz: FileQuestion, radio_button_checked: CircleDot, schedule: Clock,
  send: Send, settings: Settings, task_alt: CircleCheck, timer: Timer, trending_up: TrendingUp, cei: MonitorPlay, open: ExternalLink, pdf: FileText, undo: Undo2, expand: ChevronDown, search: Search, simulado: ClipboardList, ia: Sparkles, Sparkles,
};

export default function Icon({ name, className = "" }: { name: string; className?: string }) {
  const C = MAPA[name] ?? Circle;
  const cheio = name === "play_arrow";
  return (
    <span aria-hidden className={`inline-flex items-center justify-center shrink-0 leading-none ${className}`}>
      <C width="1em" height="1em" strokeWidth={1.75} fill={cheio ? "currentColor" : "none"} />
    </span>
  );
}
