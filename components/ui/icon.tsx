import {
  UserRound,Phone,Eye,LockKeyhole,Camera,IdCard,Check,ChevronLeft,ChevronRight,
  Bell,BellRing,Trash2,Info,BookOpen,University,CalendarDays,Clock,Star,
  Briefcase,Award,ShieldCheck,ArrowRight,Tag,GraduationCap,Pencil,LogOut,
  LayoutDashboard,AlertTriangle,RefreshCw,ClipboardList,Users,Menu,X,Search,
  PanelLeft,Terminal,Plus,KeyRound,Settings,Inbox,MessagesSquare,Layers,List,UserCheck,CheckCircle,UserRoundPlus,CheckCheck,RotateCcw,RotateCw,
  Library,School,Building2,Presentation,Hourglass,MessageSquareQuote,Handshake,ArrowLeft,Upload,Mail,CalendarClock,Landmark,Download
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const icons = {
  user:UserRound,phone:Phone,eye:Eye,lock:LockKeyhole,camera:Camera,id:IdCard,
  check:Check,chevronLeft:ChevronLeft,chevronRight:ChevronRight,bell:Bell,
  bellRing:BellRing,trash:Trash2,info:Info,book:BookOpen,university:University,
  calendar:CalendarDays,clock:Clock,star:Star,briefcase:Briefcase,
  certificate:Award,shield:ShieldCheck,arrow:ArrowRight,tag:Tag,
  graduation:GraduationCap,pencil:Pencil,logout:LogOut,dashboard:LayoutDashboard,
  alert:AlertTriangle,refresh:RefreshCw,audit:ClipboardList,users:Users,
  menu:Menu,close:X,search:Search,sidebar:PanelLeft,
  terminal:Terminal,plus:Plus,key:KeyRound,
  settings:Settings,academic:GraduationCap,inbox:Inbox,messages:MessagesSquare,
  edit:Pencil,list:List,"id-card":IdCard,"user-check":UserCheck,layers:Layers,
  complete:CheckCircle, message:MessagesSquare, request:UserRoundPlus,"double-check":CheckCheck,
  rotateLeft:RotateCcw, rotateRight:RotateCw,
  library:Library, school:School, building:Building2, presentation:Presentation,
  hourglass:Hourglass, quote:MessageSquareQuote, handshake:Handshake, arrowLeft:ArrowLeft,upload:Upload,mail:Mail,calendarClock:CalendarClock,landmark:Landmark,download:Download,
} satisfies Record<string,LucideIcon>;

export type IconName = keyof typeof icons;

export function Icon({name,className="h-5 w-5"}:{name:IconName;className?:string}) {
  const IconComponent=icons[name];
  return <IconComponent aria-hidden="true" className={className} strokeWidth={1.7}/>;
}