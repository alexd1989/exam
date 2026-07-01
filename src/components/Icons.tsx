import {
  LayoutDashboard, BookOpen, GraduationCap, BarChart3, Calendar,
  Layers, Settings, LogOut, Menu, X, Home, ChevronRight, User,
  Search, Bookmark, Flag, ThumbsUp, AlertCircle, Clock, Target,
  TrendingUp, Award, Flame, CheckCircle2, XCircle, Brain, Zap,
  Plus, Edit, Trash2, Eye, Save, Upload, FileText, Users, Tag,
  ClipboardList, Lightbulb, ArrowRight, ArrowLeft, RefreshCw,
  Filter, Star, Clock3, BookMarked, Sparkles, Lock, Shield,
  ChevronDown, ChevronUp, MoreVertical, Download, Send, Image,
  AlertTriangle, Check, CircleDot, Plane, Cloud, Navigation,
  Wind, Scale, Radio, Map, HeartPulse, Gauge, HelpCircle,
  FileSpreadsheet, BarChart2, Activity, CalendarDays, ListChecks,
  MessageSquare, ThumbsDown, EyeOff, Eye as EyeIcon, Repeat,
  ArrowUpRight, Play, Pause, SkipForward, RotateCcw, Trophy,
  Hash, Building2, UserCog, Database, PieChart,
  LineChart, ArrowDownRight, Minus, Bell, Search as SearchIcon,
} from 'lucide-react';

export const Icons = {
  LayoutDashboard, BookOpen, GraduationCap, BarChart3, Calendar,
  Layers, Settings, LogOut, Menu, X, Home, ChevronRight, User,
  Search, Bookmark, Flag, ThumbsUp, AlertCircle, Clock, Target,
  TrendingUp, Award, Flame, CheckCircle2, XCircle, Brain, Zap,
  Plus, Edit, Trash2, Eye, Save, Upload, FileText, Users, Tag,
  ClipboardList, Lightbulb, ArrowRight, ArrowLeft, RefreshCw,
  Filter, Star, Clock3, BookMarked, Sparkles, Lock, Shield,
  ChevronDown, ChevronUp, MoreVertical, Download, Send, Image,
  AlertTriangle, Check, CircleDot, Plane, Cloud, Navigation,
  Wind, Scale, Radio, Map, HeartPulse, Gauge, HelpCircle,
  FileSpreadsheet, BarChart2, Activity, CalendarDays, ListChecks,
  MessageSquare, ThumbsDown, EyeOff, EyeIcon, Repeat,
  ArrowUpRight, Play, Pause, SkipForward, RotateCcw, Trophy,
  Hash, Building2, UserCog, Database, PieChart,
  LineChart, ArrowDownRight, Minus, Bell, SearchIcon,
};

export type IconName = keyof typeof Icons;

export function Icon({ name, className, size }: { name: IconName; className?: string; size?: number }) {
  const Cmp = Icons[name] ?? Icons.CircleDot;
  return <Cmp className={className} size={size} />;
}

export function getSubjectIcon(iconName: string | null): IconName {
  const map: Record<string, IconName> = {
    'Cloud': 'Cloud',
    'Navigation': 'Navigation',
    'Wind': 'Wind',
    'Plane': 'Plane',
    'HeartPulse': 'HeartPulse',
    'Scale': 'Scale',
    'Radio': 'Radio',
    'Map': 'Map',
    'Gauge': 'Gauge',
  };
  return map[iconName ?? ''] ?? 'BookOpen';
}
