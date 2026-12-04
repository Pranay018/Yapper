import {
  Brain,
  Briefcase,
  Cpu,
  FlaskConical,
  Globe2,
  GraduationCap,
  Leaf,
  Lightbulb,
  Sofa,
  Users,
  type LucideIcon,
} from "lucide-react";

/** Icons live in code (not JSON) so lucide-react stays tree-shaken. */
const ICONS: Record<string, LucideIcon> = {
  general: Globe2,
  technology: Cpu,
  business: Briefcase,
  psychology: Brain,
  science: FlaskConical,
  philosophy: Lightbulb,
  education: GraduationCap,
  society: Users,
  lifestyle: Sofa,
  environment: Leaf,
};

export function getCategoryIcon(id: string): LucideIcon {
  return ICONS[id] ?? Lightbulb;
}
