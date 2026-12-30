declare module 'honestui/shaders' {
  export const Grainient: import('react').ComponentType<Record<string, unknown>>
}

declare module 'lucide-react' {
  type Icon = import('react').ComponentType<import('react').SVGProps<SVGSVGElement> & { strokeWidth?: number }>
  export const Activity: Icon
  export const Check: Icon
  export const Copy: Icon
  export const CircleCheck: Icon
  export const CircleHelp: Icon
  export const CircleUserRound: Icon
  export const Clock3: Icon
  export const Download: Icon
  export const FileText: Icon
  export const Layers3: Icon
  export const LayoutGrid: Icon
  export const LogOut: Icon
  export const Plus: Icon
  export const ReceiptText: Icon
  export const RefreshCw: Icon
  export const RotateCcw: Icon
  export const ShieldCheck: Icon
  export const Target: Icon
}
