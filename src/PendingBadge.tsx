const REASONS={
 mismatch:'公告與遊戲規則不一致，或尚未在遊戲內實測確認',
 announcement:'僅見於官方公告，尚未在遊戲內核對',
 login:'要登入遊戲才看得到，尚未取得',
} as const;

export function PendingBadge({label='待驗證',reason='mismatch'}:{label?:string;reason?:keyof typeof REASONS}) {
 return <span className="pending-badge" title={REASONS[reason]}>{label}</span>;
}
